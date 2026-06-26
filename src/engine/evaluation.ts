import type { Color, MoveQualityLabel, Score } from '../types'

/**
 * Eval math: normalize engine scores to White-relative, format for display,
 * convert to an eval-bar percentage, and classify move quality.
 */

/** Mate scores map onto a large centipawn magnitude for comparisons/bar. */
const MATE_CP = 100000

/** Convert a side-to-move-relative raw score into a White-relative Score. */
export function normalizeScore(
  raw: { scoreCp?: number; scoreMate?: number },
  sideToMove: Color,
): Score | null {
  const sign = sideToMove === 'w' ? 1 : -1
  if (raw.scoreMate !== undefined) return { mate: raw.scoreMate * sign }
  if (raw.scoreCp !== undefined) return { cp: raw.scoreCp * sign }
  return null
}

/** A White-relative Score as a centipawn number (mate → large magnitude). */
export function scoreToCp(score: Score): number {
  if (score.mate !== undefined) {
    if (score.mate === 0) return score.mate >= 0 ? MATE_CP : -MATE_CP
    return score.mate > 0 ? MATE_CP - score.mate : -MATE_CP - score.mate
  }
  return score.cp ?? 0
}

/** Human-readable eval: "+0.82", "-1.40", "M3", "-M2". */
export function formatEval(score: Score | null): string {
  if (!score) return '—'
  if (score.mate !== undefined) {
    if (score.mate === 0) return '#'
    return score.mate > 0 ? `M${score.mate}` : `-M${Math.abs(score.mate)}`
  }
  const pawns = (score.cp ?? 0) / 100
  const sign = pawns > 0 ? '+' : pawns < 0 ? '' : '+'
  return `${sign}${pawns.toFixed(2)}`
}

/**
 * White-advantage percentage for the eval bar (0 = Black winning, 100 = White
 * winning). Sigmoid on centipawns; mate pins near the extremes.
 */
export function evalToBarPercent(score: Score | null): number {
  if (!score) return 50
  if (score.mate !== undefined) {
    if (score.mate === 0) return score.mate >= 0 ? 100 : 0
    return score.mate > 0 ? 100 : 0
  }
  const cp = score.cp ?? 0
  const pct = 100 / (1 + Math.exp(-0.004 * cp))
  return Math.max(2, Math.min(98, pct))
}

/**
 * Classify a played move by centipawn loss vs the best continuation.
 * `prevWhite` = White-relative eval BEFORE the move (best play assumed).
 * `currWhite` = White-relative eval AFTER the actual move.
 * The loss is measured from the perspective of the side that moved.
 */
export function classifyMove(
  prevWhite: Score,
  currWhite: Score,
  sideThatMoved: Color,
): MoveQualityLabel {
  const prev = scoreToCp(prevWhite)
  const curr = scoreToCp(currWhite)
  // White wants higher; Black wants lower. Loss = how much worse it got.
  const loss = sideThatMoved === 'w' ? prev - curr : curr - prev
  const cpLoss = Math.max(0, loss)

  if (cpLoss <= 10) return 'best'
  if (cpLoss <= 25) return 'excellent'
  if (cpLoss <= 50) return 'good'
  if (cpLoss <= 100) return 'inaccuracy'
  if (cpLoss <= 200) return 'mistake'
  return 'blunder'
}

/** Display metadata for each quality label. */
export const QUALITY_META: Record<
  MoveQualityLabel,
  { label: string; glyph: string; color: string }
> = {
  best: { label: 'Best', glyph: '★', color: 'var(--color-good)' },
  excellent: { label: 'Excellent', glyph: '!', color: 'var(--color-good)' },
  good: { label: 'Good', glyph: '', color: 'var(--color-muted)' },
  inaccuracy: { label: 'Inaccuracy', glyph: '?!', color: 'var(--color-warn)' },
  mistake: { label: 'Mistake', glyph: '?', color: 'var(--color-warn)' },
  blunder: { label: 'Blunder', glyph: '??', color: 'var(--color-bad)' },
}
