import type { InfoUpdate } from '../types'
import {
  cmdGo,
  cmdPosition,
  cmdSetOption,
  parseBestMove,
  parseIdName,
  parseInfoLine,
} from './uci'

/**
 * Singleton wrapper around Stockfish in a Web Worker. UCI itself has no request
 * id, so the wrapper serializes searches: any previous search is stopped and
 * its final `bestmove` is consumed before a newer search can become active.
 *
 * Build selection: the multi-threaded WASM needs SharedArrayBuffer (only
 * available when the page is cross-origin isolated). We fall back to the
 * single-threaded build otherwise so the app always works.
 */

const THREADED_URL = '/stockfish/stockfish-18-lite.js'
const SINGLE_URL = '/stockfish/stockfish-18-lite-single.js'
const USE_THREADED_STOCKFISH = false
const STOCKFISH_HASH_MB = 16
const STOCKFISH_THREADS = 1
const MAX_MULTIPV = 3
const MAX_DEPTH = 20

interface AnalyseCallbacks {
  onInfo?: (info: InfoUpdate, meta: SearchMeta) => void
  onBestMove?: (best: string | null, meta: SearchMeta) => void
  onCancel?: (meta: SearchMeta, reason: string) => void
}

export interface SearchMeta {
  searchId: number
  fen: string
  owner: SearchOwner
}

export type SearchOwner = 'live' | 'batch' | 'manual'

export class SearchCancelledError extends Error {
  constructor(message = 'Search cancelled.') {
    super(message)
    this.name = 'SearchCancelledError'
  }
}

export class SearchTimeoutError extends Error {
  constructor(message = 'Search timed out.') {
    super(message)
    this.name = 'SearchTimeoutError'
  }
}

interface ActiveSearch extends SearchMeta {
  cbs: AnalyseCallbacks
  stopping: boolean
  stopResolve?: () => void
}

let worker: Worker | null = null
let ready: Promise<{ engineName: string; threaded: boolean }> | null = null
let threaded = false

let latestSearchId = 0
let activeSearch: ActiveSearch | null = null
const ownerCancelVersion: Record<SearchOwner, number> = {
  live: 0,
  batch: 0,
  manual: 0,
}

function post(cmd: string) {
  worker?.postMessage(cmd)
}

function timerApi() {
  return typeof window !== 'undefined' ? window : globalThis
}

function lineOf(e: MessageEvent): string {
  return typeof e.data === 'string' ? e.data : String(e.data ?? '')
}

/** Lazily create the worker and run the UCI handshake. */
export function initEngine(): Promise<{ engineName: string; threaded: boolean }> {
  if (ready) return ready

  threaded =
    USE_THREADED_STOCKFISH &&
    typeof crossOriginIsolated !== 'undefined' &&
    crossOriginIsolated === true
  const url = threaded ? THREADED_URL : SINGLE_URL

  ready = new Promise((resolve, reject) => {
    try {
      worker = new Worker(url)
    } catch (firstError) {
      // Fall back to single-threaded if the threaded worker can't be created.
      try {
        threaded = false
        worker = new Worker(SINGLE_URL)
      } catch (secondError) {
        reject(
          secondError instanceof Error
            ? secondError
            : firstError instanceof Error
              ? firstError
              : new Error('Unable to start Stockfish.'),
        )
        return
      }
    }

    let engineName = 'Stockfish'

    const onHandshake = (e: MessageEvent) => {
      const line = lineOf(e)
      const name = parseIdName(line)
      if (name) engineName = name
      if (line === 'uciok') {
        if (threaded) {
          const threads = Math.max(1, Math.min(navigator.hardwareConcurrency || 2, STOCKFISH_THREADS))
          post(cmdSetOption('Threads', threads))
        }
        post(cmdSetOption('Hash', STOCKFISH_HASH_MB))
        post('isready')
      }
      if (line === 'readyok') {
        worker?.removeEventListener('message', onHandshake)
        worker?.addEventListener('message', onSearchMessage)
        resolve({ engineName, threaded })
      }
    }

    worker.addEventListener('message', onHandshake)
    worker.addEventListener('error', (event) => {
      reject(new Error(event.message || 'Stockfish worker failed to load.'))
    }, { once: true })
    post('uci')
  })

  return ready
}

function finishStoppedSearch(search: ActiveSearch, reason: string) {
  search.cbs.onCancel?.(
    { searchId: search.searchId, fen: search.fen, owner: search.owner },
    reason,
  )
  search.stopResolve?.()
  if (activeSearch?.searchId === search.searchId) activeSearch = null
}

/** Route streaming search output to the active search's callbacks. */
function onSearchMessage(e: MessageEvent) {
  if (!activeSearch) return
  const line = lineOf(e)

  const info = parseInfoLine(line)
  if (info) {
    if (!activeSearch.stopping && activeSearch.searchId === latestSearchId) {
      activeSearch.cbs.onInfo?.(info, {
        searchId: activeSearch.searchId,
        fen: activeSearch.fen,
        owner: activeSearch.owner,
      })
    }
    return
  }
  const best = parseBestMove(line)
  if (best) {
    const settled = activeSearch
    if (settled.stopping) {
      finishStoppedSearch(settled, 'stopped')
      return
    }
    if (settled.searchId === latestSearchId) {
      settled.cbs.onBestMove?.(best.best ?? null, {
        searchId: settled.searchId,
        fen: settled.fen,
        owner: settled.owner,
      })
      if (activeSearch?.searchId === settled.searchId) activeSearch = null
    }
  }
}

