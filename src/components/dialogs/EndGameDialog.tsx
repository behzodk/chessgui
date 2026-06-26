import Dialog from './Dialog'
import EvalGraph from '../analysis/EvalGraph'
import { formatClock } from '../../store/clockStore'
import { finishReasonLabel } from '../../lib/gameFinish'
import { QUALITY_ORDER, qualityCountsByColor } from '../../lib/moveQualityStats'
import type { ClockStateData, GameFinish, Move, MoveQualityLabel } from '../../types'

interface EndGameDialogProps {
  open: boolean
  finish: GameFinish
  fileName: string
  whitePlayer: string
  blackPlayer: string
  moves: Move[]
  moveQuality: (MoveQualityLabel | null)[]
  clock: ClockStateData | null
  onNewGame: () => void
  onOpenGame: () => void
  onExportPgn: () => void
  onSaveProject: () => void
  onCloseToLibrary: () => void
}

export default function EndGameDialog({
  open,
  finish,
  fileName,
  whitePlayer,
  blackPlayer,
  moves,
  moveQuality,
  clock,
  onNewGame,
  onOpenGame,
  onExportPgn,
  onSaveProject,
  onCloseToLibrary,
}: EndGameDialogProps) {
  const qualityCounts = qualityCountsByColor(moves, moveQuality)
  const lastMove = moves[moves.length - 1]?.san ?? 'None'
  const movePairs = Math.ceil(moves.length / 2)

  return (
    <Dialog
      open={open}
      onClose={() => undefined}
      closeable={false}
      title="Game complete"
      widthClass="max-w-4xl"
      footer={
        <>
          <button
            type="button"
            onClick={onCloseToLibrary}
            className="rounded-md border border-[var(--color-border)] px-3 py-2 text-sm font-medium text-[var(--color-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
          >
            Close to library
          </button>
          <button
            type="button"
            onClick={onExportPgn}
            className="rounded-md border border-[var(--color-border)] px-3 py-2 text-sm font-medium text-[var(--color-fg)] hover:border-[var(--color-accent)]"
          >
            Export PGN
          </button>
          <button
            type="button"
            onClick={onSaveProject}
            className="rounded-md border border-[var(--color-border)] px-3 py-2 text-sm font-medium text-[var(--color-fg)] hover:border-[var(--color-accent)]"
          >
            Save file
          </button>
          <button
            type="button"
            onClick={onOpenGame}
            className="rounded-md border border-[var(--color-border)] px-3 py-2 text-sm font-medium text-[var(--color-fg)] hover:border-[var(--color-accent)]"
          >
            Open saved game
          </button>
          <button
            type="button"
            onClick={onNewGame}
            className="rounded-md bg-[var(--color-accent)] px-3 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            New game
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-elevated)] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
                {fileName}
              </p>
              <h3 className="mt-1 text-2xl font-semibold tracking-tight">
                {finish.result}
              </h3>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                {finishReasonLabel(finish.reason)}
                {finish.winner ? ` · ${finish.winner === 'w' ? whitePlayer : blackPlayer} wins` : ''}
              </p>
            </div>
            <span className="rounded-full bg-[var(--color-good)]/10 px-3 py-1 text-xs font-semibold text-[var(--color-good)]">
              Saved automatically
            </span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="White" value={whitePlayer} />
          <Stat label="Black" value={blackPlayer} />
          <Stat label="Moves" value={`${movePairs} (${moves.length} plies)`} />
          <Stat label="Last move" value={lastMove} />
          <Stat label="Finished" value={new Date(finish.finishedAt).toLocaleString()} />
          <Stat label="Reason" value={finishReasonLabel(finish.reason)} />
        </div>

        {clock && (
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
              Clock
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Stat label={`${whitePlayer} remaining`} value={formatClock(clock.whiteTimeMs)} />
              <Stat label={`${blackPlayer} remaining`} value={formatClock(clock.blackTimeMs)} />
            </div>
          </div>
        )}

        <EvalGraph />

        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            Move quality
          </h3>
          <div className="overflow-hidden rounded-md border border-[var(--color-border)]">
            <div className="grid grid-cols-[minmax(5rem,1fr)_repeat(6,minmax(4.5rem,1fr))] border-b border-[var(--color-border)] bg-[var(--color-elevated)] text-[10px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
              <div className="px-3 py-2">Player</div>
              {QUALITY_ORDER.map((label) => (
                <div key={label} className="px-3 py-2 text-right">
                  {label}
                </div>
              ))}
            </div>
            <QualityRow player={whitePlayer} counts={qualityCounts.white} />
            <QualityRow player={blackPlayer} counts={qualityCounts.black} />
          </div>
        </div>

        <p className="text-xs leading-5 text-[var(--color-muted)]">
          This finished game is locked. Start or open another game to leave this summary.
        </p>
      </div>
    </Dialog>
  )
}

function QualityRow({
  player,
  counts,
}: {
  player: string
  counts: Record<MoveQualityLabel, number>
}) {
  return (
    <div className="grid grid-cols-[minmax(5rem,1fr)_repeat(6,minmax(4.5rem,1fr))] border-b border-[var(--color-border)] last:border-b-0">
      <div className="truncate px-3 py-2 text-sm font-semibold text-[var(--color-fg)]">
        {player}
      </div>
      {QUALITY_ORDER.map((label) => (
        <div key={label} className="px-3 py-2 text-right text-sm font-semibold tabular-nums">
          {counts[label]}
        </div>
      ))}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
        {label}
      </p>
      <p className="mt-1 truncate text-sm font-semibold text-[var(--color-fg)]">
        {value}
      </p>
    </div>
  )
}
