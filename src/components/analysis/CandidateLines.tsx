import { useEngineStore } from '../../store/engineStore'
import { useGameStore } from '../../store/gameStore'
import { useSettingsStore } from '../../store/settingsStore'
import { formatEval } from '../../engine/evaluation'
import { parseUci, pvToSan } from '../../lib/notation'
import type { PromotionPiece } from '../../types'

/** Top MultiPV candidate lines: eval + first move + PV preview, clickable. */
export default function CandidateLines() {
  const lines = useEngineStore((s) => s.lines)
  const fen = useGameStore((s) => s.fen)
  const isGameOver = useGameStore((s) => s.status.isGameOver)
  const makeMove = useGameStore((s) => s.makeMove)
  const show = useSettingsStore((s) => s.showCandidateLines)

  if (!show || isGameOver) return null

  return (
    <div>
      <div className="mb-1.5 text-xs font-medium text-[var(--color-muted)]">
        Candidate lines
      </div>
      {lines.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">Analysing…</p>
      ) : (
        <ol className="space-y-1">
          {lines.map((line) => {
            const sans = pvToSan(fen, line.pv, 6)
            const play = () => {
              const p = parseUci(line.pv[0] ?? '')
              if (p)
                makeMove(p.from, p.to, p.promotion as PromotionPiece | undefined)
            }
            return (
              <li key={line.multipv}>
                <button
                  type="button"
                  onClick={play}
                  className="group flex w-full items-baseline gap-2 rounded-md px-2 py-1 text-left transition-colors hover:bg-[var(--color-elevated)]"
                >
                  <span className="w-12 shrink-0 text-xs font-semibold tabular-nums text-[var(--color-accent)]">
                    {formatEval(line.score)}
                  </span>
                  <span className="truncate text-sm tabular-nums text-[var(--color-fg)]">
                    {sans.join(' ')}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
