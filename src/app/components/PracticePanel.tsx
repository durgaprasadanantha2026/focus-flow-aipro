import { ChevronDown, History, ListChecks, RefreshCw, RotateCcw, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'

import { askNotes } from '../../lib/aiClient'
import { gradeAnswer, type Grade, type Verdict } from '../../lib/grading'
import { bestScore, clearSession, loadHistory, loadSession, recordAttempt, saveSession, type AttemptRecord } from '../../lib/practiceStore'
import { cx } from '../lib/cx'
import { Markdown } from './Markdown'
import { Spinner } from './ui'

const GUIDELINES = [
  'Answer in 4–6 full sentences, not bullet points.',
  'Define the key term first, then explain how it works.',
  'Include one concrete example, formula or number from your notes.',
  'Finish with why it matters or when it is used.',
]

function verdictTone(verdict: Verdict): string {
  return verdict === 'Correct' ? 'text-success' : verdict === 'Partly correct' ? 'text-warning' : 'text-danger'
}

function feedbackPrompt(question: string, answer: string, grade: Grade): string {
  return `Question: ${question}

My answer:
${answer}

A fixed check already scored this answer ${grade.score}/100 (${grade.verdict}). It found these key terms from my notes missing: ${
    grade.missing.length ? grade.missing.join(', ') : 'none'
  }.

Do NOT give a verdict, a score or a grade — that is already decided. Reply in Markdown with exactly these sections:
**What you got right:** (only things supported by the notes)
**What is missing or wrong:** (cite the notes)
**A strong answer:** 4–6 sentences using only the notes.
If the notes do not cover something, say "not in your notes" instead of guessing.`
}

/**
 * Write-and-check practice. The score and verdict come from a fixed check of
 * the answer against the notes (same answer → same result); the AI only adds
 * advisory feedback. Attempts are saved, so nothing is lost on unmount.
 */
export function PracticePanel({ noteContext }: { noteContext: string }) {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [grade, setGrade] = useState<Grade | null>(null)
  const [aiFeedback, setAiFeedback] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<'question' | 'check' | null>(null)
  const [history, setHistory] = useState<AttemptRecord[]>([])
  const [showHistory, setShowHistory] = useState(false)

  const hasNotes = noteContext.trim().length > 0

  // Restore the last attempt: closing the app or switching tabs keeps it.
  useEffect(() => {
    const saved = loadSession()
    if (saved) {
      setQuestion(saved.question)
      setAnswer(saved.answer)
      setGrade(saved.grade)
      setAiFeedback(saved.aiFeedback)
    }
    setHistory(loadHistory())
  }, [])

  // Persist what is on screen (debounced while typing).
  useEffect(() => {
    const timer = window.setTimeout(() => saveSession({ question, answer, grade, aiFeedback }), 400)
    return () => window.clearTimeout(timer)
  }, [question, answer, grade, aiFeedback])

  const generate = async () => {
    if (busy) return
    setBusy('question')
    setError('')
    try {
      const text = await askNotes(
        'Write ONE exam-style descriptive question about the most important idea in my notes. It must be answerable in a short paragraph. Reply with the question only — no preamble, no numbering.',
        noteContext,
      )
      setQuestion(text.trim())
      setAnswer('')
      setGrade(null)
      setAiFeedback('')
    } catch (e: any) {
      setError(e?.message ?? 'Could not generate a question')
    } finally {
      setBusy(null)
    }
  }

  const runFeedback = async (questionText: string, answerText: string, result: Grade) => {
    setError('')
    setAiFeedback('')
    setBusy('check')
    try {
      await askNotes(feedbackPrompt(questionText, answerText, result), noteContext, (partial) => setAiFeedback(partial))
    } catch (e: any) {
      setError(e?.message ?? 'Could not get AI feedback')
    } finally {
      setBusy(null)
    }
  }

  const check = async () => {
    if (busy || !question || !answer.trim()) return
    const result = gradeAnswer(noteContext, answer)
    setGrade(result)
    setHistory(recordAttempt({ question, answer: answer.trim(), verdict: result.verdict, score: result.score }))
    await runFeedback(question, answer.trim(), result)
  }

  const tryAgain = () => {
    setAnswer('')
    setGrade(null)
    setAiFeedback('')
    setError('')
  }

  const loadAttempt = (attempt: AttemptRecord) => {
    setQuestion(attempt.question)
    setAnswer(attempt.answer)
    setGrade(gradeAnswer(noteContext, attempt.answer))
    setAiFeedback('')
    setError('')
    setShowHistory(false)
  }

  const startOver = () => {
    setQuestion('')
    setAnswer('')
    setGrade(null)
    setAiFeedback('')
    setError('')
    clearSession()
  }

  const best = bestScore(history)

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
        <h3 className="text-[13px] font-semibold">Write &amp; Check</h3>
        <div className="flex items-center gap-1">
          {history.length > 0 && (
            <button
              onClick={() => setShowHistory((v) => !v)}
              aria-expanded={showHistory}
              className={cx(
                'inline-flex items-center gap-1 rounded-tile px-2 py-1 text-[11px] font-medium',
                showHistory ? 'bg-surface-2 text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg',
              )}
              title={`${history.length} saved attempt${history.length === 1 ? '' : 's'} · best ${best}/100`}
            >
              <History className="size-3" />
              {history.length}
            </button>
          )}
          <button
            onClick={generate}
            disabled={!hasNotes || busy !== null}
            className="inline-flex items-center gap-1 rounded-tile bg-surface-2 px-2 py-1 text-[11px] font-medium text-muted hover:bg-surface hover:text-fg disabled:opacity-50"
          >
            {busy === 'question' ? <Spinner className="size-3" /> : question ? <RefreshCw className="size-3" /> : <Sparkles className="size-3" />}
            {question ? 'New question' : 'Generate question'}
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {showHistory && history.length > 0 && (
          <div className="rounded-card bg-surface-2 p-2">
            <div className="flex items-center justify-between px-1 pb-1">
              <p className="text-[11px] font-medium uppercase tracking-wide text-faint">Past attempts</p>
              <p className="text-[10px] text-faint">best {best}/100</p>
            </div>
            <ul className="space-y-0.5">
              {history.map((attempt) => (
                <li key={attempt.id}>
                  <button
                    onClick={() => loadAttempt(attempt)}
                    className="flex w-full items-center gap-2 rounded-tile px-2 py-1.5 text-left hover:bg-surface"
                  >
                    <span className={cx('text-[11px] font-semibold', verdictTone(attempt.verdict))}>{attempt.verdict}</span>
                    <span className="text-[11px] text-faint">{attempt.score}/100</span>
                    <span className="ml-auto text-[10px] text-faint">
                      {new Date(attempt.at).toLocaleDateString()} {new Date(attempt.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {!hasNotes && (
          <p className="rounded-card bg-surface-2 p-3 text-[12px] text-muted">Open a note first — questions come from your notes.</p>
        )}

        {question ? (
          <div className="rounded-card bg-accent-soft px-3 py-2 text-[13px]">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium tracking-wide text-accent">QUESTION</p>
              <button onClick={startOver} className="text-[10px] text-faint hover:text-fg">
                clear
              </button>
            </div>
            <p className="mt-1 leading-relaxed">{question}</p>
          </div>
        ) : (
          hasNotes && (
            <p className="text-[12px] text-muted">
              Generate a question from your notes, write a full answer, and it is checked against your notes with a fixed score plus AI feedback.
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
                {GUIDELINES.map((guideline) => (
                  <li key={guideline} className="flex gap-1.5">
                    <span className="text-accent">•</span>
                    <span>{guideline}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex gap-2">
              <button
                onClick={check}
                disabled={busy !== null || !answer.trim()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-control bg-accent px-3 py-2 text-[12px] font-medium text-white disabled:opacity-50"
              >
                {busy === 'check' ? <Spinner className="size-3" /> : <ListChecks className="size-3.5" />}
                {busy === 'check' ? 'Checking…' : grade ? 'Check again' : 'Check my answer'}
              </button>
              {grade && (
                <button
                  onClick={tryAgain}
                  disabled={busy !== null}
                  className="inline-flex items-center justify-center gap-1.5 rounded-control bg-surface-2 px-3 py-2 text-[12px] font-medium text-muted hover:bg-surface hover:text-fg disabled:opacity-50"
                >
                  <RotateCcw className="size-3.5" />
                  Try again
                </button>
              )}
            </div>
          </>
        )}

        {grade && (
          <div className="rounded-card border border-line bg-surface-2 px-3 py-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wide text-faint">Result</p>
                <p className={cx('text-[16px] font-semibold', verdictTone(grade.verdict))}>{grade.verdict}</p>
              </div>
              <div className="text-right">
                <p className="font-mono text-[22px] font-bold leading-none tabular-nums">
                  {grade.score}
                  <span className="text-[12px] font-medium text-faint">/100</span>
                </p>
                <p className="mt-0.5 text-[10px] text-faint">fixed check</p>
              </div>
            </div>

            <div className="mt-3">
              <div className="flex justify-between text-[11px] text-muted">
                <span>Key terms from your notes</span>
                <span>
                  {grade.found.length}/{grade.found.length + grade.missing.length}
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-surface">
                <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${Math.round(grade.coverage * 100)}%` }} />
              </div>
            </div>

            {grade.missing.length > 0 && (
              <div className="mt-3">
                <p className="text-[11px] text-muted">Not mentioned yet</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {grade.missing.map((term) => (
                    <span key={term} className="rounded-tile bg-danger-soft px-1.5 py-0.5 text-[11px] text-danger">
                      {term}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <ul className="mt-3 space-y-1 text-[11.5px] leading-relaxed text-muted">
              {grade.tips.map((tip) => (
                <li key={tip} className="flex gap-1.5">
                  <span className="text-accent">•</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>

            <p className="mt-3 text-[10px] leading-relaxed text-faint">
              AI-checked deterministic score: the same answer always gets the same score, measured from your notes (key terms, numbers, length, sentence
              structure). This is not an official grade — it is a repeatable check.
            </p>
          </div>
        )}

        {error && (
          <div className="rounded-card border border-danger/30 bg-danger-soft px-3 py-2 text-[12.5px]">
            <p className="font-medium text-danger">AI feedback failed</p>
            <p className="mt-1 text-muted">{error}</p>
            {grade && (
              <button
                onClick={() => runFeedback(question, answer.trim(), grade)}
                disabled={busy !== null}
                className="mt-2 rounded-control bg-accent px-3 py-1.5 text-[11px] font-medium text-white disabled:opacity-50"
              >
                Retry feedback
              </button>
            )}
          </div>
        )}

        {(busy === 'check' || aiFeedback) && (
          <div className="rounded-card bg-surface px-3 py-2 shadow-card">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium uppercase tracking-wide text-faint">AI feedback (advisory)</p>
              {busy === 'check' && <Spinner className="size-3" />}
            </div>
            {aiFeedback ? (
              <div className="prose-chat mt-1 text-[12.5px]">
                <Markdown>{aiFeedback}</Markdown>
              </div>
            ) : (
              <p className="mt-1 text-[12px] text-muted">Reading your answer against the notes…</p>
            )}
          </div>
        )}

        {history.length > 0 && (
          <button onClick={() => setShowHistory((v) => !v)} className="flex w-full items-center justify-center gap-1 text-[11px] text-faint hover:text-fg">
            <ChevronDown className={cx('size-3 transition-transform', showHistory && 'rotate-180')} />
            {showHistory ? 'Hide past attempts' : `Show past attempts (${history.length})`}
          </button>
        )}
      </div>
    </div>
  )
}
