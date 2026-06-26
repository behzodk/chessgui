import type { BoardArrow, EngineLine } from '../../types'

/**
 * Build suggestion arrows from MultiPV candidate lines. Line 1 (best) is the
 * strong accent; subsequent candidates fade to lighter grays so the best move
 * reads first. react-chessboard v5 only styles arrow color per-arrow, so we
 * differentiate by color/opacity rather than width.
 */
const ARROW_COLORS = [
  '#2563eb', // best — accent blue
  '#7c8aa0', // 2nd — slate
  '#a9b4c2', // 3rd — light slate
]

export function buildEngineArrows(
  lines: EngineLine[],
  max = 3,
): BoardArrow[] {
  const arrows: BoardArrow[] = []
  const seen = new Set<string>()
  // MultiPV lines can momentarily share a first move; dedupe by square pair so
  // react-chessboard never receives two arrows with the same key.
  for (const l of lines) {
    if (!l.from || !l.to) continue
    const key = `${l.from}-${l.to}`
    if (seen.has(key)) continue
    seen.add(key)
    arrows.push({
      startSquare: l.from,
      endSquare: l.to,
      color: ARROW_COLORS[arrows.length] ?? ARROW_COLORS[ARROW_COLORS.length - 1],
    })
    if (arrows.length >= max) break
  }
  return arrows
}
