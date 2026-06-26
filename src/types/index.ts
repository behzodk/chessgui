import type { Color, Move, Square } from 'chess.js'

export type { Color, Move, Square }

/**
 * Play mode. 'local' = two humans hot-seat. 'analysis' = single board with
 * Stockfish analysing continuously; whether the engine actually *plays* a side
 * is governed by the auto-move setting (default off).
 */
export type GameMode = 'local' | 'analysis'

export type WorkspaceMode = 'local-analysis' | 'stockfish-analysis' | 'play-vs-stockfish'

export type Orientation = 'white' | 'black'

/** Promotion piece codes accepted by chess.js. */
export type PromotionPiece = 'q' | 'r' | 'b' | 'n'

/** The high-level state of the game, derived from chess.js after each move. */
export type GameStatusState =
  | 'playing'
  | 'check'
  | 'checkmate'
  | 'stalemate'
  | 'draw'
  | 'insufficient'
  | 'threefold'

export interface GameStatus {
  state: GameStatusState
  /** Side to move. */
  turn: Color
  inCheck: boolean
  /** Winner on checkmate, otherwise null (draws have no winner). */
  winner: Color | null
  /** True for any terminal state (checkmate or any draw). */
  isGameOver: boolean
}

export type GameResult = '1-0' | '0-1' | '1/2-1/2' | '*'

export interface GameFinish {
  finished: boolean
  finishedAt: string
  result: GameResult
  reason: GameStatusState
  winner: Color | null
}

export interface LastMove {
  from: Square
  to: Square
}

/** A promotion the user must resolve via the modal before it is committed. */
export interface PendingPromotion {
  from: Square
  to: Square
  color: Color
}

/** Best move returned by the engine, parsed from UCI. */
export interface EngineMove {
  from: Square
  to: Square
  promotion?: PromotionPiece
}

/**
 * An evaluation score. Exactly one of `cp` / `mate` is set.
 * Always stored White-relative (positive = White is better).
 */
export interface Score {
  cp?: number
  mate?: number
}

/** A single MultiPV candidate line from the engine. */
export interface EngineLine {
  multipv: number
  score: Score
  /** Principal variation as UCI move strings. */
  pv: string[]
  /** First move of the line in SAN, computed against the analysed FEN. */
  firstMoveSan: string
  /** First move from/to for arrow drawing. */
  from: Square
  to: Square
}

/** A parsed `info` line from the engine (raw, side-to-move relative score). */
export interface InfoUpdate {
  depth?: number
  seldepth?: number
  multipv?: number
  scoreCp?: number
  scoreMate?: number
  nodes?: number
  nps?: number
  time?: number
  pv?: string[]
}

/** A board arrow (matches react-chessboard v5 Arrow shape). */
export interface BoardArrow {
  startSquare: string
  endSquare: string
  color: string
}

/** chess.com-style move quality labels. */
export type MoveQualityLabel =
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'

/** Auto-move side selection. */
export type AutoMoveColor = 'w' | 'b' | 'both'

export type TimeControlPreset =
  | 'none'
  | 'classical'
  | 'rapid'
  | 'blitz'
  | 'bullet'
  | 'custom'

export interface TimeControlConfig {
  preset: TimeControlPreset
  enabled: boolean
  minutes: number
  incrementSeconds: number
  delaySeconds: number
}

export interface ClockSnapshot {
  whiteTimeMs: number
  blackTimeMs: number
  activeClock: Color | null
  clockRunning: boolean
  flagged: Color | null
}

export interface ClockStateData extends ClockSnapshot {
  incrementMs: number
  delayMs: number
  enabled: boolean
  started: boolean
  paused: boolean
  clockHistory: ClockSnapshot[]
}

export interface GameSettingsSnapshot {
  enableStockfish: boolean
  autoMove: boolean
  autoMoveColor: AutoMoveColor
  depth: number
  movetime: number
  multipv: number
  showEvalBar: boolean
  showArrows: boolean
  showBestMove: boolean
  showCandidateLines: boolean
  showMoveLabels: boolean
  showMoveLabelExplanations: boolean
  allowUndo: boolean
  enablePgnEditor: boolean
  enableFenTools: boolean
  includePgnHeaders: boolean
  showCoordinates: boolean
  orientation: Orientation
  animationMs: number
  analysisDelayMs: number
  showOpeningName: boolean
  showMaterialBalance: boolean
  showEvalGraph: boolean
  /** Run a background pass over every position after loading a game. */
  enableFullGameAnalysis: boolean
  /** Eval graph y-axis: true = linear centipawns, false = win-probability curve. */
  evalGraphLinear: boolean
  showLegalMoveHighlights: boolean
  showLastMoveHighlight: boolean
  showCheckHighlight: boolean
  timeControl: TimeControlConfig
}

export interface GameFile {
  id: string
  fileName: string
  createdAt: string
  updatedAt: string
  whitePlayer: string
  blackPlayer: string
  mode: WorkspaceMode
  initialFen: string
  currentFen: string
  pgn: string
  moves: string[]
  settings: GameSettingsSnapshot
  clock: ClockStateData | null
  /** Last known per-ply engine evaluations, persisted for finished-game graphs. */
  plyEvals?: (Score | null)[]
  /** Last known per-move quality labels, persisted for finished-game summaries. */
  moveQuality?: (MoveQualityLabel | null)[]
  finish?: GameFinish | null
  analysisSnapshots?: Record<string, Score>
}

export interface NewGameInput {
  fileName: string
  whitePlayer: string
  blackPlayer: string
  side: AutoMoveColor
  mode: WorkspaceMode
  initialFen?: string
  settings: GameSettingsSnapshot
}
