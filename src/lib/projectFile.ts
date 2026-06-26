import type { GameFile } from '../types'

export interface GambitProjectFile {
  format: 'gambit.project'
  version: 1
  savedAt: string
  game: GameFile
}

interface FilePickerWindow extends Window {
  showSaveFilePicker?: (options?: {
    suggestedName?: string
    types?: Array<{
      description: string
      accept: Record<string, string[]>
    }>
  }) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob) => Promise<void>
      close: () => Promise<void>
    }>
  }>
}

export function projectFromGame(game: GameFile): GambitProjectFile {
  return {
    format: 'gambit.project',
    version: 1,
    savedAt: new Date().toISOString(),
    game,
  }
}

export function serializeProject(game: GameFile): string {
  return JSON.stringify(projectFromGame(game), null, 2)
}

export function parseProject(text: string): {
  ok: boolean
  game?: GameFile
  error?: string
} {
  try {
    const parsed = JSON.parse(text) as Partial<GambitProjectFile>
    if (parsed.format !== 'gambit.project' || parsed.version !== 1 || !parsed.game) {
      return { ok: false, error: 'Not a supported Gambit project file.' }
    }
    if (typeof parsed.game.pgn !== 'string' || !parsed.game.currentFen || !parsed.game.settings) {
      return { ok: false, error: 'Project file is missing required game data.' }
    }
    return { ok: true, game: parsed.game }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unable to parse project file.',
    }
  }
}

export async function saveProjectToDrive(game: GameFile) {
  const filename = `${game.fileName.replace(/[^a-z0-9-_ ]/gi, '').trim() || 'game'}.gambit.json`
  const blob = new Blob([serializeProject(game)], {
    type: 'application/vnd.gambit.project+json',
  })
  const pickerWindow = window as FilePickerWindow

  if (pickerWindow.showSaveFilePicker) {
    const handle = await pickerWindow.showSaveFilePicker({
      suggestedName: filename,
      types: [
        {
          description: 'Gambit project',
          accept: { 'application/json': ['.gambit.json'] },
        },
      ],
    })
    const writable = await handle.createWritable()
    await writable.write(blob)
    await writable.close()
    return
  }

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}
