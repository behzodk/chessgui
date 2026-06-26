import { create } from 'zustand'
import type {
  ClockSnapshot,
  ClockStateData,
  Color,
  TimeControlConfig,
} from '../types'

const EMPTY_CLOCK: ClockStateData = {
  enabled: false,
  whiteTimeMs: 0,
  blackTimeMs: 0,
  incrementMs: 0,
  delayMs: 0,
  activeClock: null,
  clockRunning: false,
  started: false,
  paused: false,
  flagged: null,
  clockHistory: [],
}

interface ClockState extends ClockStateData {
  configure: (config: TimeControlConfig) => void
  restore: (data: ClockStateData | null) => void
  snapshot: () => ClockStateData | null
  beforeMove: () => void
  completeMove: (moved: Color, next: Color) => void
  rebaseTimeline: (turn: Color, gameOver?: boolean) => void
  finish: () => void
  undoClock: () => void
  tick: (elapsedMs: number) => void
  pause: () => void
  resume: () => void
  resetClock: () => void
}

function toSnapshot(s: ClockStateData): ClockSnapshot {
  return {
    whiteTimeMs: s.whiteTimeMs,
    blackTimeMs: s.blackTimeMs,
    activeClock: s.activeClock,
    clockRunning: s.clockRunning,
    flagged: s.flagged,
  }
}

function configured(config: TimeControlConfig): ClockStateData {
  if (!config.enabled || config.preset === 'none') return { ...EMPTY_CLOCK }
  const baseMs = Math.max(0, config.minutes) * 60_000
  return {
    enabled: true,
    whiteTimeMs: baseMs,
    blackTimeMs: baseMs,
    incrementMs: Math.max(0, config.incrementSeconds) * 1000,
    delayMs: Math.max(0, config.delaySeconds) * 1000,
    activeClock: null,
    clockRunning: false,
    started: false,
    paused: false,
    flagged: null,
    clockHistory: [],
  }
}

export const useClockStore = create<ClockState>((set, get) => ({
  ...EMPTY_CLOCK,

  configure: (config) => set(configured(config)),

  restore: (data) => set(data ? { ...data } : { ...EMPTY_CLOCK }),

  snapshot: () => {
    const { configure, restore, snapshot, beforeMove, completeMove, rebaseTimeline, finish, undoClock, tick, pause, resume, resetClock, ...data } = get()
    void configure
    void restore
    void snapshot
    void beforeMove
    void completeMove
    void rebaseTimeline
    void finish
    void undoClock
    void tick
    void pause
    void resume
    void resetClock
    return data.enabled ? { ...data, clockHistory: [...data.clockHistory] } : null
  },

  beforeMove: () =>
    set((s) =>
      s.enabled
        ? { clockHistory: [...s.clockHistory, toSnapshot(s)] }
        : s,
    ),

  completeMove: (moved, next) =>
    set((s) => {
      if (!s.enabled || s.flagged) return s
      const patch: Partial<ClockStateData> = {
        started: true,
        activeClock: next,
        clockRunning: !s.paused,
      }
      if (moved === 'w') patch.whiteTimeMs = s.whiteTimeMs + s.incrementMs
      else patch.blackTimeMs = s.blackTimeMs + s.incrementMs
      return patch
    }),

  rebaseTimeline: (turn, gameOver = false) =>
    set((s) => {
      if (!s.enabled) return s
      if (gameOver) {
        return {
          activeClock: null,
          clockRunning: false,
          paused: false,
          flagged: null,
          clockHistory: [],
        }
      }
      return {
        activeClock: turn,
        clockRunning: !s.paused,
        started: true,
        flagged: null,
        clockHistory: [],
      }
    }),

  finish: () =>
    set((s) =>
      s.enabled
        ? { activeClock: null, clockRunning: false, paused: false }
        : s,
    ),

  undoClock: () =>
    set((s) => {
      if (!s.enabled || s.clockHistory.length === 0) return s
      const history = s.clockHistory.slice()
      const prev = history.pop()!
      return { ...prev, clockHistory: history }
    }),

  tick: (elapsedMs) =>
    set((s) => {
      if (!s.enabled || !s.clockRunning || s.paused || !s.activeClock || s.flagged) {
        return s
      }
      const key = s.activeClock === 'w' ? 'whiteTimeMs' : 'blackTimeMs'
      const next = Math.max(0, s[key] - elapsedMs)
      return {
        [key]: next,
        flagged: next <= 0 ? s.activeClock : s.flagged,
        clockRunning: next > 0,
      } as Partial<ClockStateData>
    }),

  pause: () => set((s) => (s.enabled ? { paused: true, clockRunning: false } : s)),
  resume: () =>
    set((s) =>
      s.enabled && s.started && !s.flagged
        ? { paused: false, clockRunning: true }
        : s,
    ),
  resetClock: () => set({ ...EMPTY_CLOCK }),
}))

export function formatClock(ms: number): string {
  const safe = Math.max(0, ms)
  const totalSeconds = Math.ceil(safe / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}
