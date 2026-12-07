import { useState } from 'react'
import { ListChecks, RefreshCw, Sparkles } from 'lucide-react'

import { askNotes } from '../../lib/aiClient'
import { Markdown } from './Markdown'
import { Spinner } from './ui'

const GUIDELINES = [
  'Answer in 4–6 full sentences, not bullet points.',
  'Define the key term first, then explain how it works.',
  'Include one concrete example, formula or number from your notes.',
  'Finish with why it matters or when it is used.',
]

/**
 * Write-and-check practice: the tutor writes a descriptive question from the
 * notes, the learner writes a full answer, and the tutor grades it against the
 * notes with what is missing.
 */
export function PracticePanel({ noteContext }: { noteContext: string }) {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [verdict, setVerdict] = useState('')
  const [busy, setBusy] = useState<'question' | 'grade' | null>(null)
  const [error, setError] = useState('')

  const hasNotes = noteContext.trim().length > 0

  const generate = async () => {
    if (busy) return
    setBusy('question')
    setError('')
    setVerdict('')
    try {
      const text = await askNotes(
        'Write ONE exam-style descriptive question about the most important idea in my notes. It must be answerable in a short paragraph. Reply with the question only — no preamble, no numbering.',
        noteContext,
      )
      setQuestion(text.trim())
    } catch (e: any) {
      setError(e?.message ?? 'Could not generate a question')
    } finally {
      setBusy(null)
    }
  }

  const grade = async () => {
    if (busy || !question || !answer.trim()) return
    setBusy('grade')
    setError('')
    setVerdict('')
    try {
      await askNotes(
        `Question: ${question}\n\nMy answer:\n${answer.trim()}\n\nGrade my answer strictly against the notes. Reply in Markdown with exactly these sections:\n**Verdict:** Correct / Partly correct / Incorrect\n**What you got right:**\n**What is missing or wrong:**\n**A strong answer:** 4–6 sentences using only the notes.`,
        noteContext,
        (partial) => setVerdict(partial),
      )
    } catch (e: any) {
      setError(e?.message ?? 'Could not check your answer')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-line px-3 py-2">
        <h3 className="text-[13px] font-semibold">Write &amp; Check</h3>
        <button
          onClick={generate}
          disabled={!hasNotes || busy !== null}
          className="inline-flex items-center gap-1 rounded-tile bg-surface-2 px-2 py-1 text-[11px] font-medium text-muted hover:bg-surface hover:text-fg disabled:opacity-50"
        >
          {busy === 'question' ? <Spinner className="size-3" /> : question ? <RefreshCw className="size-3" /> : <Sparkles className="size-3" />}
          {question ? 'New question' : 'Generate question'}
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {!hasNotes && (
          <p className="rounded-card bg-surface-2 p-3 text-[12px] text-muted">
            Open a note first — questions come from your notes.
          </p>
        )}

        {question ? (
          <div className="rounded-card bg-accent-soft px-3 py-2 text-[13px]">
            <p className="text-[11px] font-medium tracking-wide text-accent">QUESTION</p>
            <p className="mt-1 leading-relaxed">{question}</p>
          </div>
        ) : (
          hasNotes && (
            <p className="text-[12px] text-muted">
              Generate a question from your notes, write a full answer, and the tutor will check it against what you wrote.
            </p>
          )
        )}

        {question && (
          <>
            <div>
              <textarea
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Write your answer in full sentences…"
                className="h-32 w-full resize-none rounded-card border border-line-strong bg-surface px-3 py-2 text-[13px] leading-relaxed outline-none focus:border-accent"
              />
              <ul className="mt-2 space-y-1 text-[11px] text-faint">
                {GUIDELINES.map((g) => (
                  <li key={g} className="flex gap-1.5">
                    <span className="text-accent">•</span>
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </div>
            <button
              onClick={grade}
              disabled={busy !== null || !answer.trim()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-control bg-accent px-3 py-2 text-[12px] font-medium text-white disabled:opacity-50"
            >
              {busy === 'grade' ? <Spinner className="size-3" /> : <ListChecks className="size-3.5" />}
              {busy === 'grade' ? 'Checking your answer…' : 'Check my answer'}
            </button>
          </>
        )}

        {error && (
          <div className="rounded-card border border-danger/30 bg-danger-soft px-3 py-2 text-[12.5px]">
            <p className="font-medium text-danger">AI failed</p>
            <p className="mt-1 text-muted">{error}</p>
          </div>
        )}

        {verdict && (
          <div className="prose-chat rounded-card bg-surface-2 px-3 py-2 text-[13px]">
            <Markdown>{verdict}</Markdown>
          </div>
        )}
      </div>
    </div>
  )
}
