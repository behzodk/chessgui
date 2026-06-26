import { Chess } from 'chess.js'

/**
 * A lenient, editable position model for the interactive board editor. Unlike
 * chess.js, this never rejects "impossible" positions — it just represents
 * whatever the user builds. We serialize to FEN for rendering / applying and
 * surface validation *warnings* separately.
 */

export type PieceColor = 'w' | 'b'
export type PieceLetter = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K'
export type PieceCode = `${PieceColor}${PieceLetter}`

/** square (e.g. "e4") -> piece code (e.g. "wQ"). */
export type Placement = Record<string, PieceCode>

export interface CastlingRights {
  K: boolean
  Q: boolean
  k: boolean
  q: boolean
}

export interface EditPosition {
  placement: Placement
  turn: PieceColor
  castling: CastlingRights
  ep: string // en passant target square, or '-'
  halfmove: number
  fullmove: number
}

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const
export const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const

export const START_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

const charToCode = (ch: string): PieceCode => {
  const color: PieceColor = ch === ch.toUpperCase() ? 'w' : 'b'
  return `${color}${ch.toUpperCase() as PieceLetter}`
}

export const codeToChar = (code: PieceCode): string =>
  code[0] === 'w' ? code[1].toUpperCase() : code[1].toLowerCase()

export function emptyPosition(): EditPosition {
  return {
    placement: {},
    turn: 'w',
    castling: { K: false, Q: false, k: false, q: false },
    ep: '-',
    halfmove: 0,
    fullmove: 1,
  }
}

/** Lenient FEN parse — fills sensible defaults for any missing field. */
export function parseFen(fen: string): EditPosition {
  const [
    board = '8/8/8/8/8/8/8/8',
    turn = 'w',
    castling = '-',
    ep = '-',
    half = '0',
    full = '1',
  ] = fen.trim().split(/\s+/)

  const placement: Placement = {}
  const rows = board.split('/')
  for (let r = 0; r < Math.min(8, rows.length); r++) {
    const rank = 8 - r
    let file = 0
    for (const ch of rows[r]) {
      if (/\d/.test(ch)) {
        file += Number(ch)
      } else if (/[pnbrqkPNBRQK]/.test(ch) && file < 8) {
        placement[`${FILES[file]}${rank}`] = charToCode(ch)
        file++
      }
    }
  }

  return {
    placement,
    turn: turn === 'b' ? 'b' : 'w',
    castling: {
      K: castling.includes('K'),
      Q: castling.includes('Q'),
      k: castling.includes('k'),
      q: castling.includes('q'),
    },
    ep: ep || '-',
    halfmove: Number.isFinite(Number(half)) ? Number(half) : 0,
    fullmove: Number(full) > 0 ? Number(full) : 1,
  }
}

export function toFen(pos: EditPosition): string {
  const rows: string[] = []
  for (let rank = 8; rank >= 1; rank--) {
    let row = ''
    let empty = 0
    for (const f of FILES) {
      const code = pos.placement[`${f}${rank}`]
      if (!code) {
        empty++
      } else {
        if (empty) {
          row += empty
          empty = 0
        }
        row += codeToChar(code)
      }
    }
    if (empty) row += empty
    rows.push(row)
  }
  const board = rows.join('/')
  const castling =
    (pos.castling.K ? 'K' : '') +
      (pos.castling.Q ? 'Q' : '') +
      (pos.castling.k ? 'k' : '') +
      (pos.castling.q ? 'q' : '') || '-'
  const ep = pos.ep && pos.ep !== '' ? pos.ep : '-'
  return `${board} ${pos.turn} ${castling} ${ep} ${pos.halfmove} ${pos.fullmove}`
}

/** react-chessboard position object (square -> { pieceType }). */
export function toBoardPosition(pos: EditPosition): Record<string, { pieceType: string }> {
  const out: Record<string, { pieceType: string }> = {}
  for (const [square, code] of Object.entries(pos.placement)) {
    out[square] = { pieceType: code }
  }
  return out
}

/** Candidate en-passant squares for the side to move (rank depends on turn). */
export function epCandidates(pos: EditPosition): string[] {
  const rank = pos.turn === 'w' ? '6' : '3'
  return FILES.map((f) => `${f}${rank}`)
}

const count = (placement: Placement, code: PieceCode) =>
  Object.values(placement).filter((c) => c === code).length

/**
 * Returns human-readable warnings about why a position may be illegal. Empty
 * array means the position looks legal. Editing is never blocked by these.
 */
export function validatePosition(pos: EditPosition): string[] {
  const warns: string[] = []
  const p = pos.placement

  const wK = count(p, 'wK')
  const bK = count(p, 'bK')
  if (wK !== 1) warns.push(`White has ${wK} king${wK === 1 ? '' : 's'} (needs exactly 1).`)
  if (bK !== 1) warns.push(`Black has ${bK} king${bK === 1 ? '' : 's'} (needs exactly 1).`)

  const pawnOnBack = Object.entries(p).some(
    ([sq, c]) => c[1] === 'P' && (sq[1] === '1' || sq[1] === '8'),
  )
  if (pawnOnBack) warns.push('Pawns cannot sit on the 1st or 8th rank.')

  if (count(p, 'wP') > 8) warns.push('White has more than 8 pawns.')
  if (count(p, 'bP') > 8) warns.push('Black has more than 8 pawns.')

  // Castling rights that don't match the king/rook home squares.
  if (pos.castling.K && (p['e1'] !== 'wK' || p['h1'] !== 'wR'))
    warns.push('White short castling needs Ke1 and Rh1.')
  if (pos.castling.Q && (p['e1'] !== 'wK' || p['a1'] !== 'wR'))
    warns.push('White long castling needs Ke1 and Ra1.')
  if (pos.castling.k && (p['e8'] !== 'bK' || p['h8'] !== 'bR'))
    warns.push('Black short castling needs Ke8 and Rh8.')
  if (pos.castling.q && (p['e8'] !== 'bK' || p['a8'] !== 'bR'))
    warns.push('Black long castling needs Ke8 and Ra8.')

  // The side NOT to move must not already be in check.
  if (wK === 1 && bK === 1 && opponentInCheck(pos)) {
    const side = pos.turn === 'w' ? 'Black' : 'White'
    warns.push(`${side} is in check but it is not their move.`)
  }

  return warns
}

/** Is the side that is NOT to move currently in check? (An illegal position.) */
export function opponentInCheck(pos: EditPosition): boolean {
  try {
    const flipped = new Chess(toFen({ ...pos, turn: pos.turn === 'w' ? 'b' : 'w' }))
    return flipped.inCheck()
  } catch {
    return false
  }
}
