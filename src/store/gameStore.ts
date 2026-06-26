import { create } from 'zustand'
import type { Chess } from 'chess.js'
import {
  createGame,
  deriveStatus,
  gameFromPgn,
  isPromotion,
  legalTargets,
  tryMove,
} from '../lib/chess'
import { loadPgnText } from '../lib/pgn'
import { loadFenText } from '../lib/fen'
import { useClockStore } from './clockStore'
import type {
  BoardArrow,
  GameMode,
  GameFile,
  GameStatus,
  LastMove,
  Move,
  MoveQualityLabel,
  PendingPromotion,
  PromotionPiece,
  Score,
  Square,
} from '../types'

/**
 * The chess.js instance lives outside React/Zustand state because it is a
 * mutable, non-serializable object. The store holds a serializable *projection*
 * (FEN, PGN, history, status) that drives rendering, and we re-sync it after
 * every mutation via snapshot().
 */
let game: Chess = createGame()

/** Expose the live instance for read-only consumers (e.g. SAN conversion). */
export function getGame(): Chess {
  return game
}

interface GameState {
  // Projection of the game (drives the board + UI)
  fen: string
  pgn: string
  history: Move[]
  status: GameStatus
  lastMove: LastMove | null

  // Interaction state
  selectedSquare: Square | null
  legalMoves: Square[]
  promotion: PendingPromotion | null

  // Mode
  mode: GameMode

  // Analysis-derived per-position / per-move data
  plyEvals: (Score | null)[] // index i = settled White-relative eval after i plies
  moveQuality: (MoveQualityLabel | null)[] // index = history index (0-based)
  userArrows: BoardArrow[] // manual right-click arrows
  openingName: string | null
  /** Bumped whenever a whole game is loaded in bulk (load/import/new/reset).
   *  Signals the full-game analysis pass to (re)run. Not persisted. */
  loadId: number
  /** True while the interactive position editor is open. Pauses live analysis. */
  editing: boolean

  // Actions
  makeMove: (from: Square, to: Square, promotion?: PromotionPiece) => boolean
  selectSquare: (square: Square) => void
  clearSelection: () => void
  confirmPromotion: (piece: PromotionPiece) => void
  cancelPromotion: () => void
  applyEngineMove: (from: Square, to: Square, promotion?: PromotionPiece) => void
  undo: () => void
  reset: () => void
  startNewGame: (fen?: string) => void
  loadGameFile: (file: GameFile) => void
  setMode: (mode: GameMode) => void
  setEditing: (editing: boolean) => void
  loadPgn: (text: string) => { ok: boolean; error?: string }
  loadFen: (
    text: string,
    options?: { rebaseClock?: boolean },
  ) => { ok: boolean; error?: string }
  setPlyEval: (ply: number, score: Score) => void
  setMoveQuality: (index: number, label: MoveQualityLabel) => void
  setUserArrows: (arrows: BoardArrow[]) => void
  setOpeningName: (name: string | null) => void
}

/** Snapshot the live game into the serializable projection. */
function snapshot(extra?: { lastMove?: LastMove | null }) {
  return {
    fen: game.fen(),
    pgn: game.pgn(),
    history: game.history({ verbose: true }) as Move[],
    status: deriveStatus(game),
    selectedSquare: null,
    legalMoves: [],
    ...(extra ?? {}),
  }
}

/** Reset all analysis-derived data (called after a move/undo/load/reset). */
function freshAnalysis() {
  return {
    plyEvals: [],
    moveQuality: [],
    userArrows: [],
    openingName: null,
  }
}

function updateClockAfterMove(move: Move) {
  const status = deriveStatus(game)
  if (status.isGameOver) {
    useClockStore.getState().finish()
  } else {
    useClockStore.getState().completeMove(move.color, game.turn())
  }
}

