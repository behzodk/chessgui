import Dialog from './Dialog'
import { useSettingsStore } from '../../store/settingsStore'
import type { AutoMoveColor, Orientation, TimeControlConfig } from '../../types'

export default function SettingsDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const s = useSettingsStore()

  return (
    <Dialog open={open} onClose={onClose} title="Settings" widthClass="max-w-3xl">
      <div className="grid gap-5 md:grid-cols-2">
        <Section title="Game">
          <Toggle label="Allow undo" checked={s.allowUndo} onChange={(v) => s.set('allowUndo', v)} />
          <Toggle label="Enable PGN editor" checked={s.enablePgnEditor} onChange={(v) => s.set('enablePgnEditor', v)} />
          <Toggle label="Enable FEN tools" checked={s.enableFenTools} onChange={(v) => s.set('enableFenTools', v)} />
        </Section>

        <Section title="Engine">
          <Toggle label="Enable Stockfish" checked={s.enableStockfish} onChange={(v) => s.set('enableStockfish', v)} />
          <Toggle label="Auto-move" checked={s.autoMove} onChange={(v) => s.set('autoMove', v)} />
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
          <Range label="Engine depth" value={s.depth} min={6} max={20} onChange={(v) => s.set('depth', v)} />
          <Range label="Thinking time (ms)" value={s.movetime} min={0} max={5000} step={100} onChange={(v) => s.set('movetime', v)} />
          <Range label="MultiPV count" value={s.multipv} min={1} max={3} onChange={(v) => s.set('multipv', v)} />
        </Section>

        <Section title="Analysis">
          <Toggle label="Evaluation bar" checked={s.showEvalBar} onChange={(v) => s.set('showEvalBar', v)} />
          <Toggle label="Candidate lines" checked={s.showCandidateLines} onChange={(v) => s.set('showCandidateLines', v)} />
          <Toggle label="Best move" checked={s.showBestMove} onChange={(v) => s.set('showBestMove', v)} />
          <Toggle label="Suggestion arrows" checked={s.showArrows} onChange={(v) => s.set('showArrows', v)} />
          <Toggle label="Move labels" checked={s.showMoveLabels} onChange={(v) => s.set('showMoveLabels', v)} />
          <Toggle label="Move label explanations" checked={s.showMoveLabelExplanations} onChange={(v) => s.set('showMoveLabelExplanations', v)} />
          <Toggle label="Opening name" checked={s.showOpeningName} onChange={(v) => s.set('showOpeningName', v)} />
          <Toggle label="Material balance" checked={s.showMaterialBalance} onChange={(v) => s.set('showMaterialBalance', v)} />
          <Toggle label="Evaluation graph" checked={s.showEvalGraph} onChange={(v) => s.set('showEvalGraph', v)} />
          <Toggle label="Analyze entire game on load" checked={s.enableFullGameAnalysis} onChange={(v) => s.set('enableFullGameAnalysis', v)} />
          <Toggle label="Graph: linear eval axis" checked={s.evalGraphLinear} onChange={(v) => s.set('evalGraphLinear', v)} />
        </Section>

        <Section title="Board">
          <Toggle label="Coordinates" checked={s.showCoordinates} onChange={(v) => s.set('showCoordinates', v)} />
          <Segmented<Orientation>
            label="Orientation"
            value={s.orientation}
            onChange={(v) => s.set('orientation', v)}
            options={[
              { value: 'white', label: 'White' },
              { value: 'black', label: 'Black' },
            ]}
          />
          <Range label="Animation speed (ms)" value={s.animationMs} min={0} max={500} step={50} onChange={(v) => s.set('animationMs', v)} />
          <Range label="Analysis delay after move (ms)" value={s.analysisDelayMs} min={0} max={1000} step={50} onChange={(v) => s.set('analysisDelayMs', v)} />
          <Toggle label="Legal move highlights" checked={s.showLegalMoveHighlights} onChange={(v) => s.set('showLegalMoveHighlights', v)} />
          <Toggle label="Last move highlight" checked={s.showLastMoveHighlight} onChange={(v) => s.set('showLastMoveHighlight', v)} />
          <Toggle label="Check highlight" checked={s.showCheckHighlight} onChange={(v) => s.set('showCheckHighlight', v)} />
        </Section>

        <Section title="Time Control">
          <Toggle
            label="Enable clock"
            checked={s.timeControl.enabled}
            onChange={(v) =>
              s.set('timeControl', { ...s.timeControl, enabled: v, preset: v ? 'rapid' : 'none' })
            }
          />
          <Range label="Minutes per side" value={s.timeControl.minutes} min={1} max={180} onChange={(v) => setTime(s.timeControl, { minutes: v }, s.set)} />
          <Range label="Increment seconds" value={s.timeControl.incrementSeconds} min={0} max={60} onChange={(v) => setTime(s.timeControl, { incrementSeconds: v }, s.set)} />
          <Range label="Delay seconds" value={s.timeControl.delaySeconds} min={0} max={30} onChange={(v) => setTime(s.timeControl, { delaySeconds: v }, s.set)} />
        </Section>

        <Section title="Import / Export">
          <Toggle label="Include PGN headers" checked={s.includePgnHeaders} onChange={(v) => s.set('includePgnHeaders', v)} />
          <button
            type="button"
            onClick={s.reset}
            className="mt-2 rounded-md border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
          >
            Reset to defaults
          </button>
        </Section>
      </div>
    </Dialog>
  )
}

function setTime(
  current: TimeControlConfig,
  patch: Partial<TimeControlConfig>,
  set: ReturnType<typeof useSettingsStore.getState>['set'],
) {
  set('timeControl', { ...current, ...patch, preset: 'custom' })
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
        {title}
      </h3>
      <div className="space-y-2.5">{children}</div>
    </section>
  )
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-1 py-0.5">
      <span className="text-xs text-[var(--color-fg)]">{label}</span>
      <button
        type="button"
        role="switch"
        aria-label={label}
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

export function Range({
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
  onChange: (value: number) => void
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label htmlFor={id} className="text-xs text-[var(--color-fg)]">
          {label}
        </label>
        <span className="text-xs font-semibold tabular-nums text-[var(--color-accent)]">
          {value}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full accent-[var(--color-accent)]"
      />
    </div>
  )
}

export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div>
      <p className="mb-1 text-xs text-[var(--color-fg)]">{label}</p>
      <div
        role="radiogroup"
        aria-label={label}
        className="grid gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] p-0.5"
        style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            onClick={() => onChange(option.value)}
            className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
              option.value === value
                ? 'bg-[var(--color-accent)] text-white'
                : 'text-[var(--color-muted)] hover:text-[var(--color-fg)]'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
