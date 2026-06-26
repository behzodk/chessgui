import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import AnalysisLayout from './components/layout/AnalysisLayout'
import LandingScreen from './components/layout/LandingScreen'
import MenuBar from './components/layout/MenuBar'
import PromotionModal from './components/PromotionModal'
import NewGameDialog from './components/dialogs/NewGameDialog'
import OpenGameDialog from './components/dialogs/OpenGameDialog'
import SettingsDialog from './components/dialogs/SettingsDialog'
import TextDialog from './components/dialogs/TextDialog'
import EndGameDialog from './components/dialogs/EndGameDialog'
import Dialog from './components/dialogs/Dialog'
import { useAnalysis } from './hooks/useAnalysis'
import { useFullGameAnalysis } from './hooks/useFullGameAnalysis'
import { useGameStore } from './store/gameStore'
import { settingsSnapshot, useSettingsStore } from './store/settingsStore'
import { useWorkspaceStore } from './store/workspaceStore'
import { useClockStore } from './store/clockStore'
import { downloadPgn } from './lib/pgn'
import { finishFromStatus } from './lib/gameFinish'
import { parseProject, saveProjectToDrive } from './lib/projectFile'
import type { GameFile, GameFinish, GameSettingsSnapshot, NewGameInput } from './types'
import { resetEngineForRetry } from './engine/stockfishWorker'

type TextMode = 'pgn' | 'fen' | 'save-as' | null