export const useGameStore = create<GameState>()(
    (set, get) => ({
      fen: game.fen(),
      pgn: game.pgn(),
      history: [],
      status: deriveStatus(game),
      lastMove: null,

      selectedSquare: null,
      legalMoves: [],
      promotion: null,

      mode: 'analysis',

      plyEvals: [],
      moveQuality: [],
      userArrows: [],
      openingName: null,
      loadId: 0,
      editing: false,

      makeMove: (from, to, promotion) => {
        // Defer to the promotion modal if this is an unspecified promotion.
        if (!promotion && isPromotion(game, from, to)) {
          set({
            promotion: { from, to, color: game.turn() },
            selectedSquare: null,
            legalMoves: [],
          })
          return false
        }
        useClockStore.getState().beforeMove()
        const move = tryMove(game, from, to, promotion)
        if (!move) {
          useClockStore.getState().undoClock()
          return false
        }
        updateClockAfterMove(move)
        // Keep eval history for prior plies; trim quality past this point.
        set({
          ...snapshot({ lastMove: { from: move.from, to: move.to } }),
          userArrows: [],
        })
        return true
      },

      selectSquare: (square) => {
        const { selectedSquare } = get()
        const turn = game.turn()
        const piece = game.get(square)

        if (selectedSquare) {
          if (get().legalMoves.includes(square)) {
            get().makeMove(selectedSquare, square)
            return
          }
          if (piece && piece.color === turn) {
            set({ selectedSquare: square, legalMoves: legalTargets(game, square) })
          } else {
            set({ selectedSquare: null, legalMoves: [] })
          }
          return
        }

        // First click: only select the side to move.
        if (piece && piece.color === turn) {
          set({ selectedSquare: square, legalMoves: legalTargets(game, square) })
        }
      },

      clearSelection: () => set({ selectedSquare: null, legalMoves: [] }),

      confirmPromotion: (piece) => {
        const { promotion } = get()
        if (!promotion) return
        useClockStore.getState().beforeMove()
        const move = tryMove(game, promotion.from, promotion.to, piece)
        if (move) {
          updateClockAfterMove(move)
          set({
            ...snapshot({ lastMove: { from: move.from, to: move.to } }),
            userArrows: [],
          })
        } else {
          useClockStore.getState().undoClock()
        }
        set({ promotion: null })
      },

      cancelPromotion: () => set({ promotion: null }),

      applyEngineMove: (from, to, promotion) => {
        useClockStore.getState().beforeMove()
        const move = tryMove(game, from, to, promotion)
        if (move) {
          updateClockAfterMove(move)
          set({
            ...snapshot({ lastMove: { from: move.from, to: move.to } }),
            userArrows: [],
          })
        } else {
          useClockStore.getState().undoClock()
        }
      },

      undo: () => {
        game.undo()
        useClockStore.getState().undoClock()
        const hist = game.history({ verbose: true }) as Move[]
        const prev = hist[hist.length - 1]
        // Trim per-move analysis to the new (shorter) history length.
        const { plyEvals, moveQuality } = get()
        set({
          ...snapshot({ lastMove: prev ? { from: prev.from, to: prev.to } : null }),
          plyEvals: plyEvals.slice(0, hist.length + 1),
          moveQuality: moveQuality.slice(0, hist.length),
          userArrows: [],
        })
      },

      reset: () => {
        game = createGame()
        useClockStore.getState().resetClock()
        set({
          ...snapshot({ lastMove: null }),
          promotion: null,
          ...freshAnalysis(),
          loadId: get().loadId + 1,
        })
      },

      startNewGame: (fen) => {
        game = fen ? loadFenText(fen).game ?? createGame() : createGame()
        if (deriveStatus(game).isGameOver) useClockStore.getState().finish()
        set({
          ...snapshot({ lastMove: null }),
          promotion: null,
          ...freshAnalysis(),
          loadId: get().loadId + 1,
        })
      },

      loadGameFile: (file) => {
        if (file.pgn.trim()) {
          game = gameFromPgn(file.pgn)
        } else {
          game = loadFenText(file.currentFen).game ?? createGame()
        }
        const hist = game.history({ verbose: true }) as Move[]
        const prev = hist[hist.length - 1]
        const status = deriveStatus(game)
        useClockStore.getState().restore(file.clock)
        if (status.isGameOver) useClockStore.getState().finish()
        set({
          ...snapshot({ lastMove: prev ? { from: prev.from, to: prev.to } : null }),
          mode:
            file.mode === 'play-vs-stockfish' || file.mode === 'stockfish-analysis'
              ? 'analysis'
              : 'local',
          promotion: null,
          plyEvals: file.plyEvals?.slice(0, hist.length + 1) ?? [],
          moveQuality: file.moveQuality?.slice(0, hist.length) ?? [],
          userArrows: [],
          openingName: null,
          loadId: get().loadId + 1,
        })
      },

      setMode: (mode) => set({ mode }),

      setEditing: (editing) => set({ editing }),

      loadPgn: (text) => {
        const res = loadPgnText(text)
        if (!res.ok || !res.game) return { ok: false, error: res.error }
        game = res.game
        const hist = game.history({ verbose: true }) as Move[]
        const prev = hist[hist.length - 1]
        if (deriveStatus(game).isGameOver) useClockStore.getState().finish()
        set({
          ...snapshot({ lastMove: prev ? { from: prev.from, to: prev.to } : null }),
          promotion: null,
          ...freshAnalysis(),
          loadId: get().loadId + 1,
        })
        return { ok: true }
      },

      loadFen: (text, options) => {
        const res = loadFenText(text)
        if (!res.ok || !res.game) return { ok: false, error: res.error }
        game = res.game
        const status = deriveStatus(game)
        if (options?.rebaseClock) {
          useClockStore.getState().rebaseTimeline(status.turn, status.isGameOver)
        } else if (status.isGameOver) {
          useClockStore.getState().finish()
        }
        set({
          ...snapshot({ lastMove: null }),
          promotion: null,
          ...freshAnalysis(),
          loadId: get().loadId + 1,
        })
        return { ok: true }
      },

      setPlyEval: (ply, score) => {
        const plyEvals = get().plyEvals.slice()
        plyEvals[ply] = score
        set({ plyEvals })
      },

      setMoveQuality: (index, label) => {
        const moveQuality = get().moveQuality.slice()
        moveQuality[index] = label
        set({ moveQuality })
      },

      setUserArrows: (userArrows) => set({ userArrows }),
      setOpeningName: (openingName) => set({ openingName }),
    }),
)
