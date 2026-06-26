import { useEffect, useRef } from 'react'
import { useGameStore } from '../store/gameStore'
import { QUALITY_META } from '../engine/evaluation'
import type { MoveQualityLabel } from '../types'

/** Scrollable SAN move log, paired by full move number, with quality glyphs. */
export default function MoveHistory() {
  const history = useGameStore((s) => s.history)
  const moveQuality = useGameStore((s) => s.moveQuality)
  const scrollRef = useRef<HTMLDivElement>(null)

  const rows: {
    num: number
    white?: { san: string; q: MoveQualityLabel | null; idx: number }
    black?: { san: string; q: MoveQualityLabel | null; idx: number }
  }[] = []
  for (let i = 0; i < history.length; i += 2) {
    rows.push({
      num: i / 2 + 1,
      white: { san: history[i].san, q: moveQuality[i] ?? null, idx: i },
      black: history[i + 1]
        ? { san: history[i + 1].san, q: moveQuality[i + 1] ?? null, idx: i + 1 }
        : undefined,
    })
  }

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [history.length])

  const lastIdx = history.length - 1

  return (
    <section className="card flex min-h-0 flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-[var(--color-border)] px-3.5 py-2.5">
        <h2 className="text-sm font-semibold tracking-tight">Moves</h2>
        <span className="text-xs text-[var(--color-muted)]">
          {history.length} {history.length === 1 ? 'ply' : 'plies'}
        </span>
      </header>

      <div ref={scrollRef} className="scroll-thin min-h-0 flex-1 overflow-y-auto p-2">
        {rows.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-[var(--color-muted)]">
            No moves yet.
          </p>
        ) : (
          <ol className="space-y-0.5">
            {rows.map((row) => (
              <li
                key={row.num}
                className="grid grid-cols-[2rem_1fr_1fr] items-center gap-1 px-1 text-sm"
              >
                <span className="text-xs tabular-nums text-[var(--color-muted)]">
                  {row.num}.
                </span>
                {row.white && (
                  <SanCell {...row.white} highlight={row.white.idx === lastIdx} />
                )}
                {row.black ? (
                  <SanCell {...row.black} highlight={row.black.idx === lastIdx} />
                ) : (
                  <span />
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}

function SanCell({
  san,
  q,
  highlight,
}: {
  san: string
  q: MoveQualityLabel | null
  highlight: boolean
}) {
  const meta = q ? QUALITY_META[q] : null
  return (
    <span
      className={`rounded px-1.5 py-0.5 font-medium tabular-nums ${
        highlight
          ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
          : 'text-[var(--color-fg)]'
      }`}
    >
      {san}
      {meta?.glyph && (
        <span style={{ color: meta.color }} className="ml-0.5 font-bold">
          {meta.glyph}
        </span>
      )}
    </span>
  )
}
