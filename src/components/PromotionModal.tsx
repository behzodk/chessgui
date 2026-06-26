import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { useGameStore } from '../store/gameStore'
import type { PromotionPiece } from '../types'

const PIECES: { code: PromotionPiece; label: string; white: string; black: string }[] = [
  { code: 'q', label: 'Queen', white: '♕', black: '♛' },
  { code: 'r', label: 'Rook', white: '♖', black: '♜' },
  { code: 'b', label: 'Bishop', white: '♗', black: '♝' },
  { code: 'n', label: 'Knight', white: '♘', black: '♞' },
]

/** Overlay shown when a pawn reaches the last rank. */
export default function PromotionModal() {
  const promotion = useGameStore((s) => s.promotion)
  const confirmPromotion = useGameStore((s) => s.confirmPromotion)
  const cancelPromotion = useGameStore((s) => s.cancelPromotion)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!promotion) return
    const prior = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const first = panelRef.current?.querySelector<HTMLButtonElement>('button')
    first?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelPromotion()
      if (e.key !== 'Tab' || !panelRef.current) return
      const buttons = [...panelRef.current.querySelectorAll<HTMLButtonElement>('button')]
      if (buttons.length === 0) return
      const firstButton = buttons[0]
      const lastButton = buttons[buttons.length - 1]
      if (e.shiftKey && document.activeElement === firstButton) {
        e.preventDefault()
        lastButton.focus()
      } else if (!e.shiftKey && document.activeElement === lastButton) {
        e.preventDefault()
        firstButton.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      prior?.focus()
    }
  }, [promotion, cancelPromotion])

  return (
    <AnimatePresence>
      {promotion && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={cancelPromotion}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="promotion-title"
            className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 shadow-2xl"
            initial={{ scale: 0.9, opacity: 0, y: 8 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
          >
            <p id="promotion-title" className="mb-3 text-sm font-medium text-[var(--color-muted)]">
              Promote pawn to
            </p>
            <div className="flex gap-2">
              {PIECES.map((p) => (
                <button
                  key={p.code}
                  type="button"
                  onClick={() => confirmPromotion(p.code)}
                  aria-label={`Promote to ${p.label}`}
                  title={p.label}
                  className="flex h-16 w-16 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-elevated)] text-4xl leading-none text-[var(--color-fg)] transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]"
                >
                  {promotion.color === 'w' ? p.white : p.black}
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
