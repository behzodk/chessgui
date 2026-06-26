import { useMemo, useState } from 'react'
import Dialog from './Dialog'
import { DEFAULT_SETTINGS } from '../../store/settingsStore'
import { Segmented, Toggle } from './SettingsDialog'
import type {
  AutoMoveColor,
  GameSettingsSnapshot,
  NewGameInput,
  TimeControlPreset,
  WorkspaceMode,
} from '../../types'

const PRESETS: Record<TimeControlPreset, { minutes: number; increment: number; enabled: boolean }> = {
  none: { minutes: 10, increment: 0, enabled: false },
  classical: { minutes: 90, increment: 30, enabled: true },
  rapid: { minutes: 10, increment: 5, enabled: true },
  blitz: { minutes: 5, increment: 3, enabled: true },
  bullet: { minutes: 1, increment: 0, enabled: true },
  custom: { minutes: 10, increment: 0, enabled: true },
}

export default function NewGameDialog({
  open,
  onClose,
  onCreate,
}: {
  open: boolean
  onClose: () => void
  onCreate: (input: NewGameInput) => void
}) {
  const [fileName, setFileName] = useState('Untitled Game')
  const [whitePlayer, setWhitePlayer] = useState('White')
  const [blackPlayer, setBlackPlayer] = useState('Black')
  const [side, setSide] = useState<AutoMoveColor>('both')
  const [mode, setMode] = useState<WorkspaceMode>('stockfish-analysis')
  const [settings, setSettings] = useState<GameSettingsSnapshot>(DEFAULT_SETTINGS)

  const canCreate = fileName.trim().length > 0
  const time = settings.timeControl

  const footer = (
    <>
      <button
        type="button"
        onClick={onClose}
        className="rounded-md border border-[var(--color-border)] px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] hover:bg-[var(--color-elevated)]"
      >
        Cancel
      </button>
      <button
        type="button"
        disabled={!canCreate}
        onClick={() =>
          onCreate({
            fileName,
            whitePlayer,
            blackPlayer,
            side,
            mode,
            settings: {
              ...settings,
              autoMoveColor: side,
              autoMove: mode === 'play-vs-stockfish' ? settings.autoMove : false,
              enableStockfish: mode !== 'local-analysis' && settings.enableStockfish,
            },
          })
        }
        className="rounded-md bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Create Game
      </button>
    </>
  )

  const update = (patch: Partial<GameSettingsSnapshot>) =>
    setSettings((current) => ({ ...current, ...patch }))

  const updateTime = (preset: TimeControlPreset) => {
    const config = PRESETS[preset]
    update({
      timeControl: {
        preset,
        enabled: config.enabled,
        minutes: config.minutes,
        incrementSeconds: config.increment,
        delaySeconds: time.delaySeconds,
      },
    })
  }

  const modeOptions = useMemo(
    () => [
      { value: 'local-analysis' as WorkspaceMode, label: 'Local analysis' },
      { value: 'stockfish-analysis' as WorkspaceMode, label: 'Stockfish Analysis' },
      { value: 'play-vs-stockfish' as WorkspaceMode, label: 'Play vs Stockfish' },
    ],
    [],
  )

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create New Game"
      footer={footer}
      widthClass="max-w-4xl"
    >
      <div className="grid gap-5 md:grid-cols-[1fr_1fr]">
        <section className="space-y-3">
          <Field label="Game / file name" value={fileName} onChange={setFileName} />
          <Field label="White player" value={whitePlayer} onChange={setWhitePlayer} />
          <Field label="Black player" value={blackPlayer} onChange={setBlackPlayer} />
          <Segmented<AutoMoveColor>
            label="Side selection"
            value={side}
            onChange={setSide}
            options={[
              { value: 'w', label: 'White' },
              { value: 'b', label: 'Black' },
              { value: 'both', label: 'Both / manual' },
            ]}
          />
          <Segmented<WorkspaceMode>
            label="Mode"
            value={mode}
            onChange={setMode}
            options={modeOptions}
          />
        </section>

        <section>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            Features
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <Toggle label="Enable Stockfish" checked={settings.enableStockfish} onChange={(v) => update({ enableStockfish: v })} />
            <Toggle label="Auto-move" checked={settings.autoMove} onChange={(v) => update({ autoMove: v })} />
            <Toggle label="Evaluation bar" checked={settings.showEvalBar} onChange={(v) => update({ showEvalBar: v })} />
            <Toggle label="Candidate lines" checked={settings.showCandidateLines} onChange={(v) => update({ showCandidateLines: v })} />
            <Toggle label="Suggestion arrows" checked={settings.showArrows} onChange={(v) => update({ showArrows: v })} />
            <Toggle label="Move labels" checked={settings.showMoveLabels} onChange={(v) => update({ showMoveLabels: v })} />
            <Toggle label="Move label explanations" checked={settings.showMoveLabelExplanations} onChange={(v) => update({ showMoveLabelExplanations: v })} />
            <Toggle label="Allow undo" checked={settings.allowUndo} onChange={(v) => update({ allowUndo: v })} />
            <Toggle label="PGN editor" checked={settings.enablePgnEditor} onChange={(v) => update({ enablePgnEditor: v })} />
            <Toggle label="FEN tools" checked={settings.enableFenTools} onChange={(v) => update({ enableFenTools: v })} />
          </div>
        </section>

        <section className="md:col-span-2">
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            Time Control
          </h3>
          <Segmented<TimeControlPreset>
            label="Clock preset"
            value={time.preset}
            onChange={updateTime}
            options={[
              { value: 'none', label: 'No clock' },
              { value: 'classical', label: 'Classical' },
              { value: 'rapid', label: 'Rapid' },
              { value: 'blitz', label: 'Blitz' },
              { value: 'bullet', label: 'Bullet' },
              { value: 'custom', label: 'Custom' },
            ]}
          />
          {time.preset === 'custom' && (
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <NumberField
                label="Minutes per side"
                value={time.minutes}
                min={1}
                onChange={(minutes) =>
                  update({ timeControl: { ...time, minutes, enabled: true, preset: 'custom' } })
                }
              />
              <NumberField
                label="Increment seconds"
                value={time.incrementSeconds}
                min={0}
                onChange={(incrementSeconds) =>
                  update({
                    timeControl: { ...time, incrementSeconds, enabled: true, preset: 'custom' },
                  })
                }
              />
              <NumberField
                label="Delay seconds"
                value={time.delaySeconds}
                min={0}
                onChange={(delaySeconds) =>
                  update({ timeControl: { ...time, delaySeconds, enabled: true, preset: 'custom' } })
                }
              />
            </div>
          )}
        </section>
      </div>
    </Dialog>
  )
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-[var(--color-muted)]">
        {label}
      </span>
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 py-2 text-sm outline-none focus:border-[var(--color-accent)]"
      />
    </label>
  )
}

function NumberField({
  label,
  value,
  min,
  onChange,
}: {
  label: string
  value: number
  min: number
  onChange: (value: number) => void
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-[var(--color-muted)]">
        {label}
      </span>
      <input
        type="number"
        min={min}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 py-2 text-sm outline-none focus:border-[var(--color-accent)]"
      />
    </label>
  )
}
