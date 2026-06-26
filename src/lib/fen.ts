import { Chess } from 'chess.js'

/**
 * Validate a FEN string. chess.js throws from the constructor on an invalid
 * FEN, so we attempt construction and normalize to {ok, error}.
 */
export function validateFen(fen: string): { ok: boolean; error?: string } {
  const trimmed = fen.trim()
  if (!trimmed) return { ok: false, error: 'FEN is empty.' }
  try {
    new Chess(trimmed)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Invalid FEN.' }
  }
}

/** Build a fresh game from FEN text, or return a readable error. */
export function loadFenText(text: string): {
  ok: boolean
  game?: Chess
  error?: string
} {
  const trimmed = text.trim()
  const check = validateFen(trimmed)
  if (!check.ok) return { ok: false, error: check.error }
  return { ok: true, game: new Chess(trimmed) }
}
