import { useEngineStore } from '../../store/engineStore'
import { useGameStore } from '../../store/gameStore'
import { useSettingsStore } from '../../store/settingsStore'
import { resetEngineForRetry } from '../../engine/stockfishWorker'
import BestMove from './BestMove'
import CandidateLines from './CandidateLines'
import MoveQuality from './MoveQuality'

/** Container for all engine-driven analysis output. */
export default function EnginePanel() {
  const ready = useEngineStore((s) => s.ready)
  const engineName = useEngineStore((s) => s.engineName)
  const threaded = useEngineStore((s) => s.threaded)
  const analysing = useEngineStore((s) => s.analysing)
  const status = useEngineStore((s) => s.status)
  const engineError = useEngineStore((s) => s.engineError)
  const depth = useEngineStore((s) => s.depth)
  const nps = useEngineStore((s) => s.nps)
  const openingName = useGameStore((s) => s.openingName)
  const showOpeningName = useSettingsStore((s) => s.showOpeningName)
  const setSetting = useSettingsStore((s) => s.set)

  const retryEngine = () => {
    resetEngineForRetry()
    setSetting('enableStockfish', false)
    window.setTimeout(() => setSetting('enableStockfish', true), 0)
  }

  const npsText =
    nps > 1_000_000
      ? `${(nps / 1_000_000).toFixed(1)}M`
      : nps > 1000
        ? `${Math.round(nps / 1000)}k`
        : `${nps}`

  return (
    <section className="card p-3.5">
      {/* Engine identity + live metrics */}
      <header className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2.5">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              status === 'error'
                ? 'bg-[var(--color-bad)]'
                : analysing
                ? 'animate-pulse bg-[var(--color-accent)]'
                : ready
                  ? 'bg-[var(--color-good)]'
                  : 'bg-[var(--color-muted)]'
            }`}
            aria-hidden
          />
          <h2 className="text-sm font-semibold tracking-tight">
            {status === 'error'
              ? 'Stockfish unavailable'
              : ready
                ? engineName
                : 'Stockfish · loading…'}
          </h2>
          {ready && (
            <span className="rounded bg-[var(--color-elevated)] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--color-muted)]">
              {threaded ? 'Multi-thread' : 'Single-thread'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] tabular-nums text-[var(--color-muted)]">
          <span>d{depth}</span>
          <span>{npsText} nps</span>
        </div>
      </header>

      {status === 'error' && (
        <div className="mt-3 rounded-lg border border-[var(--color-bad)]/30 bg-red-50 p-2 text-xs text-[var(--color-bad)]">
          <p>{engineError ?? 'Stockfish failed.'}</p>
          <button
            type="button"
            onClick={retryEngine}
            className="mt-2 rounded-md border border-[var(--color-bad)]/30 px-2 py-1 font-semibold hover:bg-white"
          >
            Retry engine
          </button>
        </div>
      )}

      {showOpeningName && openingName && (
        <p className="mt-2.5 text-xs">
          <span className="text-[var(--color-muted)]">Opening: </span>
          <span className="font-medium text-[var(--color-fg)]">
            {openingName}
          </span>
        </p>
      )}

      <div className="mt-3 space-y-3">
        <BestMove />
        <MoveQuality />
        <CandidateLines />
      </div>
    </section>
  )
}
