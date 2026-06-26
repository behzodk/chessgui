import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Chess } from 'chess.js'
import { loadFenText, validateFen } from '../lib/fen'
import { loadPgnText } from '../lib/pgn'
import { parseBestMove, parseInfoLine } from '../engine/uci'
import {
  classifyMove,
  evalToBarPercent,
  normalizeScore,
} from '../engine/evaluation'
import {
  createSearchGuard,
  evaluateFen,
  resetEngineForRetry,
  SearchCancelledError,
  stopSearch,
} from '../engine/stockfishWorker'
import { DEFAULT_SETTINGS } from '../store/settingsStore'
import { parseProject, serializeProject } from '../lib/projectFile'
import { useClockStore } from '../store/clockStore'
import { useGameStore } from '../store/gameStore'
import { useWorkspaceStore } from '../store/workspaceStore'
import { positionFens } from '../lib/chess'
import { finishFromStatus } from '../lib/gameFinish'
import { qualityCountsByColor } from '../lib/moveQualityStats'
import {
  buildEvaluatedSegments,
  buildMoveAxisLabels,
  type EvalGraphPoint,
} from '../lib/evalGraph'
import type { GameFile } from '../types'

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('FEN validation', () => {
  it('accepts a legal starting position', () => {
    expect(validateFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1').ok).toBe(true)
  })

  it('returns a readable error for invalid FEN', () => {
    const result = validateFen('not a fen')
    expect(result.ok).toBe(false)
    expect(result.error).toBeTruthy()
  })

  it('uses the strict loader for pasted/editor FEN', () => {
    expect(loadFenText('8/8/8').ok).toBe(false)
    expect(loadFenText(START_FEN).ok).toBe(true)
  })
})

describe('PGN loading', () => {
  it('loads a valid PGN', () => {
    const result = loadPgnText('1. e4 e5 2. Nf3 Nc6 *')
    expect(result.ok).toBe(true)
    expect(result.game?.history()).toEqual(['e4', 'e5', 'Nf3', 'Nc6'])
  })

  it('returns a readable error for invalid PGN', () => {
    const result = loadPgnText('1. e4 e9 *')
    expect(result.ok).toBe(false)
    expect(result.error).toBeTruthy()
  })
})

describe('UCI parsing', () => {
  it('parses info lines with depth, multipv, score and pv', () => {
    expect(parseInfoLine('info depth 18 seldepth 24 multipv 2 score cp 34 nodes 1000 nps 5000 pv e2e4 e7e5')).toEqual({
      depth: 18,
      seldepth: 24,
      multipv: 2,
      scoreCp: 34,
      nodes: 1000,
      nps: 5000,
      pv: ['e2e4', 'e7e5'],
    })
  })

  it('parses bestmove lines', () => {
    expect(parseBestMove('bestmove e2e4 ponder e7e5')).toEqual({
      best: 'e2e4',
      ponder: 'e7e5',
    })
  })
})

describe('evaluation math', () => {
  it('normalizes side-to-move scores to white-relative scores', () => {
    expect(normalizeScore({ scoreCp: 50 }, 'w')).toEqual({ cp: 50 })
    expect(normalizeScore({ scoreCp: 50 }, 'b')).toEqual({ cp: -50 })
  })

  it('maps evaluations into a bounded eval bar percentage', () => {
    expect(evalToBarPercent({ cp: 0 })).toBe(50)
    expect(evalToBarPercent({ cp: 400 })).toBeGreaterThan(50)
    expect(evalToBarPercent({ cp: -400 })).toBeLessThan(50)
  })

  it('classifies centipawn loss by side to move', () => {
    expect(classifyMove({ cp: 30 }, { cp: 25 }, 'w')).toBe('best')
    expect(classifyMove({ cp: 100 }, { cp: -150 }, 'w')).toBe('blunder')
    expect(classifyMove({ cp: -100 }, { cp: 120 }, 'b')).toBe('blunder')
  })
})

describe('move quality stats', () => {
  it('splits quality counts by white and black moves', () => {
    const game = new Chess()
    game.move('e4')
    game.move('e5')
    game.move('Nf3')
    game.move('Nc6')
    const moves = game.history({ verbose: true })

    const counts = qualityCountsByColor(moves, [
      'best',
      'blunder',
      'excellent',
      'mistake',
    ])

    expect(counts.white.best).toBe(1)
    expect(counts.white.excellent).toBe(1)
    expect(counts.white.blunder).toBe(0)
    expect(counts.black.blunder).toBe(1)
    expect(counts.black.mistake).toBe(1)
    expect(counts.black.best).toBe(0)
  })
})

describe('engine search guard', () => {
  it('rejects stale search metadata', () => {
    const guard = createSearchGuard()
    const first = guard.next('fen-a', 'live')
    const second = guard.next('fen-b', 'batch')
    expect(guard.isCurrent(first, 'fen-a', 'live')).toBe(false)
    expect(guard.isCurrent(second, 'fen-b', 'batch')).toBe(true)
    expect(guard.isCurrent(second, 'fen-a', 'batch')).toBe(false)
    expect(guard.isCurrent(second, 'fen-b', 'live')).toBe(false)
  })
})

class FakeWorker {
  static instances: FakeWorker[] = []
  listeners = new Map<string, Set<(event: MessageEvent) => void>>()

  constructor() {
    FakeWorker.instances.push(this)
  }

  addEventListener(type: string, cb: (event: MessageEvent) => void) {
    const set = this.listeners.get(type) ?? new Set()
    set.add(cb)
    this.listeners.set(type, set)
  }

  removeEventListener(type: string, cb: (event: MessageEvent) => void) {
    this.listeners.get(type)?.delete(cb)
  }

  postMessage(cmd: string) {
    if (cmd === 'uci') {
      setTimeout(() => this.emit('id name Fakefish'), 0)
      setTimeout(() => this.emit('uciok'), 1)
    } else if (cmd === 'isready') {
      setTimeout(() => this.emit('readyok'), 1)
    } else if (cmd.startsWith('go')) {
      setTimeout(() => this.emit('info depth 1 score cp 23 pv e2e4'), 8)
      setTimeout(() => this.emit('bestmove e2e4'), 25)
    } else if (cmd === 'stop') {
      setTimeout(() => this.emit('bestmove e2e4'), 0)
    }
  }

  terminate() {
    this.listeners.clear()
  }

  emit(data: string) {
    const event = { data } as MessageEvent
    for (const cb of this.listeners.get('message') ?? []) cb(event)
  }
}

function installFakeEngine() {
  vi.useRealTimers()
  ;(globalThis as unknown as { window: typeof globalThis }).window = globalThis
  ;(globalThis as unknown as { Worker: typeof FakeWorker }).Worker = FakeWorker
  FakeWorker.instances = []
  resetEngineForRetry()
}

describe('engine request ownership', () => {
  beforeEach(installFakeEngine)

  afterEach(() => {
    resetEngineForRetry()
    vi.restoreAllMocks()
  })

  it('does not let live cleanup cancel a batch evaluation', async () => {
    const result = evaluateFen(START_FEN, 1, { owner: 'batch', timeoutMs: 200 })
    await new Promise((resolve) => setTimeout(resolve, 12))

    await stopSearch('live')

    await expect(result).resolves.toEqual({ scoreCp: 23, scoreMate: undefined })
  })

  it('rejects an aborted one-shot evaluation instead of hanging', async () => {
    const controller = new AbortController()
    const result = evaluateFen(START_FEN, 1, {
      owner: 'batch',
      signal: controller.signal,
      timeoutMs: 200,
    })
    await new Promise((resolve) => setTimeout(resolve, 12))

    controller.abort()

    await expect(result).rejects.toBeInstanceOf(SearchCancelledError)
  })
})

describe('clock timeline rebasing', () => {
  it('rebases an edited position to the FEN side to move and clears old history', () => {
    useClockStore.getState().configure({
      preset: 'blitz',
      enabled: true,
      minutes: 5,
      incrementSeconds: 2,
      delaySeconds: 0,
    })
    useClockStore.getState().beforeMove()

    const res = useGameStore.getState().loadFen(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1',
      { rebaseClock: true },
    )

    expect(res.ok).toBe(true)
    expect(useClockStore.getState().activeClock).toBe('b')
    expect(useClockStore.getState().clockRunning).toBe(true)
    expect(useClockStore.getState().started).toBe(true)
    expect(useClockStore.getState().clockHistory).toHaveLength(0)
  })
})

describe('evaluation graph helpers', () => {
  it('does not duplicate move-axis labels for zero, one, or two plies', () => {
    expect(buildMoveAxisLabels(0, true)).toEqual([])
    expect(buildMoveAxisLabels(1, true)).toEqual([1])
    expect(buildMoveAxisLabels(2, true)).toEqual([1])
    expect(new Set(buildMoveAxisLabels(9, true)).size).toBe(
      buildMoveAxisLabels(9, true).length,
    )
  })

  it('separates non-contiguous analysis into neutral gaps', () => {
    const points: EvalGraphPoint[] = [
      { ply: 1, x: 100, y: 70 },
      { ply: 3, x: 300, y: 65 },
    ]

    const segments = buildEvaluatedSegments(points)

    expect(segments).toHaveLength(2)
    expect(segments[0].startX).toBe(0)
    expect(segments[0].endX).toBe(100)
    expect(segments[1].startX).toBe(300)
  })
})

describe('position reconstruction', () => {
  it('uses verbose move FENs for custom starting positions', () => {
    const custom = '8/8/8/8/8/8/4P3/4K2k w - - 0 1'
    const game = new Chess(custom)
    game.move('e3')

    const fens = positionFens(game)

    expect(fens).toHaveLength(2)
    expect(fens[0]).toBe(custom)
    expect(fens[1]).toBe(game.fen())
  })
})

describe('settings defaults', () => {
  it('keeps auto-move disabled by default', () => {
    expect(DEFAULT_SETTINGS.autoMove).toBe(false)
  })

  it('keeps expensive full-game analysis opt-in by default', () => {
    expect(DEFAULT_SETTINGS.enableFullGameAnalysis).toBe(false)
    expect(DEFAULT_SETTINGS.depth).toBeLessThanOrEqual(14)
    expect(DEFAULT_SETTINGS.multipv).toBeLessThanOrEqual(2)
  })
})

describe('Gambit project files', () => {
  it('round-trips PGN and clock state', () => {
    const game: GameFile = {
      id: 'game-test',
      fileName: 'Clock Test',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:01:00.000Z',
      whitePlayer: 'White',
      blackPlayer: 'Black',
      mode: 'stockfish-analysis',
      initialFen: 'start',
      currentFen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
      pgn: '1. e4 *',
      moves: ['e4'],
      settings: DEFAULT_SETTINGS,
      clock: {
        enabled: true,
        whiteTimeMs: 590000,
        blackTimeMs: 600000,
        incrementMs: 5000,
        delayMs: 0,
        activeClock: 'b',
        clockRunning: true,
        started: true,
        paused: false,
        flagged: null,
        clockHistory: [],
      },
      plyEvals: [{ cp: 0 }, { cp: 32 }],
      moveQuality: ['best'],
      finish: {
        finished: true,
        finishedAt: '2026-01-01T00:01:00.000Z',
        result: '1-0',
        reason: 'checkmate',
        winner: 'w',
      },
    }

    const parsed = parseProject(serializeProject(game))
    expect(parsed.ok).toBe(true)
    expect(parsed.game?.pgn).toBe('1. e4 *')
    expect(parsed.game?.clock?.whiteTimeMs).toBe(590000)
    expect(parsed.game?.clock?.activeClock).toBe('b')
    expect(parsed.game?.plyEvals?.[1]).toEqual({ cp: 32 })
    expect(parsed.game?.moveQuality).toEqual(['best'])
    expect(parsed.game?.finish?.finished).toBe(true)
    expect(parsed.game?.finish?.result).toBe('1-0')
  })
})

describe('workspace persistence', () => {
  it('overwrites an existing local file when saving with the same name', () => {
    useWorkspaceStore.setState({
      games: [],
      activeGameId: null,
      saveStatus: 'idle',
      workspaceError: null,
    })

    const first = useWorkspaceStore.getState().createGameFile({
      fileName: 'Same Name',
      whitePlayer: 'A',
      blackPlayer: 'B',
      mode: 'stockfish-analysis',
      initialFen: START_FEN,
      currentFen: START_FEN,
      pgn: '',
      moves: [],
      settings: DEFAULT_SETTINGS,
      clock: null,
      plyEvals: [],
      moveQuality: [],
      finish: null,
    })

    useWorkspaceStore.getState().saveAs('Same Name', {
      currentFen: '8/8/8/8/8/8/4P3/4K2k w - - 0 1',
      pgn: 'custom',
      moves: ['custom'],
      settings: DEFAULT_SETTINGS,
      clock: null,
      plyEvals: [{ cp: 0 }, { cp: -45 }],
      moveQuality: ['blunder'],
      finish: null,
    })

    const state = useWorkspaceStore.getState()
    expect(state.games).toHaveLength(1)
    expect(state.activeGameId).toBe(first.id)
    expect(state.games[0].pgn).toBe('custom')
    expect(state.games[0].plyEvals?.[1]).toEqual({ cp: -45 })
    expect(state.games[0].moveQuality).toEqual(['blunder'])
  })

  it('restores saved eval graph and move quality data when loading a game file', () => {
    const game: GameFile = {
      id: 'analysis-game',
      fileName: 'Analysis Game',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:01:00.000Z',
      whitePlayer: 'White',
      blackPlayer: 'Black',
      mode: 'stockfish-analysis',
      initialFen: START_FEN,
      currentFen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
      pgn: '1. e4 e5 *',
      moves: ['e4', 'e5'],
      settings: DEFAULT_SETTINGS,
      clock: null,
      plyEvals: [{ cp: 0 }, { cp: 20 }, { cp: -10 }],
      moveQuality: ['best', 'mistake'],
      finish: null,
    }

    useGameStore.getState().loadGameFile(game)

    expect(useGameStore.getState().history).toHaveLength(2)
    expect(useGameStore.getState().plyEvals).toEqual([
      { cp: 0 },
      { cp: 20 },
      { cp: -10 },
    ])
    expect(useGameStore.getState().moveQuality).toEqual(['best', 'mistake'])
  })

  it('creates terminal finish metadata from a final game status', () => {
    const game = new Chess()
    game.move('f3')
    game.move('e5')
    game.move('g4')
    game.move('Qh4#')

    const finish = finishFromStatus({
      state: 'checkmate',
      turn: game.turn(),
      inCheck: game.inCheck(),
      winner: 'b',
      isGameOver: true,
    }, '2026-01-01T00:00:00.000Z')

    expect(finish?.finished).toBe(true)
    expect(finish?.result).toBe('0-1')
    expect(finish?.reason).toBe('checkmate')
  })
})
