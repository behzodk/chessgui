import { create } from 'zustand'
import type { EngineLine, Score } from '../types'

export type EngineStatus = 'idle' | 'loading' | 'ready' | 'analysing' | 'error'

/**
 * Live engine analysis state — a reactive projection of the latest Stockfish
 * search for the *current* board position. Not persisted (transient analysis).
 */
export interface EngineState {
  status: EngineStatus
  ready: boolean
  engineName: string // e.g. "Stockfish 16"
  threaded: boolean // multi-threaded build active?
  analysing: boolean
  engineError: string | null

  // Latest search metrics (White-relative score)
  depth: number
  seldepth: number
  nodes: number
  nps: number
  score: Score | null
  bestMove: string | null // UCI of best move (line 1)
  lines: EngineLine[] // MultiPV candidate lines, sorted by multipv

  // Full-game analysis progress (drives the "Analyzing game…" indicator and
  // makes the live loop yield the engine while a batch is running).
  batch: { running: boolean; done: number; total: number } | null

  // Actions
  setStatus: (status: EngineStatus) => void
  setLoading: () => void
  setReady: (info: { engineName: string; threaded: boolean }) => void
  setAnalysing: (analysing: boolean) => void
  setError: (message: string) => void
  update: (
    patch: Partial<
      Pick<
        EngineState,
        'depth' | 'seldepth' | 'nodes' | 'nps' | 'score' | 'bestMove' | 'lines'
      >
    >,
  ) => void
  startBatch: (total: number) => void
  tickBatch: (done: number) => void
  endBatch: () => void
  clear: () => void
}

const EMPTY = {
  depth: 0,
  seldepth: 0,
  nodes: 0,
  nps: 0,
  score: null,
  bestMove: null,
  lines: [],
}

export const useEngineStore = create<EngineState>((set) => ({
  status: 'idle',
  ready: false,
  engineName: 'Stockfish',
  threaded: false,
  analysing: false,
  engineError: null,
  batch: null,
  ...EMPTY,

  setStatus: (status) =>
    set({
      status,
      analysing: status === 'analysing',
      engineError: null,
    }),
  setLoading: () =>
    set({ status: 'loading', ready: false, analysing: false, engineError: null }),
  setReady: ({ engineName, threaded }) =>
    set({
      status: 'ready',
      ready: true,
      analysing: false,
      engineName,
      threaded,
      engineError: null,
    }),
  setAnalysing: (analysing) =>
    set((s) => ({
      status: analysing ? 'analysing' : s.ready ? 'ready' : s.status,
      analysing,
    })),
  setError: (message) =>
    set({
      status: 'error',
      ready: false,
      analysing: false,
      engineError: message,
      ...EMPTY,
    }),
  update: (patch) => set(patch),
  startBatch: (total) => set({ batch: { running: true, done: 0, total } }),
  tickBatch: (done) =>
    set((s) => ({ batch: s.batch ? { ...s.batch, done } : s.batch })),
  endBatch: () => set({ batch: null }),
  clear: () =>
    set((s) => ({
      ...EMPTY,
      analysing: false,
      status: s.ready ? 'ready' : s.status === 'error' ? 'error' : 'idle',
    })),
}))
