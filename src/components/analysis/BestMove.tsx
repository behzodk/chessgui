import { useEngineStore } from '../../store/engineStore'
import { useGameStore } from '../../store/gameStore'
import { useSettingsStore } from '../../store/settingsStore'
import { formatEval } from '../../engine/evaluation'
import { parseUci, uciToSan } from '../../lib/notation'
import type { PromotionPiece } from '../../types'

/** The engine's #1 recommendation, in SAN, clickable to play. */
export default function BestMove() {
  const show = useSettingsStore((s) => s.showBestMove)
  const bestMove = useEngineStore((s) => s.bestMove)
  const score = useEngineStore((s) => s.score)
  const fen = useGameStore((s) => s.fen)
  const isGameOver = useGameStore((s) => s.status.isGameOver)
  const makeMove = useGameStore((s) => s.makeMove)

  if (!show) return null

  const san = bestMove ? uciToSan(fen, bestMove) : null

  const play = () => {
    if (!bestMove) return
    const p = parseUci(bestMove)
    if (p) makeMove(p.from, p.to, p.promotion as PromotionPiece | undefined)
  }

  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-medium text-[var(--color-muted)]">
        Best move
      </span>
      {san && !isGameOver ? (
        <button
          type="button"
          onClick={play}
          className="flex items-center gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] px-2.5 py-1 text-sm font-semibold tabular-nums transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
        >
          <span>{san}</span>
          <span className="text-xs font-medium text-[var(--color-muted)]">
            {formatEval(score)}
          </span>
        </button>
      ) : (
        <span className="text-sm text-[var(--color-muted)]">—</span>
      )}
    </div>
  )
}
