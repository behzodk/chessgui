import { Chess } from 'chess.js'

/**
 * Parse + validate PGN text via chess.js. Returns a fresh game on success or a
 * readable error on failure (chess.js throws on malformed PGN).
 */
export function loadPgnText(text: string): {
  ok: boolean
  game?: Chess
  error?: string
} {
  const trimmed = text.trim()
  if (!trimmed) return { ok: false, error: 'PGN is empty.' }
  const game = new Chess()
  try {
    game.loadPgn(trimmed)
    return { ok: true, game }
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : 'Invalid PGN.',
    }
  }
}

/** Current game PGN (optionally with standard headers). */
export function exportPgn(
  game: Chess,
  headers?: Record<string, string>,
): string {
  if (headers) {
    for (const [k, v] of Object.entries(headers)) game.header(k, v)
  }
  return game.pgn()
}

/** Trigger a .pgn file download in the browser. */
export function downloadPgn(pgn: string, filename = 'game.pgn') {
  const blob = new Blob([pgn], { type: 'application/x-chess-pgn' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
