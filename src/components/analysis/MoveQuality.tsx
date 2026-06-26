import { useGameStore } from '../../store/gameStore'
import { useSettingsStore } from '../../store/settingsStore'
import { QUALITY_META } from '../../engine/evaluation'

/** Quality badge for the most recently played move. */
export default function MoveQuality() {
  const history = useGameStore((s) => s.history)
  const moveQuality = useGameStore((s) => s.moveQuality)
  const show = useSettingsStore((s) => s.showMoveLabels)

  if (!show) return null
  const idx = history.length - 1
  if (idx < 0) return null
  const label = moveQuality[idx]
  const lastSan = history[idx]?.san
  if (!label || !lastSan) return null

  const meta = QUALITY_META[label]

  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-medium text-[var(--color-muted)]">
        Last move
      </span>
      <span className="flex items-center gap-1.5 text-sm">
        <span className="font-semibold tabular-nums text-[var(--color-fg)]">
          {lastSan}
        </span>
        <span
          className="rounded px-1.5 py-0.5 text-xs font-semibold"
          style={{ color: meta.color, backgroundColor: `${meta.color}1a` }}
        >
          {meta.glyph ? `${meta.glyph} ` : ''}
          {meta.label}
        </span>
      </span>
    </div>
  )
}
