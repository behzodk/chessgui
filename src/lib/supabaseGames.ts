import type { GameFile } from '../types'

interface SupabaseGameRow {
  id: string
  file_name: string
  updated_at: string
  game: GameFile
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '') ?? ''
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''
const GAMES_TABLE = import.meta.env.VITE_SUPABASE_GAMES_TABLE || 'games'

export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
}

export function supabaseConfigError() {
  return 'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
}

function assertConfigured() {
  if (!isSupabaseConfigured()) throw new Error(supabaseConfigError())
}

function endpoint(path: string) {
  return `${SUPABASE_URL}/rest/v1/${GAMES_TABLE}${path}`
}

function headers(extra?: HeadersInit) {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
    ...extra,
  }
}

async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const text = await response.text().catch(() => '')
    throw new Error(text || `Supabase request failed (${response.status}).`)
  }
  return (await response.json()) as T
}

function toRow(game: GameFile): SupabaseGameRow {
  return {
    id: game.id,
    file_name: game.fileName,
    updated_at: game.updatedAt,
    game,
  }
}

function fromRow(row: SupabaseGameRow): GameFile {
  return {
    ...row.game,
    id: row.game.id || row.id,
    fileName: row.game.fileName || row.file_name,
    updatedAt: row.game.updatedAt || row.updated_at,
  }
}

export async function listRemoteGames(): Promise<GameFile[]> {
  assertConfigured()
  const response = await fetch(endpoint('?select=id,file_name,updated_at,game&order=updated_at.desc'), {
    headers: headers(),
  })
  const rows = await readJson<SupabaseGameRow[]>(response)
  return rows.map(fromRow)
}

export async function getRemoteGame(id: string): Promise<GameFile | null> {
  assertConfigured()
  const response = await fetch(
    endpoint(`?id=eq.${encodeURIComponent(id)}&select=id,file_name,updated_at,game&limit=1`),
    { headers: headers() },
  )
  const rows = await readJson<SupabaseGameRow[]>(response)
  return rows[0] ? fromRow(rows[0]) : null
}

export async function saveRemoteGame(game: GameFile): Promise<GameFile> {
  assertConfigured()
  const response = await fetch(endpoint('?on_conflict=id&select=id,file_name,updated_at,game'), {
    method: 'POST',
    headers: headers({ Prefer: 'resolution=merge-duplicates,return=representation' }),
    body: JSON.stringify(toRow(game)),
  })
  const result = await readJson<SupabaseGameRow[] | SupabaseGameRow>(response)
  const row = Array.isArray(result) ? result[0] : result
  return row ? fromRow(row) : game
}

export async function deleteRemoteGame(id: string): Promise<void> {
  assertConfigured()
  const response = await fetch(endpoint(`?id=eq.${encodeURIComponent(id)}`), {
    method: 'DELETE',
    headers: headers(),
  })
  if (!response.ok) {
    const text = await response.text().catch(() => '')
    throw new Error(text || `Supabase delete failed (${response.status}).`)
  }
}
