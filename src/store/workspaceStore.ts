import { create } from 'zustand'
import {
  deleteRemoteGame,
  getRemoteGame,
  isSupabaseConfigured,
  listRemoteGames,
  saveRemoteGame,
  supabaseConfigError,
} from '../lib/supabaseGames'
import type {
  GameFile,
  GameSettingsSnapshot,
  MoveQualityLabel,
  Score,
  WorkspaceMode,
} from '../types'

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error'

interface GameSnapshotInput {
  currentFen: string
  pgn: string
  moves: string[]
  settings: GameSettingsSnapshot
  clock: GameFile['clock']
  plyEvals?: (Score | null)[]
  moveQuality?: (MoveQualityLabel | null)[]
  finish?: GameFile['finish']
}

interface CreateFileInput extends GameSnapshotInput {
  fileName: string
  whitePlayer: string
  blackPlayer: string
  mode: WorkspaceMode
  initialFen: string
}

interface WorkspaceState {
  games: GameFile[]
  activeGameId: string | null
  saveStatus: SaveStatus
  workspaceError: string | null
  workspaceLoaded: boolean
  activeGame: () => GameFile | null
  hasActiveGame: () => boolean
  loadWorkspace: () => Promise<void>
  loadGameById: (id: string) => Promise<GameFile | null>
  createGameFile: (input: CreateFileInput) => GameFile
  upsertGameFile: (file: GameFile) => GameFile
  openGame: (id: string) => GameFile | null
  saveCurrent: (snapshot: GameSnapshotInput) => void
  cacheAnalysis: (snapshots: Record<string, Score>) => void
  saveAs: (fileName: string, snapshot: GameSnapshotInput) => GameFile | null
  closeGame: () => void
  deleteGame: (id: string) => void
  renameGame: (id: string, fileName: string) => void
  markDirty: () => void
  setSaved: () => void
  setError: (message: string) => void
}

function now() {
  return new Date().toISOString()
}

