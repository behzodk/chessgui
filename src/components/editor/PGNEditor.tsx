import { useEffect, useState } from 'react'
import { useGameStore } from '../../store/gameStore'
import { downloadPgn } from '../../lib/pgn'

/** PGN viewer/editor: load (validate), copy, and export the game. */
export default function PGNEditor() {
  const pgn = useGameStore((s) => s.pgn)
  const loadPgn = useGameStore((s) => s.loadPgn)

  const [draft, setDraft] = useState(pgn)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  // Keep the textarea synced to the live game unless the user is editing.
  const [dirty, setDirty] = useState(false)
  useEffect(() => {
    if (!dirty) setDraft(pgn)
  }, [pgn, dirty])

  const onLoad = () => {
    const res = loadPgn(draft)
    if (res.ok) {
      setError(null)
      setDirty(false)
    } else {
      setError(res.error ?? 'Invalid PGN.')
    }
  }

  const onCopy = async () => {
    await navigator.clipboard.writeText(pgn)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  return (
    <section className="card p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold tracking-tight">PGN</h2>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={onCopy}
            className="rounded-md border border-[var(--color-border)] px-2 py-1 text-xs font-medium transition-colors hover:border-[var(--color-accent)]"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={() => downloadPgn(pgn)}
            className="rounded-md border border-[var(--color-border)] px-2 py-1 text-xs font-medium transition-colors hover:border-[var(--color-accent)]"
          >
            Export
          </button>
        </div>
      </div>

      <textarea
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value)
          setDirty(true)
          setError(null)
        }}
        spellCheck={false}
        rows={4}
        placeholder="Paste PGN here…"
        className="scroll-thin w-full resize-y rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] p-2 font-mono text-xs leading-relaxed text-[var(--color-fg)] outline-none focus:border-[var(--color-accent)]"
      />

      {error && (
        <p className="mt-1.5 text-xs text-[var(--color-bad)]">{error}</p>
      )}

      <div className="mt-2 flex justify-end">
        <button
          type="button"
          onClick={onLoad}
          disabled={!dirty}
          className="rounded-md bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Load PGN
        </button>
      </div>
    </section>
  )
}
