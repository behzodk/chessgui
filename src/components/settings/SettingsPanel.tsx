import { useSettingsStore } from '../../store/settingsStore'
import type { SettingsState } from '../../store/settingsStore'
import { setEngineOption } from '../../engine/stockfishWorker'
import type { AutoMoveColor, Orientation } from '../../types'

/** Professional settings panel: engine + display + export preferences. */
export default function SettingsPanel() {
  const s = useSettingsStore()

  return (
    <section className="card p-3.5">
      <h2 className="mb-3 text-sm font-semibold tracking-tight">Settings</h2>

      {/* Engine */}
      <Group title="Engine">
        <Toggle
          label="Auto-move (engine plays)"
          checked={s.autoMove}
          onChange={(v) => s.set('autoMove', v)}
        />
        {s.autoMove && (
          <Segmented<AutoMoveColor>
            label="Engine plays"
            value={s.autoMoveColor}
            onChange={(v) => s.set('autoMoveColor', v)}
            options={[
              { value: 'w', label: 'White' },
              { value: 'b', label: 'Black' },
              { value: 'both', label: 'Both' },
            ]}
          />
        )}
        <Range
          label="Depth"
          value={s.depth}
          min={6}
          max={20}
          onChange={(v) => s.set('depth', v)}
        />
        <Range
          label="Thinking time (ms, 0 = use depth)"
          value={s.movetime}
          min={0}
          max={5000}
          step={100}
          onChange={(v) => s.set('movetime', v)}
        />
        <Range
          label="MultiPV lines"
          value={s.multipv}
          min={1}
          max={3}
          onChange={(v) => {
            s.set('multipv', v)
            setEngineOption('MultiPV', v)
          }}
        />
        <Toggle
          label="Analyze entire game on load"
          checked={s.enableFullGameAnalysis}
          onChange={(v) => s.set('enableFullGameAnalysis', v)}
        />
      </Group>

      {/* Display */}
      <Group title="Display">
        <Toggle
          label="Evaluation bar"
          checked={s.showEvalBar}
          onChange={(v) => s.set('showEvalBar', v)}
        />
        <Toggle
          label="Suggestion arrows"
          checked={s.showArrows}
          onChange={(v) => s.set('showArrows', v)}
        />
        <Toggle
          label="Best move"
          checked={s.showBestMove}
          onChange={(v) => s.set('showBestMove', v)}
        />
        <Toggle
          label="Board coordinates"
          checked={s.showCoordinates}
          onChange={(v) => s.set('showCoordinates', v)}
        />
        <Segmented<Orientation>
          label="Orientation"
          value={s.orientation}
          onChange={(v) => s.set('orientation', v)}
          options={[
            { value: 'white', label: 'White' },
            { value: 'black', label: 'Black' },
          ]}
        />
        <Range
          label="Animation speed (ms)"
          value={s.animationMs}
          min={0}
          max={500}
          step={50}
          onChange={(v) => s.set('animationMs', v)}
        />
        <Range
          label="Analysis delay (ms)"
          value={s.analysisDelayMs}
          min={0}
          max={1000}
          step={50}
          onChange={(v) => s.set('analysisDelayMs', v)}
        />
      </Group>

      {/* Export */}
      <Group title="Export" last>
        <Toggle
          label="Include PGN headers"
          checked={s.includePgnHeaders}
          onChange={(v) => s.set('includePgnHeaders', v)}
        />
      </Group>

      <button
        type="button"
        onClick={s.reset}
        className="mt-3 w-full rounded-md border border-[var(--color-border)] py-1.5 text-xs font-medium text-[var(--color-muted)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
      >
        Reset to defaults
      </button>
    </section>
  )
}

function Group({
  title,
  children,
  last,
}: {
  title: string
  children: React.ReactNode
  last?: boolean
}) {
  return (
    <div className={last ? '' : 'mb-3 border-b border-[var(--color-border)] pb-3'}>
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
        {title}
      </p>
      <div className="space-y-2.5">{children}</div>
    </div>
  )
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-2">
      <span className="text-xs text-[var(--color-fg)]">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-border-strong)]'
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
            checked ? 'left-[18px]' : 'left-0.5'
          }`}
        />
      </button>
    </label>
  )
}

function Range({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs text-[var(--color-fg)]">{label}</span>
        <span className="text-xs font-semibold tabular-nums text-[var(--color-accent)]">
          {value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--color-accent)]"
      />
    </div>
  )
}

function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div>
      <p className="mb-1 text-xs text-[var(--color-fg)]">{label}</p>
      <div
        className="grid gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] p-0.5"
        style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}
      >
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
              opt.value === value
                ? 'bg-[var(--color-accent)] text-white'
                : 'text-[var(--color-muted)] hover:text-[var(--color-fg)]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  )
}

// Re-export the type so consumers importing from here type-check.
export type { SettingsState }
