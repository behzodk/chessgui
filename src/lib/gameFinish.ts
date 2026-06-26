import type { GameFinish, GameResult, GameStatus } from '../types'

export function resultFromStatus(status: GameStatus): GameResult {
  if (status.state === 'checkmate') return status.winner === 'w' ? '1-0' : '0-1'
  if (status.isGameOver) return '1/2-1/2'
  return '*'
}

export function finishFromStatus(
  status: GameStatus,
  finishedAt = new Date().toISOString(),
): GameFinish | null {
  if (!status.isGameOver) return null
  return {
    finished: true,
    finishedAt,
    result: resultFromStatus(status),
    reason: status.state,
    winner: status.winner,
  }
}

export function finishReasonLabel(reason: GameFinish['reason']): string {
  switch (reason) {
    case 'checkmate':
      return 'Checkmate'
    case 'stalemate':
      return 'Stalemate'
    case 'insufficient':
      return 'Insufficient material'
    case 'threefold':
      return 'Threefold repetition'
    case 'draw':
      return 'Draw'
    default:
      return 'Game finished'
  }
}
