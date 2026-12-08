// Practice attempts survive closing the panel, switching tabs and restarting
// the app, so a verdict is never lost.

import type { Grade, Verdict } from './grading'

export interface AttemptRecord {
  id: string
  at: number
  question: string
  answer: string
  verdict: Verdict
  score: number
}

export interface PracticeSession {
  question: string
  answer: string
  grade: Grade | null
  aiFeedback: string
}

const CURRENT_KEY = 'focusflow-practice-current'
const HISTORY_KEY = 'focusflow-practice-history'
const MAX_HISTORY = 20

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be full or unavailable; the screen still works.
  }
}

export function loadSession(): PracticeSession | null {
  const saved = read<PracticeSession>(CURRENT_KEY)
  if (!saved || typeof saved.question !== 'string' || !saved.question) return null
  return {
    question: saved.question,
    answer: typeof saved.answer === 'string' ? saved.answer : '',
    grade: saved.grade && typeof saved.grade.score === 'number' ? saved.grade : null,
    aiFeedback: typeof saved.aiFeedback === 'string' ? saved.aiFeedback : '',
  }
}

export function saveSession(session: PracticeSession) {
  write(CURRENT_KEY, session)
}

export function clearSession() {
  try {
    localStorage.removeItem(CURRENT_KEY)
  } catch {}
}

export function loadHistory(): AttemptRecord[] {
  const list = read<AttemptRecord[]>(HISTORY_KEY)
  if (!Array.isArray(list)) return []
  return list.filter((a) => a && typeof a.score === 'number' && typeof a.question === 'string' && typeof a.answer === 'string')
}

/** Saves an attempt, replacing an identical question+answer instead of duplicating it. */
export function recordAttempt(entry: Omit<AttemptRecord, 'id' | 'at'>): AttemptRecord[] {
  const now = Date.now()
  const rest = loadHistory().filter((a) => !(a.question === entry.question && a.answer === entry.answer))
  const record: AttemptRecord = { ...entry, id: `attempt-${now}`, at: now }
  const next = [record, ...rest].slice(0, MAX_HISTORY)
  write(HISTORY_KEY, next)
  return next
}

export function bestScore(history: AttemptRecord[]): number {
  return history.reduce((best, attempt) => Math.max(best, attempt.score), 0)
}
