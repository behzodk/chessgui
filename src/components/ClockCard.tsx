import { formatClock, useClockStore } from '../store/clockStore'

export default function ClockCard() {
  const enabled = useClockStore((s) => s.enabled)
  const whiteTimeMs = useClockStore((s) => s.whiteTimeMs)
  const blackTimeMs = useClockStore((s) => s.blackTimeMs)
  const activeClock = useClockStore((s) => s.activeClock)
  const running = useClockStore((s) => s.clockRunning)
  const paused = useClockStore((s) => s.paused)
  const flagged = useClockStore((s) => s.flagged)
  const pause = useClockStore((s) => s.pause)
  const resume = useClockStore((s) => s.resume)

  if (!enabled) return null

  return (
    <section className="card p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold tracking-tight">Clock</h2>
        <button
          type="button"
          onClick={paused || !running ? resume : pause}
          className="rounded-md border border-[var(--color-border)] px-2 py-1 text-xs font-medium text-[var(--color-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
        >
          {paused || !running ? 'Resume' : 'Pause'}
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <ClockSide label="White" active={activeClock === 'w'} flagged={flagged === 'w'} time={whiteTimeMs} />
        <ClockSide label="Black" active={activeClock === 'b'} flagged={flagged === 'b'} time={blackTimeMs} />
      </div>
      {flagged && (
        <p className="mt-2 text-xs font-semibold text-[var(--color-bad)]">
          {flagged === 'w' ? 'White' : 'Black'} lost on time.
        </p>
      )}
    </section>
  )
}

function ClockSide({
  label,
  time,
  active,
  flagged,
}: {
  label: string
  time: number
  active: boolean
  flagged: boolean
}) {
  return (
    <div
      className={`rounded-lg border px-3 py-2 ${
        active
          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
          : 'border-[var(--color-border)] bg-[var(--color-elevated)]'
      }`}
    >
      <div className="text-[11px] font-medium text-[var(--color-muted)]">{label}</div>
      <div className={`text-lg font-semibold tabular-nums ${flagged ? 'text-[var(--color-bad)]' : ''}`}>
        {formatClock(time)}
      </div>
    </div>
  )
}
