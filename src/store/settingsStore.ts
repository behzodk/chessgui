import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  AutoMoveColor,
  GameSettingsSnapshot,
  Orientation,
  TimeControlConfig,
} from '../types'

/**
 * User preferences for the analysis app. Persisted to localStorage so a user's
 * engine + display configuration survives reloads.
 */
export interface SettingsState {
  // Engine
  autoMove: boolean // default OFF — engine only suggests
  autoMoveColor: AutoMoveColor
  enableStockfish: boolean
  depth: number // search depth target
  movetime: number // ms; 0 = use depth instead
  multipv: number // number of candidate lines (1–5)

  // Display
  showEvalBar: boolean
  showArrows: boolean
  showBestMove: boolean
  showCandidateLines: boolean
  showMoveLabels: boolean
  showMoveLabelExplanations: boolean
  showCoordinates: boolean
  orientation: Orientation
  animationMs: number
  analysisDelayMs: number // debounce before (re)starting analysis after a move
  showOpeningName: boolean
  showMaterialBalance: boolean
  showEvalGraph: boolean
  enableFullGameAnalysis: boolean
  evalGraphLinear: boolean
  showLegalMoveHighlights: boolean
  showLastMoveHighlight: boolean
  showCheckHighlight: boolean

  // Workspace feature visibility
  allowUndo: boolean
  enablePgnEditor: boolean
  enableFenTools: boolean

  // Export prefs
  includePgnHeaders: boolean

  // Time
  timeControl: TimeControlConfig

  // Actions
  set: <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => void
  applySnapshot: (snapshot: Partial<GameSettingsSnapshot>) => void
  reset: () => void
}

const DEFAULT_TIME: TimeControlConfig = {
  preset: 'none',
  enabled: false,
  minutes: 10,
  incrementSeconds: 0,
  delaySeconds: 0,
}

const MAX_ENGINE_DEPTH = 20
const MAX_MULTIPV = 3

function clampNumber(value: unknown, min: number, max: number, fallback: number) {
  return Math.max(min, Math.min(max, typeof value === 'number' ? value : fallback))
}

function sanitizeSettings(
  patch: Partial<GameSettingsSnapshot>,
): Partial<GameSettingsSnapshot> {
  const next: Partial<GameSettingsSnapshot> = { ...patch }
  if ('depth' in patch) {
    next.depth = clampNumber(patch.depth, 6, MAX_ENGINE_DEPTH, DEFAULT_SETTINGS.depth)
  }
  if ('multipv' in patch) {
    next.multipv = clampNumber(patch.multipv, 1, MAX_MULTIPV, DEFAULT_SETTINGS.multipv)
  }
  if ('analysisDelayMs' in patch) {
    next.analysisDelayMs = clampNumber(
      patch.analysisDelayMs,
      0,
      1000,
      DEFAULT_SETTINGS.analysisDelayMs,
    )
  }
  if ('enableFullGameAnalysis' in patch) {
    next.enableFullGameAnalysis = patch.enableFullGameAnalysis ?? false
  }
  return next
}

export const DEFAULT_SETTINGS: GameSettingsSnapshot = {
  autoMove: false,
  autoMoveColor: 'b' as AutoMoveColor,
  enableStockfish: true,
  depth: 14,
  movetime: 0,
  multipv: 2,
  showEvalBar: true,
  showArrows: true,
  showBestMove: true,
  showCandidateLines: true,
  showMoveLabels: true,
  showMoveLabelExplanations: true,
  showCoordinates: true,
  orientation: 'white' as Orientation,
  animationMs: 200,
  analysisDelayMs: 300,
  showOpeningName: true,
  showMaterialBalance: true,
  showEvalGraph: true,
  enableFullGameAnalysis: false,
  evalGraphLinear: true,
  showLegalMoveHighlights: true,
  showLastMoveHighlight: true,
  showCheckHighlight: true,
  allowUndo: true,
  enablePgnEditor: false,
  enableFenTools: false,
  includePgnHeaders: true,
  timeControl: DEFAULT_TIME,
}

export function settingsSnapshot(s: SettingsState): GameSettingsSnapshot {
  return {
    autoMove: s.autoMove,
    autoMoveColor: s.autoMoveColor,
    enableStockfish: s.enableStockfish,
    depth: s.depth,
    movetime: s.movetime,
    multipv: s.multipv,
    showEvalBar: s.showEvalBar,
    showArrows: s.showArrows,
    showBestMove: s.showBestMove,
    showCandidateLines: s.showCandidateLines,
    showMoveLabels: s.showMoveLabels,
    showMoveLabelExplanations: s.showMoveLabelExplanations,
    showCoordinates: s.showCoordinates,
    orientation: s.orientation,
    animationMs: s.animationMs,
    analysisDelayMs: s.analysisDelayMs,
    showOpeningName: s.showOpeningName,
    showMaterialBalance: s.showMaterialBalance,
    showEvalGraph: s.showEvalGraph,
    enableFullGameAnalysis: s.enableFullGameAnalysis,
    evalGraphLinear: s.evalGraphLinear,
    showLegalMoveHighlights: s.showLegalMoveHighlights,
    showLastMoveHighlight: s.showLastMoveHighlight,
    showCheckHighlight: s.showCheckHighlight,
    allowUndo: s.allowUndo,
    enablePgnEditor: s.enablePgnEditor,
    enableFenTools: s.enableFenTools,
    includePgnHeaders: s.includePgnHeaders,
    timeControl: s.timeControl,
  }
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) =>
        set({
          [key]:
            key === 'depth'
              ? clampNumber(value, 6, MAX_ENGINE_DEPTH, DEFAULT_SETTINGS.depth)
              : key === 'multipv'
                ? clampNumber(value, 1, MAX_MULTIPV, DEFAULT_SETTINGS.multipv)
                : value,
        } as Partial<SettingsState>),
      applySnapshot: (snapshot) =>
        set((s) => ({
          ...s,
          ...sanitizeSettings(snapshot),
          timeControl: snapshot.timeControl ?? s.timeControl,
        })),
      reset: () => set({ ...DEFAULT_SETTINGS }),
    }),
    {
      name: 'chessgui-settings',
      partialize: (s) => {
        // Persist everything except the action functions.
        const { set: _s, reset: _r, applySnapshot: _a, ...rest } = s
        return rest
      },
      merge: (persisted, current) => {
        const p = persisted as Partial<GameSettingsSnapshot>
        return {
          ...current,
          ...sanitizeSettings(p),
          timeControl: p.timeControl ?? current.timeControl,
        }
      },
    },
  ),
)
