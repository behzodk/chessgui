import { useEffect, useState } from 'react'
import { useGameStore } from '../../store/gameStore'

/** FEN display + copy + load (validated). */
export default function FENTools() {
  const fen = useGameStore((s) => s.fen)
  const loadFen = useGameStore((s) => s.loadFen)

  const [draft, setDraft] = useState(fen)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!dirty) setDraft(fen)
  }, [fen, dirty])

  const onLoad = () => {
    const res = loadFen(draft)
    if (res.ok) {
      setError(null)
      setDirty(false)
    } else {
      setError(res.error ?? 'Invalid FEN.')
    }
  }

  const onCopy = async () => {
    await navigator.clipboard.writeText(fen)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  return (
    <section className="card p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold tracking-tight">FEN</h2>
        <button
          type="button"
          onClick={onCopy}
          className="rounded-md border border-[var(--color-border)] px-2 py-1 text-xs font-medium transition-colors hover:border-[var(--color-accent)]"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <div className="flex gap-1.5">
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            setDirty(true)
            setError(null)
          }}
          spellCheck={false}
          className="scroll-thin min-w-0 flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] px-2 py-1.5 font-mono text-xs text-[var(--color-fg)] outline-none focus:border-[var(--color-accent)]"
        />
        <button
          type="button"
          onClick={onLoad}
          disabled={!dirty}
          className="shrink-0 rounded-md bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Load
        </button>
      </div>

      {error && <p className="mt-1.5 text-xs text-[var(--color-bad)]">{error}</p>}
    </section>
  )
}
