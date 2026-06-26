import { useGameStore } from '../store/gameStore'
import { useSettingsStore } from '../store/settingsStore'
import type { GameMode } from '../types'

/** Primary game controls: new game, undo, flip + play mode. */
export default function Controls() {
  const historyLen = useGameStore((s) => s.history.length)
  const mode = useGameStore((s) => s.mode)
  const reset = useGameStore((s) => s.reset)
  const undo = useGameStore((s) => s.undo)
  const setMode = useGameStore((s) => s.setMode)

  const orientation = useSettingsStore((s) => s.orientation)
  const allowUndo = useSettingsStore((s) => s.allowUndo)
  const setSetting = useSettingsStore((s) => s.set)

  const flip = () =>
    setSetting('orientation', orientation === 'white' ? 'black' : 'white')

  return (
    <section className="card p-3.5">
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={reset}
          className="rounded-md bg-[var(--color-accent)] px-3 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          New Game
        </button>
        <button
          type="button"
          onClick={undo}
          disabled={historyLen === 0 || !allowUndo}
          className="rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 py-2 text-sm font-medium transition-colors hover:border-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[var(--color-border)]"
        >
          Undo
        </button>
        <button
          type="button"
          onClick={flip}
          className="rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 py-2 text-sm font-medium transition-colors hover:border-[var(--color-accent)]"
        >
          Flip
        </button>
      </div>

      <div className="mt-3">
        <Segmented<GameMode>
          value={mode}
          onChange={setMode}
          options={[
            { value: 'analysis', label: 'Stockfish Analysis' },
            { value: 'local', label: 'Local' },
          ]}
        />
      </div>
    </section>
  )
}

function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Game mode"
      className="grid gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] p-0.5"
      style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={opt.value === value}
          onClick={() => onChange(opt.value)}
          className={`rounded px-3 py-1.5 text-sm font-medium transition-colors ${
            opt.value === value
              ? 'bg-[var(--color-accent)] text-white'
              : 'text-[var(--color-muted)] hover:text-[var(--color-fg)]'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
