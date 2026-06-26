import { useEffect, useState } from 'react'
import Dialog from './Dialog'

export default function TextDialog({
  open,
  title,
  label,
  initialValue = '',
  actionLabel,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean
  title: string
  label: string
  initialValue?: string
  actionLabel: string
  error?: string | null
  onClose: () => void
  onSubmit: (text: string) => void
}) {
  const [value, setValue] = useState(initialValue)

  useEffect(() => {
    if (open) setValue(initialValue)
  }, [open, initialValue])

  return (
    <Dialog
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[var(--color-border)] px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] hover:bg-[var(--color-elevated)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSubmit(value)}
            className="rounded-md bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90"
          >
            {actionLabel}
          </button>
        </>
      }
    >
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-[var(--color-muted)]">
          {label}
        </span>
        <textarea
          value={value}
          onChange={(event) => setValue(event.target.value)}
          rows={8}
          spellCheck={false}
          className="scroll-thin w-full resize-y rounded-md border border-[var(--color-border)] bg-[var(--color-elevated)] p-3 font-mono text-xs leading-relaxed outline-none focus:border-[var(--color-accent)]"
        />
      </label>
      {error && <p className="mt-2 text-xs text-[var(--color-bad)]">{error}</p>}
    </Dialog>
  )
}
