import { useMemo, useState } from 'react'
import { Chessboard, ChessboardProvider, SparePiece } from 'react-chessboard'
import { useGameStore } from '../../store/gameStore'
import { useSettingsStore } from '../../store/settingsStore'
import { loadFenText, validateFen } from '../../lib/fen'
import {
  emptyPosition,
  epCandidates,
  parseFen,
  START_FEN,
  toBoardPosition,
  toFen,
  validatePosition,
} from '../../lib/positionEditor'
import type {
  CastlingRights,
  EditPosition,
  PieceCode,
  PieceColor,
} from '../../lib/positionEditor'

const BLACK_TRAY: PieceCode[] = ['bK', 'bQ', 'bR', 'bB', 'bN', 'bP']
const WHITE_TRAY: PieceCode[] = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP']

/**
 * Interactive position editor (Lichess/Chess.com style). Drag pieces from the
 * trays onto the board, move pieces between squares, and drag off-board (or
 * right-click) to remove. Board, FEN, and metadata stay synchronized; applying
 * loads the position into the game so analysis/engine resume on the new FEN.
 */
export default function PositionEditor() {
  const setEditing = useGameStore((s) => s.setEditing)
  const loadFen = useGameStore((s) => s.loadFen)
  const orientation = useSettingsStore((s) => s.orientation)
  const showCoordinates = useSettingsStore((s) => s.showCoordinates)
  const setSetting = useSettingsStore((s) => s.set)

  const [pos, setPos] = useState<EditPosition>(() =>
    parseFen(useGameStore.getState().fen),
  )
  const [loadInput, setLoadInput] = useState('')
  const [loadInputError, setLoadInputError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const fen = useMemo(() => toFen(pos), [pos])
  const warnings = useMemo(() => validatePosition(pos), [pos])
  const boardPosition = useMemo(() => toBoardPosition(pos), [pos])

  const mutate = (fn: (draft: EditPosition) => void) =>
    setPos((prev) => {
      const next: EditPosition = {
        ...prev,
        placement: { ...prev.placement },
        castling: { ...prev.castling },
      }
      fn(next)
      return next
    })

  const boardOptions = {
    id: 'edit-board',
    position: boardPosition,
    boardOrientation: orientation,
    showNotation: showCoordinates,
    allowDragging: true,
    allowDragOffBoard: true,
    allowDrawingArrows: false,
    animationDurationInMs: 0,
    canDragPiece: () => true,
    darkSquareStyle: { backgroundColor: 'var(--color-board-dark)' },
    lightSquareStyle: { backgroundColor: 'var(--color-board-light)' },
    boardStyle: {
      borderRadius: '8px',
      overflow: 'hidden',
      boxShadow: '0 1px 3px rgba(16,24,40,0.12)',
    },
    onPieceDrop: ({
      piece,
      sourceSquare,
      targetSquare,
    }: {
      piece: { isSparePiece: boolean; pieceType: string }
      sourceSquare: string
      targetSquare: string | null
    }) => {
      const code = piece.pieceType as PieceCode
      // Off the board → delete (existing pieces only).
      if (!targetSquare) {
        if (!piece.isSparePiece && sourceSquare) {
          mutate((p) => {
            delete p.placement[sourceSquare]
          })
        }
        return true
      }
      // From a tray → place (overwrites whatever is there).
      if (piece.isSparePiece) {
        mutate((p) => {
          p.placement[targetSquare] = code
        })
        return true
      }
      // Square → square move.
      if (sourceSquare && sourceSquare !== targetSquare) {
        mutate((p) => {
          p.placement[targetSquare] = p.placement[sourceSquare]
          delete p.placement[sourceSquare]
        })
      }
      return true
    },
    onSquareRightClick: ({ square }: { square: string }) =>
      mutate((p) => {
        delete p.placement[square]
      }),
  }

  const setTurn = (turn: PieceColor) =>
    mutate((p) => {
      p.turn = turn
      p.ep = '-' // ep depends on side to move; reset to avoid an illegal pair
    })

  const toggleCastle = (key: keyof CastlingRights) =>
    mutate((p) => {
      p.castling[key] = !p.castling[key]
    })

  const applyPosition = () => {
    const res = loadFen(fen, { rebaseClock: true })
    if (!res.ok) {
      setError(res.error ?? 'This position cannot be loaded.')
      return
    }
    setEditing(false)
  }

  const loadFromText = () => {
    const text = loadInput.trim()
    if (!text) return
    const res = loadFenText(text)
    if (!res.ok) {
      setLoadInputError(res.error ?? 'Invalid FEN.')
      return
    }
    setPos(parseFen(text))
    setLoadInput('')
    setLoadInputError(null)
    setError(null)
  }

  const updateLoadInput = (value: string) => {
    setLoadInput(value)
    const text = value.trim()
    if (!text) {
      setLoadInputError(null)
      return
    }
    const res = validateFen(text)
    setLoadInputError(res.ok ? null : (res.error ?? 'Invalid FEN.'))
  }

  const copyFen = async () => {
    await navigator.clipboard.writeText(fen)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  const flip = () =>
    setSetting('orientation', orientation === 'white' ? 'black' : 'white')

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      {/* Board + trays share one ChessboardProvider so spare pieces drag onto
          the same board context. */}
      <div className="flex w-full flex-col items-center gap-2 lg:w-auto lg:shrink-0">
        <ChessboardProvider options={boardOptions}>
          <PieceTray pieces={BLACK_TRAY} />
          <div className="w-full max-w-[480px]">
            <Chessboard />
          </div>
          <PieceTray pieces={WHITE_TRAY} />
          <p className="mt-1 text-center text-[11px] text-[var(--color-muted)]">
            Drag a piece off the board (or right-click it) to remove it.
          </p>
        </ChessboardProvider>
      </div>

      {/* Controls */}
      <div className="flex w-full flex-col gap-3 lg:w-[360px] lg:shrink-0">
        <section className="card p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-tight">Edit position</h2>
            <button
              type="button"
              onClick={flip}
              className="rounded-md border border-[var(--color-border)] px-2 py-1 text-xs font-medium transition-colors hover:border-[var(--color-accent)]"
            >
              Flip
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPos(parseFen(START_FEN))}
              className="rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 py-2 text-sm font-medium transition-colors hover:border-[var(--color-accent)]"
            >
              Starting position
            </button>
            <button
              type="button"
              onClick={() => setPos(emptyPosition())}
              className="rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 py-2 text-sm font-medium transition-colors hover:border-[var(--color-accent)]"
            >
              Clear board
            </button>
          </div>
        </section>

        {/* Metadata */}
        <section className="card space-y-3 p-3.5">
          <div>
            <p className="mb-1 text-xs font-medium text-[var(--color-muted)]">
              Side to move
            </p>
            <div
              role="radiogroup"
              aria-label="Side to move"
              className="grid grid-cols-2 gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] p-0.5"
            >
              {(['w', 'b'] as PieceColor[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={pos.turn === c}
                  onClick={() => setTurn(c)}
                  className={`rounded px-3 py-1.5 text-sm font-medium transition-colors ${
                    pos.turn === c
                      ? 'bg-[var(--color-accent)] text-white'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-fg)]'
                  }`}
                >
                  {c === 'w' ? 'White' : 'Black'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1 text-xs font-medium text-[var(--color-muted)]">
              Castling rights
            </p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              {(
                [
                  ['K', 'White O-O'],
                  ['Q', 'White O-O-O'],
                  ['k', 'Black O-O'],
                  ['q', 'Black O-O-O'],
                ] as [keyof CastlingRights, string][]
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center gap-2 text-xs text-[var(--color-fg)]"
                >
                  <input
                    type="checkbox"
                    checked={pos.castling[key]}
                    onChange={() => toggleCastle(key)}
                    className="accent-[var(--color-accent)]"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="ep-square"
              className="mb-1 block text-xs font-medium text-[var(--color-muted)]"
            >
              En passant square
            </label>
            <select
              id="ep-square"
              value={pos.ep}
              onChange={(e) => mutate((p) => (p.ep = e.target.value))}
              className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] px-2 py-1.5 text-sm text-[var(--color-fg)] outline-none focus:border-[var(--color-accent)]"
            >
              <option value="-">None</option>
              {epCandidates(pos).map((sq) => (
                <option key={sq} value={sq}>
                  {sq}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* FEN */}
        <section className="card p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-tight">FEN</h2>
            <button
              type="button"
              onClick={copyFen}
              className="rounded-md border border-[var(--color-border)] px-2 py-1 text-xs font-medium transition-colors hover:border-[var(--color-accent)]"
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="mb-2 break-all rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] px-2 py-1.5 font-mono text-[11px] leading-snug text-[var(--color-fg)]">
            {fen}
          </p>
          <div className="flex gap-1.5">
            <input
              value={loadInput}
              onChange={(e) => updateLoadInput(e.target.value)}
              aria-invalid={Boolean(loadInputError)}
              aria-describedby={loadInputError ? 'editor-fen-error' : undefined}
              placeholder="Paste a FEN to load…"
              spellCheck={false}
              className="min-w-0 flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] px-2 py-1.5 font-mono text-xs text-[var(--color-fg)] outline-none focus:border-[var(--color-accent)]"
            />
            <button
              type="button"
              onClick={loadFromText}
              disabled={!loadInput.trim() || Boolean(loadInputError)}
              className="shrink-0 rounded-md border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold transition-colors hover:border-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Load
            </button>
          </div>
          {loadInputError && (
            <p id="editor-fen-error" className="mt-1.5 text-xs text-[var(--color-bad)]">
              {loadInputError}
            </p>
          )}
        </section>

        {/* Validation */}
        <section className="card p-3.5">
          {warnings.length === 0 ? (
            <p className="flex items-center gap-2 text-xs font-medium text-[var(--color-good)]">
              <span className="inline-block h-2 w-2 rounded-full bg-[var(--color-good)]" />
              Position looks legal.
            </p>
          ) : (
            <ul className="space-y-1">
              {warnings.map((w) => (
                <li
                  key={w}
                  className="flex items-start gap-2 text-xs text-[var(--color-warn)]"
                >
                  <span className="mt-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-warn)]" />
                  {w}
                </li>
              ))}
            </ul>
          )}
        </section>

        {error && (
          <p className="rounded-md border border-[var(--color-bad)]/40 bg-[var(--color-bad)]/5 px-3 py-2 text-xs text-[var(--color-bad)]">
            {error}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 py-2 text-sm font-medium transition-colors hover:border-[var(--color-accent)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={applyPosition}
            className="rounded-md bg-[var(--color-accent)] px-3 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            Apply position
          </button>
        </div>
      </div>
    </div>
  )
}

function PieceTray({ pieces }: { pieces: PieceCode[] }) {
  return (
    <div className="flex w-full max-w-[480px] justify-between rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] px-1.5 py-1">
      {pieces.map((code) => (
        <div key={code} className="h-11 w-11" title={`Drag ${code} onto the board`}>
          <SparePiece pieceType={code} />
        </div>
      ))}
    </div>
  )
}