async function stopActiveSearch(owner?: SearchOwner): Promise<void> {
  if (!activeSearch) return
  const search = activeSearch
  if (owner && search.owner !== owner) return
  if (search.stopping) {
    await new Promise<void>((resolve) => {
      const prior = search.stopResolve
      search.stopResolve = () => {
        prior?.()
        resolve()
      }
    })
    return
  }

  search.stopping = true
  await new Promise<void>((resolve) => {
    const timeout = timerApi().setTimeout(() => {
      finishStoppedSearch(search, 'stop timeout')
      resolve()
    }, 1200)
    search.stopResolve = () => {
      timerApi().clearTimeout(timeout)
      resolve()
    }
    post('stop')
  })
}

/**
 * Start analysing `fen`. Cancels any running search first. Returns the search id
 * (callers can ignore it; race-safety is internal).
 */
export async function analyse(
  fen: string,
  opts: {
    depth?: number
    movetime?: number
    multipv?: number
    owner?: SearchOwner
  },
  cbs: AnalyseCallbacks,
): Promise<number> {
  const requestedId = ++latestSearchId
  const owner = opts.owner ?? 'manual'
  const ownerVersion = ownerCancelVersion[owner]
  await initEngine()
  if (ownerCancelVersion[owner] !== ownerVersion) {
    cbs.onCancel?.({ searchId: requestedId, fen, owner }, 'cancelled before start')
    return requestedId
  }

  // Supersede any in-flight search and consume its terminal bestmove before
  // this request becomes active. If a newer request arrives while we are
  // stopping, this one exits without publishing anything.
  await stopActiveSearch()
  if (requestedId !== latestSearchId || ownerCancelVersion[owner] !== ownerVersion) {
    cbs.onCancel?.({ searchId: requestedId, fen, owner }, 'superseded')
    return requestedId
  }

  activeSearch = {
    searchId: requestedId,
    fen,
    owner,
    cbs,
    stopping: false,
  }

  post(cmdSetOption('MultiPV', Math.max(1, Math.min(opts.multipv ?? 1, MAX_MULTIPV))))
  post(cmdPosition(fen))
  post(cmdGo({
    depth: opts.depth ? Math.min(opts.depth, MAX_DEPTH) : opts.depth,
    movetime: opts.movetime,
  }))
  return requestedId
}

/**
 * One-shot evaluation of a single position to a fixed depth — used by the
 * whole-game analysis pass. Resolves with the deepest side-to-move-relative
 * score seen before `bestmove`. Reuses the serialized `analyse` path, so calling
 * it sequentially (await in a loop) evaluates positions one at a time.
 */
export function evaluateFen(
  fen: string,
  depth: number,
  opts: {
    signal?: AbortSignal
    timeoutMs?: number
    owner?: SearchOwner
  } = {},
): Promise<{ scoreCp?: number; scoreMate?: number }> {
  return new Promise((resolve, reject) => {
    let latest: { scoreCp?: number; scoreMate?: number } = {}
    let settled = false
    const owner = opts.owner ?? 'batch'
    const finish = (
      cb: typeof resolve | typeof reject,
      value: { scoreCp?: number; scoreMate?: number } | Error,
    ) => {
      if (settled) return
      settled = true
      timerApi().clearTimeout(timeout)
      opts.signal?.removeEventListener('abort', abort)
      cb(value as never)
    }
    const abort = () => {
      void stopSearch(owner)
      finish(reject, new SearchCancelledError())
    }
    const timeout = timerApi().setTimeout(() => {
      void stopSearch(owner)
      finish(reject, new SearchTimeoutError())
    }, opts.timeoutMs ?? 15_000)

    if (opts.signal?.aborted) {
      abort()
      return
    }
    opts.signal?.addEventListener('abort', abort, { once: true })

    analyse(
      fen,
      { depth, multipv: 1, owner },
      {
        onInfo: (info) => {
          if (info.scoreCp !== undefined || info.scoreMate !== undefined) {
            latest = { scoreCp: info.scoreCp, scoreMate: info.scoreMate }
          }
        },
        onBestMove: () => finish(resolve, latest),
        onCancel: () => finish(reject, new SearchCancelledError()),
      },
    ).catch((error) => finish(reject, error instanceof Error ? error : new Error('Search failed.')))
  })
}

/** Stop the current search; late info/bestmove lines will be ignored. */
export function stopSearch(owner?: SearchOwner): Promise<void> {
  if (owner) {
    ownerCancelVersion[owner] += 1
    if (activeSearch?.owner === owner) latestSearchId += 1
  } else {
    latestSearchId += 1
    ownerCancelVersion.live += 1
    ownerCancelVersion.batch += 1
    ownerCancelVersion.manual += 1
  }
  return stopActiveSearch(owner)
}

/** Live-update an engine option (e.g. MultiPV) without a full restart. */
export function setEngineOption(name: string, value: string | number) {
  post(cmdSetOption(name, value))
}

export function disposeEngine() {
  stopSearch()
  worker?.terminate()
  worker = null
  ready = null
}

export function getActiveSearchId(): number {
  return latestSearchId
}

export function resetEngineForRetry() {
  disposeEngine()
  latestSearchId += 1
  ownerCancelVersion.live += 1
  ownerCancelVersion.batch += 1
  ownerCancelVersion.manual += 1
  activeSearch = null
}

export function createSearchGuard() {
  let latest = 0
  return {
    next(fen: string, owner: SearchOwner = 'manual') {
      latest += 1
      return { searchId: latest, fen, owner }
    },
    isCurrent(meta: SearchMeta, fen?: string, owner?: SearchOwner) {
      return (
        meta.searchId === latest &&
        (!fen || meta.fen === fen) &&
        (!owner || meta.owner === owner)
      )
    },
  }
}

export function isSearchCancellation(error: unknown): boolean {
  return error instanceof SearchCancelledError
}
