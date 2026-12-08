import { ArrowRight } from 'lucide-react'
import { useState } from 'react'

import { BRAND } from '../../shared/config'
import { FocusMark } from './FocusMark'

/** First run: ask for a name, then everything starts from zero. */
export function Welcome({ onSubmit }: { onSubmit: (name: string) => void }) {
  const [name, setName] = useState('')
  const trimmed = name.trim()

  return (
    <div className="flex min-h-dvh flex-col justify-center px-5 py-10">
      <div className="mx-auto w-full max-w-sm">
        <FocusMark size={60} />
        <h1 className="mt-5 text-[24px] font-semibold leading-tight tracking-tight">Welcome to {BRAND}</h1>
        <p className="mt-1.5 text-[14px] text-muted">
          What should I call you? It stays on this device and is only used to greet you.
        </p>

        <form
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault()
            if (trimmed) onSubmit(trimmed)
          }}
        >
          <label htmlFor="focusflow-name" className="text-[12px] font-medium text-muted">
            Your name
          </label>
          <input
            id="focusflow-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Durga"
            maxLength={40}
            autoComplete="given-name"
            enterKeyHint="done"
            className="mt-1.5 w-full rounded-control border border-line-strong bg-surface px-4 py-3 text-[16px] text-fg outline-none transition-colors placeholder:text-faint focus:border-accent"
          />
          <button
            type="submit"
            disabled={!trimmed}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-control bg-accent px-4 py-3 text-[14px] font-semibold text-white transition-opacity active:scale-[0.99] disabled:opacity-40"
          >
            {trimmed ? `Start as ${trimmed}` : 'Start focusing'}
            <ArrowRight className="size-4" />
          </button>
          <p className="mt-3 text-center text-[11px] text-faint">Press Enter to continue.</p>
        </form>

        <ul className="mt-8 space-y-2 rounded-card bg-surface-2 p-4 text-[12.5px] leading-relaxed text-muted">
          <li>Your focus time, sessions and streak start at zero and grow from your first session.</li>
          <li>Every second you focus is saved on this device and added to your streak.</li>
          <li>No account, no sign-in — your notes never leave the phone.</li>
        </ul>
      </div>
    </div>
  )
}