function id() {
  return `game-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function cleanFileName(name: string) {
  const trimmed = name.trim()
  return trimmed || 'Untitled Game'
}

function sameFileName(a: string, b: string) {
  return cleanFileName(a).localeCompare(cleanFileName(b), undefined, {
    sensitivity: 'accent',
  }) === 0
}

function mergeGame(games: GameFile[], file: GameFile) {
  const rest = games.filter((game) => game.id !== file.id)
  return [file, ...rest].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

function withSnapshot(game: GameFile, snapshot: GameSnapshotInput, updatedAt = now()): GameFile {
  return {
    ...game,
    ...snapshot,
    plyEvals: snapshot.plyEvals ?? [],
    moveQuality: snapshot.moveQuality ?? [],
    updatedAt,
  }
}

function persistFile(file: GameFile, set: (partial: Partial<WorkspaceState>) => void) {
  set({ saveStatus: 'saving', workspaceError: null })
  if (!isSupabaseConfigured()) {
    set({ saveStatus: 'error', workspaceError: supabaseConfigError() })
    return
  }
  void saveRemoteGame(file)
    .then((saved) => {
      useWorkspaceStore.setState((state) => ({
        games: mergeGame(state.games, saved),
        saveStatus: 'saved',
        workspaceError: null,
      }))
    })
    .catch((error) => {
      set({
        saveStatus: 'error',
        workspaceError: error instanceof Error ? error.message : 'Unable to save game.',
      })
    })
}

export const useWorkspaceStore = create<WorkspaceState>()((set, get) => ({
  games: [],
  activeGameId: null,
  saveStatus: 'idle',
  workspaceError: null,
  workspaceLoaded: false,

  activeGame: () => get().games.find((game) => game.id === get().activeGameId) ?? null,
  hasActiveGame: () => Boolean(get().activeGameId),

  loadWorkspace: async () => {
    if (!isSupabaseConfigured()) {
      set({
        games: [],
        workspaceLoaded: true,
        saveStatus: 'error',
        workspaceError: supabaseConfigError(),
      })
      return
    }
    set({ saveStatus: 'saving', workspaceError: null })
    try {
      const games = await listRemoteGames()
      set({ games, workspaceLoaded: true, saveStatus: 'saved', workspaceError: null })
    } catch (error) {
      set({
        workspaceLoaded: true,
        saveStatus: 'error',
        workspaceError: error instanceof Error ? error.message : 'Unable to load games.',
      })
    }
  },

  loadGameById: async (gameId) => {
    if (!isSupabaseConfigured()) {
      set({ saveStatus: 'error', workspaceError: supabaseConfigError() })
      return null
    }
    set({ saveStatus: 'saving', workspaceError: null })
    try {
      const file = await getRemoteGame(gameId)
      if (!file) {
        set({ saveStatus: 'error', workspaceError: 'Saved game not found.' })
        return null
      }
      set((s) => ({
        games: mergeGame(s.games, file),
        activeGameId: file.id,
        saveStatus: 'saved',
        workspaceError: null,
      }))
      return file
    } catch (error) {
      set({
        saveStatus: 'error',
        workspaceError: error instanceof Error ? error.message : 'Unable to load game.',
      })
      return null
    }
  },

  createGameFile: (input) => {
    const stamp = now()
    const file: GameFile = {
      id: id(),
      fileName: cleanFileName(input.fileName),
      createdAt: stamp,
      updatedAt: stamp,
      whitePlayer: input.whitePlayer.trim() || 'White',
      blackPlayer: input.blackPlayer.trim() || 'Black',
      mode: input.mode,
      initialFen: input.initialFen,
      currentFen: input.currentFen,
      pgn: input.pgn,
      moves: input.moves,
      settings: input.settings,
      clock: input.clock,
      plyEvals: input.plyEvals ?? [],
      moveQuality: input.moveQuality ?? [],
      finish: input.finish ?? null,
      analysisSnapshots: {},
    }
    set((s) => ({
      games: mergeGame(s.games, file),
      activeGameId: file.id,
      workspaceError: null,
    }))
    persistFile(file, set)
    return file
  },

  upsertGameFile: (file) => {
    const normalized: GameFile = {
      ...file,
      fileName: cleanFileName(file.fileName),
      updatedAt: file.updatedAt || now(),
      plyEvals: file.plyEvals ?? [],
      moveQuality: file.moveQuality ?? [],
    }
    set((s) => ({
      games: mergeGame(s.games, normalized),
      activeGameId: normalized.id,
      workspaceError: null,
    }))
    persistFile(normalized, set)
    return normalized
  },

  openGame: (gameId) => {
    const file = get().games.find((game) => game.id === gameId) ?? null
    if (!file) {
      set({ saveStatus: 'error', workspaceError: 'Saved game not found.' })
      return null
    }
    set({ activeGameId: file.id, saveStatus: 'saved', workspaceError: null })
    return file
  },

  saveCurrent: (snapshot) => {
    const activeId = get().activeGameId
    if (!activeId) return
    const active = get().games.find((game) => game.id === activeId)
    if (!active) return
    const file = withSnapshot(active, snapshot)
    set((s) => ({
      games: mergeGame(s.games, file),
      activeGameId: file.id,
      workspaceError: null,
    }))
    persistFile(file, set)
  },

  cacheAnalysis: (snapshots) => {
    const activeId = get().activeGameId
    if (!activeId || Object.keys(snapshots).length === 0) return
    const active = get().activeGame()
    if (!active) return
    const file: GameFile = {
      ...active,
      updatedAt: now(),
      analysisSnapshots: { ...(active.analysisSnapshots ?? {}), ...snapshots },
    }
    set((s) => ({ games: mergeGame(s.games, file) }))
    persistFile(file, set)
  },

  saveAs: (fileName, snapshot) => {
    const active = get().activeGame()
    if (!active) return null
    const cleaned = cleanFileName(fileName)
    const existing = get().games.find((game) => sameFileName(game.fileName, cleaned))
    const file: GameFile = existing
      ? {
          ...existing,
          fileName: cleaned,
          whitePlayer: active.whitePlayer,
          blackPlayer: active.blackPlayer,
          mode: active.mode,
          initialFen: active.initialFen,
          ...snapshot,
          plyEvals: snapshot.plyEvals ?? [],
          moveQuality: snapshot.moveQuality ?? [],
          updatedAt: now(),
          analysisSnapshots:
            existing.id === active.id
              ? active.analysisSnapshots
              : existing.analysisSnapshots ?? {},
        }
      : {
          id: id(),
          fileName: cleaned,
          createdAt: now(),
          updatedAt: now(),
          whitePlayer: active.whitePlayer,
          blackPlayer: active.blackPlayer,
          mode: active.mode,
          initialFen: active.initialFen,
          ...snapshot,
          plyEvals: snapshot.plyEvals ?? [],
          moveQuality: snapshot.moveQuality ?? [],
          analysisSnapshots: {},
        }

    set((s) => ({
      games: mergeGame(s.games, file),
      activeGameId: file.id,
      workspaceError: null,
    }))
    persistFile(file, set)
    return file
  },

  closeGame: () => set({ activeGameId: null, saveStatus: 'idle' }),

  deleteGame: (gameId) => {
    set((s) => ({
      games: s.games.filter((game) => game.id !== gameId),
      activeGameId: s.activeGameId === gameId ? null : s.activeGameId,
      saveStatus: s.activeGameId === gameId ? 'idle' : s.saveStatus,
    }))
    if (!isSupabaseConfigured()) {
      set({ saveStatus: 'error', workspaceError: supabaseConfigError() })
      return
    }
    void deleteRemoteGame(gameId).catch((error) => {
      set({
        saveStatus: 'error',
        workspaceError: error instanceof Error ? error.message : 'Unable to delete game.',
      })
    })
  },

  renameGame: (gameId, fileName) => {
    const active = get().games.find((game) => game.id === gameId)
    if (!active) return
    const file: GameFile = {
      ...active,
      fileName: cleanFileName(fileName),
      updatedAt: now(),
    }
    set((s) => ({
      games: mergeGame(s.games, file),
      saveStatus: s.activeGameId === gameId ? 'dirty' : s.saveStatus,
    }))
    persistFile(file, set)
  },

  markDirty: () => set({ saveStatus: 'dirty' }),
  setSaved: () => set({ saveStatus: 'saved', workspaceError: null }),
  setError: (message) => set({ saveStatus: 'error', workspaceError: message }),
}))
