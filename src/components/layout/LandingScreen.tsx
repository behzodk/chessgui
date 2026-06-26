import { useWorkspaceStore } from '../../store/workspaceStore'

export default function LandingScreen({
  onCreate,
  onOpen,
  onImportPgn,
  onLoadFen,
}: {
  onCreate: () => void
  onOpen: () => void
  onImportPgn: () => void
  onLoadFen: () => void
}) {
  const gamesCount = useWorkspaceStore((s) => s.games.length)
  const workspaceError = useWorkspaceStore((s) => s.workspaceError)

  return (
    <div className="flex min-h-[calc(100vh-7rem)] items-center justify-center px-4 py-12">
      <section className="w-full max-w-xl text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-fg)] text-3xl text-white">
          ♞
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Gambit</h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--color-muted)]">
          Create a chess analysis file, open a Supabase-saved game, or import a PGN/FEN position.
        </p>
        {workspaceError && (
          <p className="mx-auto mt-3 max-w-md rounded-md border border-[var(--color-warn)]/30 bg-[var(--color-warn)]/10 px-3 py-2 text-xs leading-5 text-[var(--color-muted)]">
            {workspaceError}
          </p>
        )}

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <Action title="Create New Game" detail="Set players, engine mode, panels, and clock." onClick={onCreate} primary />
          <Action title="Open Saved Game" detail={`${gamesCount} saved ${gamesCount === 1 ? 'file' : 'files'} from Supabase.`} onClick={onOpen} />
          <Action title="Import PGN" detail="Paste a complete or partial PGN game." onClick={onImportPgn} />
          <Action title="Load FEN" detail="Start from a specific board position." onClick={onLoadFen} />
        </div>
      </section>
    </div>
  )
}

function Action({
  title,
  detail,
  onClick,
  primary,
}: {
  title: string
  detail: string
  onClick: () => void
  primary?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border p-4 text-left transition ${
        primary
          ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white shadow-sm'
          : 'border-[var(--color-border)] bg-[var(--color-card)] hover:border-[var(--color-accent)]'
      }`}
    >
      <span className="block text-sm font-semibold">{title}</span>
      <span className={`mt-1 block text-xs leading-5 ${primary ? 'text-white/80' : 'text-[var(--color-muted)]'}`}>
        {detail}
      </span>
    </button>
  )
}
