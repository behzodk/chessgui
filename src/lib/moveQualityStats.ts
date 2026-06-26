import type { Move, MoveQualityLabel } from '../types'

export const QUALITY_ORDER: MoveQualityLabel[] = [
  'best',
  'excellent',
  'good',
  'inaccuracy',
  'mistake',
  'blunder',
]

export type QualityCounts = Record<MoveQualityLabel, number>

export function emptyQualityCounts(): QualityCounts {
  return {
    best: 0,
    excellent: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  }
}

export function qualityCountsByColor(
  moves: Move[],
  moveQuality: (MoveQualityLabel | null)[],
): { white: QualityCounts; black: QualityCounts } {
  const white = emptyQualityCounts()
  const black = emptyQualityCounts()

  for (let i = 0; i < moves.length; i++) {
    const quality = moveQuality[i]
    if (!quality) continue
    const bucket = moves[i].color === 'w' ? white : black
    bucket[quality] += 1
  }

  return { white, black }
}
