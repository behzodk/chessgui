import { useEffect, useMemo } from 'react'
import { Chessboard } from 'react-chessboard'
import type { CSSProperties } from 'react'
import { Chess } from 'chess.js'
import { useGameStore } from '../../store/gameStore'
import { useEngineStore } from '../../store/engineStore'
import { useSettingsStore } from '../../store/settingsStore'
import { kingSquare } from '../../lib/chess'
import { buildEngineArrows } from './SuggestionArrows'
import type { BoardArrow, Square } from '../../types'

/**
 * Interactive board. Renders react-chessboard v5 from the store's FEN, wires
 * drag/click moves, draws move highlights, and overlays engine suggestion arrows
 * (or manual arrows when suggestions are off).
 */
export default function ChessBoard() {
  const fen = useGameStore((s) => s.fen)
  const selectedSquare = useGameStore((s) => s.selectedSquare)
  const legalMoves = useGameStore((s) => s.legalMoves)
  const lastMove = useGameStore((s) => s.lastMove)
  const status = useGameStore((s) => s.status)
  const mode = useGameStore((s) => s.mode)
  const userArrows = useGameStore((s) => s.userArrows)
  const makeMove = useGameStore((s) => s.makeMove)
  const selectSquare = useGameStore((s) => s.selectSquare)
  const setUserArrows = useGameStore((s) => s.setUserArrows)

  const lines = useEngineStore((s) => s.lines)

  const orientation = useSettingsStore((s) => s.orientation)
  const showCoordinates = useSettingsStore((s) => s.showCoordinates)
  const animationMs = useSettingsStore((s) => s.animationMs)
  const showArrows = useSettingsStore((s) => s.showArrows)
  const autoMove = useSettingsStore((s) => s.autoMove)
  const autoMoveColor = useSettingsStore((s) => s.autoMoveColor)
  const showLegalMoveHighlights = useSettingsStore((s) => s.showLegalMoveHighlights)
  const showLastMoveHighlight = useSettingsStore((s) => s.showLastMoveHighlight)
  const showCheckHighlight = useSettingsStore((s) => s.showCheckHighlight)

  const captureTargets = useMemo(() => {
    if (!selectedSquare) return new Set<string>()
    const probe = new Chess(fen)
    return new Set(
      probe
        .moves({ square: selectedSquare, verbose: true })
        .filter((m) => m.captured)
        .map((m) => m.to),
    )
  }, [fen, selectedSquare])

  const squareStyles = useMemo(() => {
    const styles: Record<string, CSSProperties> = {}
    const accent = 'rgba(37, 99, 235, '

    if (showLastMoveHighlight && lastMove) {
      styles[lastMove.from] = { backgroundColor: accent + '0.16)' }
      styles[lastMove.to] = { backgroundColor: accent + '0.24)' }
    }
    if (selectedSquare) {
      styles[selectedSquare] = { backgroundColor: accent + '0.32)' }
    }
    if (showLegalMoveHighlights) {
      for (const target of legalMoves) {
        styles[target] = {
          ...styles[target],
          background: captureTargets.has(target)
            ? `radial-gradient(circle, transparent 54%, ${accent}0.40) 56%)`
            : `radial-gradient(circle, ${accent}0.50) 22%, transparent 24%)`,
        }
      }
    }
    if (showCheckHighlight && status.inCheck) {
      const ks = kingSquare(new Chess(fen))
      if (ks) {
        styles[ks] = {
          ...styles[ks],
          background:
            'radial-gradient(circle, rgba(220,38,38,0.50) 38%, transparent 70%)',
        }
      }
    }
    return styles
  }, [
    lastMove,
    selectedSquare,
    legalMoves,
    captureTargets,
    status.inCheck,
    fen,
    showLegalMoveHighlights,
    showLastMoveHighlight,
    showCheckHighlight,
  ])

  useEffect(() => {
    const board = document.querySelector('[data-boardid="main-board"], #main-board, [id*="main-board"]')
    const buttons = board ? [...board.querySelectorAll<HTMLButtonElement>('button')] : []
    if (buttons.length < 64) return
    const probe = new Chess(fen)
    const files = orientation === 'white'
      ? ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
      : ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a']
    const ranks = orientation === 'white'
      ? ['8', '7', '6', '5', '4', '3', '2', '1']
      : ['1', '2', '3', '4', '5', '6', '7', '8']
    const pieceName = {
      p: 'pawn',
      n: 'knight',
      b: 'bishop',
      r: 'rook',
      q: 'queen',
      k: 'king',
    } as const

    for (let i = 0; i < 64; i++) {
      const square = `${files[i % 8]}${ranks[Math.floor(i / 8)]}` as Square
      const piece = probe.get(square)
      const parts: string[] = [square]
      if (piece) parts.push(piece.color === 'w' ? 'white' : 'black', pieceName[piece.type])
      else parts.push('empty')
      if (selectedSquare === square) parts.push('selected')
      if (legalMoves.includes(square)) parts.push('legal move')
      if (lastMove && (lastMove.from === square || lastMove.to === square)) parts.push('last move')
      buttons[i].setAttribute('aria-label', parts.join(', '))
    }
  }, [fen, orientation, selectedSquare, legalMoves, lastMove])

  // Lock the human from moving a side the engine is auto-playing.
  const humanLocked =
    status.isGameOver ||
    (mode === 'analysis' &&
      autoMove &&
      (autoMoveColor === 'both' || autoMoveColor === status.turn))

  // Engine arrows when suggestions are on; otherwise the user's manual arrows.
  const arrows: BoardArrow[] = showArrows
    ? buildEngineArrows(lines)
    : userArrows

  const accessibleSquares = useMemo(() => {
    const probe = new Chess(fen)
    const files = orientation === 'white'
      ? ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
      : ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a']
    const ranks = orientation === 'white'
      ? ['8', '7', '6', '5', '4', '3', '2', '1']
      : ['1', '2', '3', '4', '5', '6', '7', '8']
    const names = {
      p: 'pawn',
      n: 'knight',
      b: 'bishop',
      r: 'rook',
      q: 'queen',
      k: 'king',
    } as const
    const out: { square: Square; label: string }[] = []
    for (const rank of ranks) {
      for (const file of files) {
        const square = `${file}${rank}` as Square
        const piece = probe.get(square)
        const parts: string[] = [square]
        if (piece) parts.push(piece.color === 'w' ? 'white' : 'black', names[piece.type])
        else parts.push('empty')
        if (selectedSquare === square) parts.push('selected')
        if (legalMoves.includes(square)) parts.push('legal move')
        if (lastMove && (lastMove.from === square || lastMove.to === square)) parts.push('last move')
        out.push({ square, label: parts.join(', ') })
      }
    }
    return out
  }, [fen, orientation, selectedSquare, legalMoves, lastMove])

  return (
    <div className="w-full select-none">
      <Chessboard
        options={{
          id: 'main-board',
          position: fen,
          boardOrientation: orientation,
          squareStyles,
          showNotation: showCoordinates,
          allowDragging: !humanLocked,
          animationDurationInMs: animationMs,
          arrows,
          allowDrawingArrows: !showArrows,
          onArrowsChange: !showArrows
            ? ({ arrows: a }) => setUserArrows(a as BoardArrow[])
            : undefined,
          darkSquareStyle: { backgroundColor: 'var(--color-board-dark)' },
          lightSquareStyle: { backgroundColor: 'var(--color-board-light)' },
          boardStyle: {
            borderRadius: '8px',
            overflow: 'hidden',
            boxShadow: '0 1px 3px rgba(16,24,40,0.12)',
          },
          onSquareClick: ({ square }) => {
            if (humanLocked) return
            selectSquare(square as Square)
          },
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            if (humanLocked || !targetSquare) return false
            return makeMove(sourceSquare as Square, targetSquare as Square)
          },
        }}
      />
      <div className="sr-only" role="grid" aria-label="Chess board squares">
        {accessibleSquares.map(({ square, label }) => (
          <button
            key={square}
            type="button"
            role="gridcell"
            aria-label={label}
            onClick={() => {
              if (!humanLocked) selectSquare(square)
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
