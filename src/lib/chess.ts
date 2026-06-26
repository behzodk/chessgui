import { Chess } from 'chess.js'
import type { Color, Move, Square } from 'chess.js'
import type { GameStatus, PromotionPiece } from '../types'

/**
 * Pure-ish helpers around a chess.js instance. chess.js is the single source of
 * truth for legality — the UI never decides whether a move is legal, it asks
 * here and renders the result.
 */

/** Build a fresh game, optionally from a FEN or PGN. */
export function createGame(): Chess {
  return new Chess()
}

export function gameFromPgn(pgn: string): Chess {
  const game = new Chess()
  try {
    game.loadPgn(pgn)
  } catch {
    // Corrupt persisted PGN — fall back to a new game.
    game.reset()
  }
  return game
}

/** Target squares for a piece on `square` (for click-to-move highlighting). */
export function legalTargets(game: Chess, square: Square): Square[] {
  try {
    return game.moves({ square, verbose: true }).map((m) => (m as Move).to)
  } catch {
    return []
  }
}

/**
 * Would moving from `from` to `to` be a pawn promotion? We check the piece is a
 * pawn reaching the last rank AND that `to` is actually a legal target, so we
 * never open the promotion modal for an illegal move.
 */
export function isPromotion(game: Chess, from: Square, to: Square): boolean {
  const piece = game.get(from)
  if (!piece || piece.type !== 'p') return false
  const lastRank = piece.color === 'w' ? '8' : '1'
  if (to[1] !== lastRank) return false
  return legalTargets(game, from).includes(to)
}

/**
 * Attempt a move. Returns the Move on success or null if illegal — chess.js v1
 * throws on illegal moves, so we catch and normalize to null.
 */
export function tryMove(
  game: Chess,
  from: Square,
  to: Square,
  promotion?: PromotionPiece,
): Move | null {
  try {
    return game.move({ from, to, promotion })
  } catch {
    return null
  }
}

/** Derive the high-level status used across the UI. */
export function deriveStatus(game: Chess): GameStatus {
  const turn: Color = game.turn()
  const inCheck = game.inCheck()

  if (game.isCheckmate()) {
    return {
      state: 'checkmate',
      turn,
      inCheck,
      winner: turn === 'w' ? 'b' : 'w',
      isGameOver: true,
    }
  }
  if (game.isStalemate()) {
    return { state: 'stalemate', turn, inCheck, winner: null, isGameOver: true }
  }
  if (game.isInsufficientMaterial()) {
    return { state: 'insufficient', turn, inCheck, winner: null, isGameOver: true }
  }
  if (game.isThreefoldRepetition()) {
    return { state: 'threefold', turn, inCheck, winner: null, isGameOver: true }
  }
  if (game.isDraw()) {
    return { state: 'draw', turn, inCheck, winner: null, isGameOver: true }
  }
  return {
    state: inCheck ? 'check' : 'playing',
    turn,
    inCheck,
    winner: null,
    isGameOver: false,
  }
}

/** Find the square the side-to-move's king sits on (for the check highlight). */
export function kingSquare(game: Chess): Square | null {
  const turn = game.turn()
  for (const row of game.board()) {
    for (const cell of row) {
      if (cell && cell.type === 'k' && cell.color === turn) {
        return cell.square
      }
    }
  }
  return null
}

export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'

const PIECE_VALUE: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
}

const INITIAL_COUNT: Record<PieceType, number> = {
  p: 8,
  n: 2,
  b: 2,
  r: 2,
  q: 1,
  k: 1,
}

/** Count pieces of each type per color currently on the board. */
function pieceCounts(game: Chess) {
  const counts = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  }
  for (const row of game.board()) {
    for (const cell of row) {
      if (cell) counts[cell.color][cell.type as PieceType] += 1
    }
  }
  return counts
}

/**
 * Pieces each side has captured (i.e. opponent pieces missing vs the start set),
 * each list ordered by descending value for display.
 */
export function capturedPieces(game: Chess): {
  byWhite: PieceType[]
  byBlack: PieceType[]
} {
  const counts = pieceCounts(game)
  const order: PieceType[] = ['q', 'r', 'b', 'n', 'p']
  const missing = (color: 'w' | 'b'): PieceType[] => {
    const list: PieceType[] = []
    for (const t of order) {
      const gone = INITIAL_COUNT[t] - counts[color][t]
      for (let i = 0; i < gone; i++) list.push(t)
    }
    return list
  }
  // White captured black's missing pieces, and vice versa.
  return { byWhite: missing('b'), byBlack: missing('w') }
}

/**
 * FEN for every position in the game: index 0 = initial position, index i = the
 * position after i plies. chess.js verbose moves carry before/after snapshots,
 * so this avoids fragile PGN round-tripping and works for custom roots.
 */
export function positionFens(game: Chess): string[] {
  const history = game.history({ verbose: true }) as Move[]
  if (history.length === 0) return [game.fen()]

  const first = history[0] as Move & { before?: string; after?: string }
  const fens = first.before ? [first.before] : []
  for (const move of history as (Move & { after?: string })[]) {
    if (move.after) fens.push(move.after)
  }

  if (fens.length === history.length + 1) return fens

  // Graceful degradation: preserve every snapshot we can prove, and always end
  // with the live board instead of collapsing the graph to a single point.
  if (fens.length === 0 || fens[fens.length - 1] !== game.fen()) {
    fens.push(game.fen())
  }
  return fens
}

/** Material balance in points (positive = White ahead). */
export function materialBalance(game: Chess): number {
  const counts = pieceCounts(game)
  let bal = 0
  for (const t of Object.keys(PIECE_VALUE) as PieceType[]) {
    bal += (counts.w[t] - counts.b[t]) * PIECE_VALUE[t]
  }
  return bal
}
