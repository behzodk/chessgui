import type { ReactNode } from 'react'
import { useEngineStore } from '../../store/engineStore'

/** App frame: clean professional header + centered content container. */
export default function AppShell({ children }: { children: ReactNode }) {
  const ready = useEngineStore((s) => s.ready)
  const engineName = useEngineStore((s) => s.engineName)
  const threaded = useEngineStore((s) => s.threaded)

  return (
    <div className="min-h-screen bg-[var(--color-surface)] text-[var(--color-fg)]">
      <header className="sticky top-0 z-20 border-b border-[var(--color-border)] bg-[var(--color-card)]/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--color-fg)] text-base leading-none text-white">
              ♞
            </span>
            <span className="text-sm font-bold tracking-tight">Gambit</span>
            <span className="hidden text-xs text-[var(--color-muted)] sm:inline">
              Analysis
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                ready ? 'bg-[var(--color-good)]' : 'bg-[var(--color-muted)]'
              }`}
              aria-hidden
            />
            <span className="font-medium text-[var(--color-fg)]">
              {ready ? engineName : 'Stockfish'}
            </span>
            {ready && (
              <span className="hidden rounded bg-[var(--color-elevated)] px-1.5 py-0.5 text-[10px] uppercase tracking-wide sm:inline">
                {threaded ? 'MT' : 'ST'}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">{children}</main>
    </div>
  )
}