function gameIdFromLocation() {
  const match = window.location.pathname.match(/^\/game\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

function setGameLocation(gameId: string | null) {
  const next = gameId ? `/game/${encodeURIComponent(gameId)}` : '/'
  if (window.location.pathname !== next) {
    window.history.pushState({}, '', next)
  }
}

function App() {
  useAnalysis()
  useFullGameAnalysis()

  const [newOpen, setNewOpen] = useState(false)
  const [openOpen, setOpenOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [textMode, setTextMode] = useState<TextMode>(null)
  const [textError, setTextError] = useState<string | null>(null)
  const [terminalFinish, setTerminalFinish] = useState<GameFinish | null>(null)

  const hasActiveGame = useWorkspaceStore((s) => s.hasActiveGame())
  const games = useWorkspaceStore((s) => s.games)
  const activeGameId = useWorkspaceStore((s) => s.activeGameId)
  const activeGame = useWorkspaceStore((s) => s.activeGame())
  const openGame = useWorkspaceStore((s) => s.openGame)
  const deleteGame = useWorkspaceStore((s) => s.deleteGame)
  const closeGame = useWorkspaceStore((s) => s.closeGame)
  const saveCurrent = useWorkspaceStore((s) => s.saveCurrent)
  const saveAs = useWorkspaceStore((s) => s.saveAs)
  const createGameFile = useWorkspaceStore((s) => s.createGameFile)
  const upsertGameFile = useWorkspaceStore((s) => s.upsertGameFile)
  const loadWorkspace = useWorkspaceStore((s) => s.loadWorkspace)
  const loadGameById = useWorkspaceStore((s) => s.loadGameById)
  const setWorkspaceError = useWorkspaceStore((s) => s.setError)

  const fen = useGameStore((s) => s.fen)
  const pgn = useGameStore((s) => s.pgn)
  const history = useGameStore((s) => s.history)
  const status = useGameStore((s) => s.status)
  const plyEvals = useGameStore((s) => s.plyEvals)
  const moveQuality = useGameStore((s) => s.moveQuality)
  const undo = useGameStore((s) => s.undo)
  const startNewGame = useGameStore((s) => s.startNewGame)
  const loadGameFile = useGameStore((s) => s.loadGameFile)
  const loadPgn = useGameStore((s) => s.loadPgn)
  const loadFen = useGameStore((s) => s.loadFen)
  const setMode = useGameStore((s) => s.setMode)
  const setEditing = useGameStore((s) => s.setEditing)

  const settings = useSettingsStore()
  const configureClock = useClockStore((s) => s.configure)
  const tickClock = useClockStore((s) => s.tick)
  const clockRunning = useClockStore((s) => s.clockRunning)
  const activeClock = useClockStore((s) => s.activeClock)
  const whiteTimeMs = useClockStore((s) => s.whiteTimeMs)
  const blackTimeMs = useClockStore((s) => s.blackTimeMs)
  const clockEnabled = useClockStore((s) => s.enabled)
  const allowUndo = useSettingsStore((s) => s.allowUndo)

  const loadedFileId = useRef<string | null>(null)
  const routingReady = useRef(false)
  const projectInputRef = useRef<HTMLInputElement>(null)
  const terminalSavedRef = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const applyLoadedFile = (file: GameFile) => {
      useSettingsStore.getState().applySnapshot(file.settings)
      useClockStore.getState().configure(file.settings.timeControl)
      useGameStore.getState().loadGameFile(file)
    }
    async function bootWorkspace() {
      await loadWorkspace()
      if (cancelled) return
      const routeGameId = gameIdFromLocation()
      if (routeGameId) {
        const file = await loadGameById(routeGameId)
        if (!cancelled && file) applyLoadedFile(file)
      }
      routingReady.current = true
    }
    void bootWorkspace()

    const onPopState = async () => {
      const routeGameId = gameIdFromLocation()
      if (!routeGameId) {
        closeGame()
        return
      }
      const file = await useWorkspaceStore.getState().loadGameById(routeGameId)
      if (file) applyLoadedFile(file)
    }
    window.addEventListener('popstate', onPopState)
    return () => {
      cancelled = true
      window.removeEventListener('popstate', onPopState)
    }
  }, [loadWorkspace, loadGameById, closeGame])

  useEffect(() => {
    if (!activeGame) {
      loadedFileId.current = null
      return
    }
    if (loadedFileId.current === activeGame.id) return
    loadedFileId.current = activeGame.id
    useSettingsStore.getState().applySnapshot(activeGame.settings)
    useClockStore.getState().configure(activeGame.settings.timeControl)
    useGameStore.getState().loadGameFile(activeGame)
  }, [activeGame?.id, activeGame])

  useEffect(() => {
    if (!routingReady.current) return
    setGameLocation(activeGameId)
  }, [activeGameId])

  useEffect(() => {
    const onUndo = () => {
      if (allowUndo) undo()
    }
    window.addEventListener('gambit:undo', onUndo)
    return () => window.removeEventListener('gambit:undo', onUndo)
  }, [allowUndo, undo])

  useEffect(() => {
    if (!activeGameId) return
    useWorkspaceStore.getState().markDirty()
    const timer = window.setTimeout(() => {
      useWorkspaceStore.getState().saveCurrent({
        currentFen: useGameStore.getState().fen,
        pgn: useGameStore.getState().pgn,
        moves: useGameStore.getState().history.map((move) => move.san),
        settings: settingsSnapshot(useSettingsStore.getState()),
        clock: useClockStore.getState().snapshot(),
        plyEvals: useGameStore.getState().plyEvals,
        moveQuality: useGameStore.getState().moveQuality,
        finish: terminalFinish,
      })
    }, 450)
    return () => window.clearTimeout(timer)
  }, [
    activeGameId,
    fen,
    pgn,
    history.length,
    settings,
    activeClock,
    clockRunning,
    whiteTimeMs,
    blackTimeMs,
    plyEvals,
    moveQuality,
    terminalFinish,
  ])

  useEffect(() => {
    if (!clockRunning) return
    let last = performance.now()
    const timer = window.setInterval(() => {
      const now = performance.now()
      tickClock(now - last)
      last = now
    }, 250)
    return () => window.clearInterval(timer)
  }, [clockRunning, tickClock])

  function liveSnapshot(finish: GameFinish | null = terminalFinish) {
    return {
      currentFen: useGameStore.getState().fen,
      pgn: useGameStore.getState().pgn,
      moves: useGameStore.getState().history.map((move) => move.san),
      settings: settingsSnapshot(useSettingsStore.getState()),
      clock: useClockStore.getState().snapshot(),
      plyEvals: useGameStore.getState().plyEvals,
      moveQuality: useGameStore.getState().moveQuality,
      finish,
    }
  }

  function currentGameFile(): GameFile | null {
    const base = useWorkspaceStore.getState().activeGame()
    if (!base) return null
    return {
      ...base,
      ...liveSnapshot(),
      updatedAt: new Date().toISOString(),
    }
  }

  function saveNow() {
    saveCurrent(liveSnapshot())
  }

  function applySettings(snapshot: GameSettingsSnapshot) {
    useSettingsStore.getState().applySnapshot(snapshot)
    configureClock(snapshot.timeControl)
  }

  function applyFile(file: NonNullable<typeof activeGame>) {
    applySettings(file.settings)
    loadGameFile(file)
  }

  function createGame(input: NewGameInput) {
    setTerminalFinish(null)
    terminalSavedRef.current = null
    applySettings(input.settings)
    startNewGame(input.initialFen)
    setMode(input.mode === 'local-analysis' ? 'local' : 'analysis')
    const live = liveSnapshot()
    createGameFile({
      fileName: input.fileName,
      whitePlayer: input.whitePlayer,
      blackPlayer: input.blackPlayer,
      mode: input.mode,
      initialFen: input.initialFen ?? live.currentFen,
      ...live,
    })
    setNewOpen(false)
  }

  function openSavedGame(id: string) {
    const file = openGame(id)
    if (file) applyFile(file)
    setOpenOpen(false)
  }

  function importPgn(text: string) {
    const res = loadPgn(text)
    if (!res.ok) {
      setTextError(res.error ?? 'Invalid PGN.')
      return
    }
    const snapshot = liveSnapshot()
    const baseSettings = settingsSnapshot(useSettingsStore.getState())
    if (!activeGameId) {
      createGameFile({
        fileName: 'Imported PGN',
        whitePlayer: 'White',
        blackPlayer: 'Black',
        mode: 'stockfish-analysis',
        initialFen: snapshot.currentFen,
        ...snapshot,
        settings: baseSettings,
      })
    } else {
      saveCurrent(snapshot)
    }
    setTextError(null)
    setTextMode(null)
  }

  function importFen(text: string) {
    const res = loadFen(text, { rebaseClock: true })
    if (!res.ok) {
      setTextError(res.error ?? 'Invalid FEN.')
      return
    }
    const snapshot = liveSnapshot()
    const baseSettings = settingsSnapshot(useSettingsStore.getState())
    if (!activeGameId) {
      createGameFile({
        fileName: 'Imported FEN',
        whitePlayer: 'White',
        blackPlayer: 'Black',
        mode: 'stockfish-analysis',
        initialFen: snapshot.currentFen,
        ...snapshot,
        settings: baseSettings,
      })
    } else {
      saveCurrent(snapshot)
    }
    setTextError(null)
    setTextMode(null)
  }

  async function saveProjectFile() {
    const file = currentGameFile()
    if (!file) return
    try {
      saveCurrent(liveSnapshot())
      await saveProjectToDrive(file)
      useWorkspaceStore.getState().setSaved()
    } catch (error) {
      setWorkspaceError(error instanceof Error ? error.message : 'Unable to save project file.')
    }
  }

  useEffect(() => {
    if (!activeGameId) {
      setTerminalFinish(null)
      terminalSavedRef.current = null
      return
    }
    if (activeGame?.finish?.finished) {
      setTerminalFinish(activeGame.finish)
      terminalSavedRef.current = `${activeGameId}:${activeGame.finish.finishedAt}`
      return
    }
    if (!status.isGameOver) {
      setTerminalFinish(null)
      terminalSavedRef.current = null
      return
    }

    const finish = terminalFinish ?? finishFromStatus(status)
    if (!finish) return
    setTerminalFinish(finish)

    const saveKey = `${activeGameId}:${finish.finishedAt}`
    if (terminalSavedRef.current === saveKey) return
    terminalSavedRef.current = saveKey
    useWorkspaceStore.getState().saveCurrent(liveSnapshot(finish))
  }, [
    activeGameId,
    activeGame?.finish,
    status,
    terminalFinish,
  ])

  async function openProjectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const text = await file.text()
    const parsed = parseProject(text)
    if (!parsed.ok || !parsed.game) {
      setWorkspaceError(parsed.error ?? 'Unable to open project file.')
      return
    }
    const loaded = upsertGameFile(parsed.game)
    applyFile(loaded)
  }

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      setWorkspaceError(`Unable to copy ${label}.`)
    }
  }

  function retryEngine() {
    resetEngineForRetry()
    useSettingsStore.getState().set('enableStockfish', false)
    window.setTimeout(() => useSettingsStore.getState().set('enableStockfish', true), 0)
  }

  const textDialog =
    textMode === 'pgn'
      ? {
          title: 'Import PGN',
          label: 'PGN text',
          action: 'Import PGN',
          initial: '',
          submit: importPgn,
        }
      : textMode === 'fen'
        ? {
            title: 'Import FEN',
            label: 'FEN text',
            action: 'Load FEN',
            initial: '',
            submit: importFen,
          }
        : textMode === 'save-as'
          ? {
              title: 'Save As',
              label: 'New file name',
              action: 'Save As',
              initial: activeGame?.fileName ?? 'Untitled Game',
              submit: (name: string) => {
                saveAs(name, liveSnapshot())
                setTextMode(null)
              },
            }
          : null

  return (
    <div className="min-h-screen bg-[var(--color-surface)] text-[var(--color-fg)]">
      <MenuBar
        onNewGame={() => setNewOpen(true)}
        onOpenGame={() => setOpenOpen(true)}
        onOpenProject={() => projectInputRef.current?.click()}
        onSave={saveNow}
        onSaveAs={() => setTextMode('save-as')}
        onSaveProject={saveProjectFile}
        onImportPgn={() => {
          setTextError(null)
          setTextMode('pgn')
        }}
        onExportPgn={() => downloadPgn(pgn)}
        onImportFen={() => {
          setTextError(null)
          setTextMode('fen')
        }}
        onCopyFen={() => copyText(fen, 'FEN')}
        onCopyPgn={() => copyText(pgn, 'PGN')}
        onEditPosition={() => setEditing(true)}
        onCloseGame={closeGame}
        onSettings={() => setSettingsOpen(true)}
        onRetryEngine={retryEngine}
        onHelp={() => setHelpOpen(true)}
      />
      <input
        ref={projectInputRef}
        type="file"
        accept=".gambit.json,application/json"
        className="hidden"
        onChange={openProjectFile}
      />

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        {hasActiveGame ? (
          <AnalysisLayout />
        ) : (
          <LandingScreen
            onCreate={() => setNewOpen(true)}
            onOpen={() => setOpenOpen(true)}
            onImportPgn={() => setTextMode('pgn')}
            onLoadFen={() => setTextMode('fen')}
          />
        )}
      </main>

      <PromotionModal />
      {terminalFinish && activeGame && (
        <EndGameDialog
          open
          finish={terminalFinish}
          fileName={activeGame.fileName}
          whitePlayer={activeGame.whitePlayer}
          blackPlayer={activeGame.blackPlayer}
          moves={history}
          moveQuality={moveQuality}
          clock={clockEnabled ? useClockStore.getState().snapshot() : null}
          onNewGame={() => setNewOpen(true)}
          onOpenGame={() => setOpenOpen(true)}
          onExportPgn={() => downloadPgn(pgn)}
          onSaveProject={saveProjectFile}
          onCloseToLibrary={closeGame}
        />
      )}
      <NewGameDialog open={newOpen} onClose={() => setNewOpen(false)} onCreate={createGame} />
      <OpenGameDialog
        open={openOpen}
        games={games}
        onClose={() => setOpenOpen(false)}
        onOpen={openSavedGame}
        onDelete={deleteGame}
      />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      {textDialog && (
        <TextDialog
          open
          title={textDialog.title}
          label={textDialog.label}
          initialValue={textDialog.initial}
          actionLabel={textDialog.action}
          error={textError}
          onClose={() => setTextMode(null)}
          onSubmit={textDialog.submit}
        />
      )}
      <Dialog open={helpOpen} onClose={() => setHelpOpen(false)} title="About Gambit">
        <div className="space-y-2 text-sm leading-6 text-[var(--color-muted)]">
          <p>
            Gambit is a Supabase-backed chess analysis workspace. Saved games open by
            URL at /game/game_id; project export downloads a portable backup file.
          </p>
          <p>
            Stockfish runs locally in a Web Worker. Auto-move is disabled by default and
            only runs when explicitly enabled.
          </p>
        </div>
      </Dialog>
    </div>
  )
}

export default App
