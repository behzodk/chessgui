import { motion } from 'motion/react'
import { useEngineStore } from '../../store/engineStore'
import { useGameStore } from '../../store/gameStore'
import { useSettingsStore } from '../../store/settingsStore'
import { evalToBarPercent, formatEval } from '../../engine/evaluation'
import type { Score } from '../../types'

/**
 * Chess.com-style vertical evaluation bar. White advantage fills from White's
 * side; the numeric eval is anchored at the leaning end. Terminal positions are
 * read from game status (the engine doesn't search finished games).
 */
export default function EvaluationBar() {
  const score = useEngineStore((s) => s.score)
  const status = useGameStore((s) => s.status)
  const orientation = useSettingsStore((s) => s.orientation)
  const show = useSettingsStore((s) => s.showEvalBar)

  if (!show) return null

  // Resolve a White-advantage percentage + label, handling terminal states.
  let whitePct: number
  let label: string
  let terminalScore: Score | null = score

  if (status.state === 'checkmate') {
    whitePct = status.winner === 'w' ? 100 : 0
    label = '#'
    terminalScore = { mate: 0 }
  } else if (status.isGameOver) {
    whitePct = 50
    label = '½'
    terminalScore = { cp: 0 }
  } else {
    whitePct = evalToBarPercent(score)
    label = formatEval(score)
  }

  const whiteLeads = whitePct >= 50
  // When the board is flipped, White's side is at the top.
  const whiteAtBottom = orientation === 'white'

  return (
    <div
      className="relative w-6 overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-eval-black)]"
      title={terminalScore ? formatEval(terminalScore) : undefined}
      aria-label={`Evaluation ${label}`}
    >
      {/* White fill */}
      <motion.div
        className="absolute inset-x-0 bg-[var(--color-eval-white)]"
        style={whiteAtBottom ? { bottom: 0 } : { top: 0 }}
        initial={false}
        animate={{ height: `${whitePct}%` }}
        transition={{ type: 'spring', stiffness: 140, damping: 22 }}
      />
      {/* Center reference line */}
      <div className="absolute inset-x-0 top-1/2 h-px bg-[var(--color-border-strong)]/60" />

      {/* Numeric label, anchored on the leading side */}
      <span
        className={`absolute inset-x-0 text-center text-[10px] font-semibold tabular-nums ${
          whiteLeads
            ? 'text-[var(--color-eval-black)]'
            : 'text-[var(--color-eval-white)]'
        }`}
        style={
          whiteLeads === whiteAtBottom
            ? { bottom: 3 }
            : { top: 3 }
        }
      >
        {label}
      </span>
    </div>
  )
}
