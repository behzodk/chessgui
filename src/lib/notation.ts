import { Chess } from 'chess.js'
import type { Square } from '../types'

/** Split a UCI move ("e2e4", "e7e8q") into from/to/promotion. */
export function parseUci(
  uci: string,
): { from: Square; to: Square; promotion?: string } | null {
  if (!uci || uci.length < 4) return null
  return {
    from: uci.slice(0, 2) as Square,
    to: uci.slice(2, 4) as Square,
    promotion: uci[4],
  }
}

/** Convert a single UCI move to SAN in the context of `fen`. */
export function uciToSan(fen: string, uci: string): string | null {
  const parsed = parseUci(uci)
  if (!parsed) return null
  try {
    const probe = new Chess(fen)
    const move = probe.move({
      from: parsed.from,
      to: parsed.to,
      promotion: parsed.promotion,
    })
    return move.san
  } catch {
    return null
  }
}

/**
 * Convert a UCI principal variation to a list of SAN moves, walking the
 * position forward. Stops at the first illegal move (defensive).
 */
export function pvToSan(fen: string, pv: string[], maxPlies = 8): string[] {
  const probe = new Chess(fen)
  const sans: string[] = []
  for (const uci of pv.slice(0, maxPlies)) {
    const parsed = parseUci(uci)
    if (!parsed) break
    try {
      const move = probe.move({
        from: parsed.from,
        to: parsed.to,
        promotion: parsed.promotion,
      })
      sans.push(move.san)
    } catch {
      break
    }
  }
  return sans
}

/** Symbol/glyph for the side to move at a given ply index in a SAN list. */
export function plyToMoveNumber(startFen: string, plyIndex: number): string {
  // Derive full move number + side from the starting FEN's move counter.
  const parts = startFen.split(' ')
  const startFull = parseInt(parts[5] ?? '1', 10) || 1
  const whiteToStart = (parts[1] ?? 'w') === 'w'
  const absPly = plyIndex + (whiteToStart ? 0 : 1)
  const moveNo = startFull + Math.floor(absPly / 2)
  const isWhite = absPly % 2 === 0
  return isWhite ? `${moveNo}.` : `${moveNo}...`
}
