import { useEngineStore } from '../../store/engineStore'
import { useWorkspaceStore } from '../../store/workspaceStore'

interface MenuBarProps {
  onNewGame: () => void
  onOpenGame: () => void
  onOpenProject: () => void
  onSave: () => void
  onSaveAs: () => void
  onSaveProject: () => void
  onImportPgn: () => void
  onExportPgn: () => void
  onImportFen: () => void
  onCopyFen: () => void
  onCopyPgn: () => void
  onEditPosition: () => void
  onCloseGame: () => void
  onSettings: () => void
  onRetryEngine: () => void
  onHelp: () => void
}

export default function MenuBar(props: MenuBarProps) {
  const activeGame = useWorkspaceStore((s) => s.activeGame())
  const saveStatus = useWorkspaceStore((s) => s.saveStatus)
  const workspaceError = useWorkspaceStore((s) => s.workspaceError)
  const engineStatus = useEngineStore((s) => s.status)
  const engineName = useEngineStore((s) => s.engineName)
  const engineError = useEngineStore((s) => s.engineError)

  const engineText =
    engineStatus === 'error'
      ? 'Engine error'
      : engineStatus === 'analysing'
        ? 'Analysing'
        : engineStatus === 'loading'
          ? 'Loading engine'
          : engineName

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-card)]/95 backdrop-blur">
      <div className="mx-auto flex h-11 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <nav className="flex min-w-0 items-center gap-1 text-sm" aria-label="Application menu">
          <div className="mr-2 flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--color-fg)] text-base leading-none text-white">
              ♞
            </span>
            <span className="font-bold tracking-tight">Gambit</span>
          </div>
          <Menu label="File">
            <Item label="New Game" onClick={props.onNewGame} />
            <Item label="Open Saved Game" onClick={props.onOpenGame} />
            <Item label="Open Project File..." onClick={props.onOpenProject} />
            <Divider />
            <Item label="Save to Supabase" onClick={props.onSave} disabled={!activeGame} />
            <Item label="Save As..." onClick={props.onSaveAs} disabled={!activeGame} />
            <Item label="Save Project File..." onClick={props.onSaveProject} disabled={!activeGame} />
            <Divider />
            <Item label="Import PGN" onClick={props.onImportPgn} />
            <Item label="Export PGN" onClick={props.onExportPgn} disabled={!activeGame} />
            <Item label="Import FEN" onClick={props.onImportFen} />
            <Divider />
            <Item label="Copy FEN" onClick={props.onCopyFen} disabled={!activeGame} />
            <Item label="Copy PGN" onClick={props.onCopyPgn} disabled={!activeGame} />
            <Divider />
            <Item label="Close Game" onClick={props.onCloseGame} disabled={!activeGame} />
          </Menu>
          <Menu label="Edit">
            <Item label="Undo" onClick={() => window.dispatchEvent(new Event('gambit:undo'))} disabled={!activeGame} />
            <Item label="Edit Position..." onClick={props.onEditPosition} disabled={!activeGame} />
          </Menu>
          <Menu label="View">
            <Item label="Compact Workspace" onClick={() => undefined} disabled />
          </Menu>
          <Menu label="Engine">
            <Item label="Retry Engine" onClick={props.onRetryEngine} />
            <Item label={engineError ?? engineText} onClick={() => undefined} disabled />
          </Menu>
          <Menu label="Settings">
            <Item label="Preferences..." onClick={props.onSettings} />
          </Menu>
          <Menu label="Help">
            <Item label="About Gambit" onClick={props.onHelp} />
          </Menu>
        </nav>

        <div className="flex min-w-0 items-center gap-3 text-xs text-[var(--color-muted)]">
          <span className="hidden max-w-[220px] truncate font-medium text-[var(--color-fg)] sm:inline">
            {activeGame?.fileName ?? 'No file open'}
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                engineStatus === 'error'
                  ? 'bg-[var(--color-bad)]'
                  : engineStatus === 'analysing'
                    ? 'animate-pulse bg-[var(--color-accent)]'
                    : engineStatus === 'ready'
                      ? 'bg-[var(--color-good)]'
                      : 'bg-[var(--color-muted)]'
              }`}
            />
            {engineText}
          </span>
          <span className="hidden max-w-[280px] truncate rounded bg-[var(--color-elevated)] px-2 py-1 text-[10px] uppercase tracking-wide sm:inline">
            {saveStatus === 'error' && workspaceError ? workspaceError : saveStatus}
          </span>
        </div>
      </div>
    </header>
  )
}

function Menu({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="group/menu relative">
      <button
        type="button"
        className="rounded px-2 py-1 text-[13px] font-medium text-[var(--color-fg)] hover:bg-[var(--color-elevated)]"
      >
        {label}
      </button>
      <div className="invisible absolute left-0 top-full min-w-44 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] p-1 opacity-0 shadow-xl transition group-hover/menu:visible group-hover/menu:opacity-100 group-focus-within/menu:visible group-focus-within/menu:opacity-100">
        {children}
      </div>
    </div>
  )
}

function Item({
  label,
  onClick,
  disabled,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="block w-full rounded-md px-3 py-1.5 text-left text-xs text-[var(--color-fg)] hover:bg-[var(--color-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
    >
      {label}
    </button>
  )
}

function Divider() {
  return <div className="my-1 h-px bg-[var(--color-border)]" />
}
