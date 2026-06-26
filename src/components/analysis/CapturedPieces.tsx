import { useMemo } from 'react'
import { Chess } from 'chess.js'
import { useGameStore } from '../../store/gameStore'
import { capturedPieces, materialBalance } from '../../lib/chess'
import type { PieceType } from '../../lib/chess'

const GLYPH: Record<PieceType, string> = {
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
}

/** Captured pieces for each side + numeric material balance. */
export default function CapturedPieces() {
  const fen = useGameStore((s) => s.fen)

  const { byWhite, byBlack, balance } = useMemo(() => {
    const game = new Chess(fen)
    const caps = capturedPieces(game)
    return { ...caps, balance: materialBalance(game) }
  }, [fen])

  return (
    <section className="card p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold tracking-tight">Material</h2>
        <span className="text-xs font-semibold tabular-nums text-[var(--color-muted)]">
          {balance > 0 ? `White +${balance}` : balance < 0 ? `Black +${-balance}` : 'Even'}
        </span>
      </div>
      <div className="space-y-1.5">
        <CapturedRow side="White" pieces={byWhite} dark />
        <CapturedRow side="Black" pieces={byBlack} />
      </div>
    </section>
  )
}

function CapturedRow({
  side,
  pieces,
  dark,
}: {
  side: string
  pieces: PieceType[]
  dark?: boolean
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-10 shrink-0 text-[11px] font-medium text-[var(--color-muted)]">
        {side}
      </span>
      <span
        className="text-lg leading-none"
        style={{ color: dark ? '#1f2733' : '#94a3b8' }}
      >
        {pieces.length === 0
          ? '—'
          : pieces.map((p, i) => <span key={i}>{GLYPH[p]}</span>)}
      </span>
    </div>
  )
}
