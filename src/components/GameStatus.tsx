import { AnimatePresence, motion } from 'motion/react'
import { useMemo } from 'react'
import { Chess } from 'chess.js'
import { useGameStore } from '../store/gameStore'
import { useSettingsStore } from '../store/settingsStore'
import { materialBalance } from '../lib/chess'
import type { Color, GameStatus as Status } from '../types'

function describe(status: Status): {
  title: string
  tone: 'neutral' | 'accent' | 'danger' | 'win'
  sub?: string
} {
  const sideName = (c: Color) => (c === 'w' ? 'White' : 'Black')
  switch (status.state) {
    case 'checkmate':
      return { title: 'Checkmate', sub: `${sideName(status.winner!)} wins`, tone: 'win' }
    case 'stalemate':
      return { title: 'Stalemate', sub: 'Draw', tone: 'neutral' }
    case 'insufficient':
      return { title: 'Draw', sub: 'Insufficient material', tone: 'neutral' }
    case 'threefold':
      return { title: 'Draw', sub: 'Threefold repetition', tone: 'neutral' }
    case 'draw':
      return { title: 'Draw', sub: '50-move rule', tone: 'neutral' }
    case 'check':
      return { title: `${sideName(status.turn)} to move`, sub: 'In check', tone: 'danger' }
    default:
      return { title: `${sideName(status.turn)} to move`, tone: 'accent' }
  }
}

/** Live status card: turn indicator + check/checkmate/draw banners. */
export default function GameStatus() {
  const status = useGameStore((s) => s.status)
  const mode = useGameStore((s) => s.mode)
  const fen = useGameStore((s) => s.fen)
  const showMaterial = useSettingsStore((s) => s.showMaterialBalance)
  const info = describe(status)
  const material = useMemo(() => materialBalance(new Chess(fen)), [fen])

  const toneClass = {
    neutral: 'text-[var(--color-muted)]',
    accent: 'text-[var(--color-fg)]',
    danger: 'text-[var(--color-bad)]',
    win: 'text-[var(--color-good)]',
  }[info.tone]

  return (
    <section className="card flex items-center gap-3 p-3.5">
      <span
        className={`inline-block h-3 w-3 rounded-full border ${
          status.turn === 'w'
            ? 'border-[var(--color-border-strong)] bg-white'
            : 'border-black/20 bg-[#1f2733]'
        }`}
        aria-hidden
      />
      <div className="min-w-0">
        <AnimatePresence mode="wait">
          <motion.h2
            key={info.title + (info.sub ?? '')}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 6 }}
            transition={{ duration: 0.15 }}
            className={`text-sm font-semibold tracking-tight ${toneClass}`}
          >
            {info.title}
          </motion.h2>
        </AnimatePresence>
        {info.sub && <p className="text-xs text-[var(--color-muted)]">{info.sub}</p>}
      </div>
      {showMaterial && material !== 0 && (
        <span className="ml-auto rounded-full bg-[var(--color-elevated)] px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide text-[var(--color-muted)]">
          {material > 0 ? `White +${material}` : `Black +${Math.abs(material)}`}
        </span>
      )}
      <span className={`${showMaterial && material !== 0 ? '' : 'ml-auto'} rounded-full bg-[var(--color-elevated)] px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide text-[var(--color-muted)]`}>
        {mode === 'analysis' ? 'Analysis' : 'Local'}
      </span>
    </section>
  )
}
