import Dialog from './Dialog'
import type { GameFile } from '../../types'

export default function OpenGameDialog({
  open,
  games,
  onClose,
  onOpen,
  onDelete,
}: {
  open: boolean
  games: GameFile[]
  onClose: () => void
  onOpen: (id: string) => void
  onDelete: (id: string) => void
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Open Saved Game" widthClass="max-w-2xl">
      {games.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[var(--color-border)] py-8 text-center text-sm text-[var(--color-muted)]">
          No saved games yet.
        </p>
      ) : (
        <ol className="space-y-2">
          {games.map((game) => (
            <li
              key={game.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{game.fileName}</p>
                <p className="text-xs text-[var(--color-muted)]">
                  {game.whitePlayer} vs {game.blackPlayer} · {game.moves.length} plies ·{' '}
                  {new Date(game.updatedAt).toLocaleString()}
                </p>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpen(game.id)}
                  className="rounded-md bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  Open
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(game.id)}
                  className="rounded-md border border-[var(--color-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-muted)] hover:border-[var(--color-bad)] hover:text-[var(--color-bad)]"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Dialog>
  )
}
