# Gambit

Gambit is a browser chess analysis workspace built with React, Vite,
TypeScript, chess.js, Supabase, and Stockfish WASM. It behaves like a
file-based desktop analysis app: create a game file, configure the engine and
board, analyze, save, reopen from a URL, import PGN/FEN, and export PGN.

## Setup

```bash
npm install
npm run dev
```

Supabase is required for the game library:

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_SUPABASE_GAMES_TABLE=games
```

Production build:

```bash
npm run build
npm run preview
```

## Tests

```bash
npm run test
npm run test:watch
npm run lint
```

## Stockfish Behavior

Stockfish runs locally in a Web Worker. The app attempts the multi-threaded WASM
build when the page is cross-origin isolated and falls back to the
single-threaded build otherwise.

Each analysis request receives an internal search ID. A new search stops the
previous one before publishing results, and auto-move only executes when the
returned best move belongs to the latest search and the board FEN still matches
the searched FEN.

Auto-move is disabled by default. Users must explicitly enable it in game
creation or Settings.

## File-Based Game Model

Saved games are stored in Supabase and opened by URL at `/game/:game_id`.
The browser keeps only live runtime state for the currently open page. A saved
game file contains:

- id, file name, created/updated timestamps
- player names and mode
- initial FEN, current FEN, PGN, and SAN move list
- per-game settings
- clock state and clock history
- last known per-ply eval graph data
- last known per-move quality labels
- optional analysis snapshots and finish metadata

Use Save Project File for a portable `.gambit.json` backup that preserves the
exact PGN, current FEN, players, settings, clock/timing state, finish metadata,
move-quality labels, and eval graph. Use Export PGN when you only need a
standard chess PGN.

Recommended Supabase table:

```sql
create table public.games (
  id text primary key,
  file_name text not null,
  updated_at timestamptz not null,
  game jsonb not null
);
```

Configure Row Level Security policies to match your deployment model. For a
private single-user deployment, keep writes restricted to the project owner or
authenticated users. For a public demo, use a separate project/table and accept
that anon-key clients can read/write according to your policies.

## Import and Export

The File menu supports:

- New Game
- Open Game
- Save and Save As, backed by Supabase
- Open Project File / Save Project File (`.gambit.json`)
- Import PGN / Export PGN
- Import FEN
- Copy FEN / Copy PGN
- Close Game

PGN export downloads a `.pgn` file. Project export uses the browser File System
Access API when available and falls back to a download. PGN/FEN import is
validated through chess.js.

## Time Controls

Games can be created with no clock or with classical, rapid, blitz, bullet, or
custom time controls. The clock starts after the first move, decrements the
active side, adds increment after a completed move, supports pause/resume, flags
on timeout, and restores previous clock snapshots when undo is allowed.

## Browser Limitations

Stockfish still runs in the browser. Clipboard actions can fail if the browser
blocks clipboard access. The multi-threaded engine requires cross-origin
isolation headers. Supabase credentials exposed through `VITE_*` variables are
public client credentials, so security must come from RLS policies, not from
hiding the anon key.

## Deployment Notes

To enable SharedArrayBuffer and the multi-threaded Stockfish build, serve the
app with:

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

The Vite dev and preview configs already set these headers. If a host does not
support them, Gambit still works with the single-threaded Stockfish build.
