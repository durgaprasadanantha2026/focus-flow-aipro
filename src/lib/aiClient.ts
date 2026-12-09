import { localComplete, getLocalEngine, getActiveLocalModel } from './localAi'

export type AiMode = 'server' | 'local'

let cachedAiReady: boolean | null = null

export async function checkAiReady(): Promise<boolean> {
  if (cachedAiReady !== null) return cachedAiReady
  try {
    const r = await fetch('/api/auth/status')
    const d: any = await r.json()
    cachedAiReady = Boolean(d?.ai)
  } catch {
    cachedAiReady = false
  }
  return cachedAiReady
}

export function invalidateAiReady() {
  cachedAiReady = null
}

/** Reads a server-sent-event stream. Malformed events are skipped; application
 *  level `error` events are surfaced by the callers. */
async function* readSse(res: Response): AsyncGenerator<any> {
  if (!res.body) return
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let idx: number
    while ((idx = buf.indexOf('\n\n')) !== -1) {
      const evt = buf.slice(0, idx)
      buf = buf.slice(idx + 2)
      const line = evt.split('\n').find((l) => l.startsWith('data:'))
      if (!line) continue
      try {
        const data = JSON.parse(line.slice(5).trim())
        if (data && typeof data === 'object') yield data
      } catch {
        // A truncated or non-JSON event is not fatal; keep reading.
      }
    }
  }
}

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const j: any = await res.json()
    return j?.message || j?.error || fallback
  } catch {
    return fallback
  }
}

const SYSTEM_BASE =
  'You are FocusFlow AI Tutor, a helpful study assistant and chatbot. Answer clearly and accurately. When notes or attachments (documents, PDFs, images) are given, use them first and cite sections as [From: Section]. If they do not cover the question, answer from general knowledge and say that the answer is not from the notes. Never invent a fact that you say is in the notes.'

/** Keep local prompts inside the small in-browser context windows. */
const MAX_LOCAL_TURNS = 6

function localMessages(
  messages: { role: 'user' | 'assistant'; content: string }[],
  noteContext: string,
): { role: 'system' | 'user' | 'assistant'; content: string }[] {
  const model = getActiveLocalModel()
  const notes = noteContext.trim().slice(0, model.contextChars)
  const system = notes
    ? `${SYSTEM_BASE}\n\nHere are the user's notes and attached files:\n---\n${notes}\n---\nUse them first and cite sections as [From: Section]. If they do not cover something, answer from general knowledge and say so plainly.`
    : SYSTEM_BASE
  const history = messages.slice(-MAX_LOCAL_TURNS).map((m) => ({ role: m.role, content: m.content }))
  return [{ role: 'system' as const, content: system }, ...history]
}

export async function* streamChat(
  messages: { role: 'user' | 'assistant'; content: string }[],
  noteContext: string,
  onProgress?: (text: string) => void,
): AsyncGenerator<string> {
  const server = await checkAiReady()
  if (server) {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages,
        noteContext: noteContext.slice(0, 12000),
      }),
    })
    if (!res.ok) throw new Error(await readError(res, 'AI request failed'))
    for await (const data of readSse(res)) {
      if (data.type === 'delta') yield data.text as string
      else if (data.type === 'error') throw new Error(data.message || 'AI error')
    }
    return
  }
  await getLocalEngine(onProgress)
  try {
    for await (const delta of localComplete(localMessages(messages, noteContext), onProgress)) {
      yield delta
    }
  } catch (err) {
    // Small in-browser models can overflow their context window; retry once with
    // a much shorter prompt instead of failing the request.
    const msg = err instanceof Error ? err.message : String(err)
    if (!/context window|prompt tokens exceed|too long/i.test(msg)) throw err
    const short = messages.slice(-2)
    for await (const delta of localComplete(localMessages(short, noteContext.slice(0, 800)), onProgress)) {
      yield delta
    }
  }
}

/** One question about the notes, answered by the tutor (server or local). */
export async function askNotes(
  prompt: string,
  noteContext: string,
  onDelta?: (text: string) => void,
): Promise<string> {
  let acc = ''
  for await (const delta of streamChat([{ role: 'user', content: prompt }], noteContext)) {
    acc += delta
    onDelta?.(acc)
  }
  return acc
}

export async function simplifyContent(content: string, onDelta?: (text: string) => void): Promise<string> {
  const server = await checkAiReady()
  if (server) {
    const res = await fetch('/api/ai/simplify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    })
    if (!res.ok) throw new Error(await readError(res, 'Simplify failed'))
    let full = ''
    for await (const data of readSse(res)) {
      if (data.type === 'delta') {
        full += data.text as string
        onDelta?.(full)
      } else if (data.type === 'done') {
        full = (data.text as string) || full
        onDelta?.(full)
      } else if (data.type === 'error') {
        throw new Error(data.message || 'AI error')
      }
    }
    return full
  }

  const model = getActiveLocalModel()
  await getLocalEngine()
  const notes = content.slice(0, model.contextChars)

  // Pass 1: extract topics so pass 2 can be checked against them.
  let topics: string[] = []
  const topicPrompt = `List every distinct topic, subtopic, definition, formula, date, number, and key point in the notes below. Output ONLY a JSON array of short strings.\n\nNotes:\n${notes}`
  try {
    let out = ''
    for await (const d of localComplete([{ role: 'user', content: topicPrompt }])) out += d
    const m = out.match(/\[[\s\S]*\]/)
    if (m) {
      const parsed = JSON.parse(m[0])
      if (Array.isArray(parsed)) topics = parsed.map((t) => String(t)).filter(Boolean)
    }
  } catch {
    // Topic extraction is best effort; pass 2 still produces useful notes.
  }
  if (topics.length === 0) topics = ['General content']

  const simplifyPrompt = `You are a study-note simplifier. Rewrite the notes into clear, beginner-friendly study notes covering every topic in this checklist:\n${topics
    .map((t, i) => `${i + 1}. ${t}`)
    .join('\n')}\n\nRules: preserve every fact, formula and number; use plain language; end with "✅ Topics covered: ${topics.length}/${topics.length}".\n\nNotes:\n${notes}`

  let acc = ''
  for await (const d of localComplete([{ role: 'user', content: simplifyPrompt }])) {
    acc += d
    onDelta?.(acc)
  }
  return acc
}

export async function analyzeContent(content: string, onDelta?: (text: string) => void): Promise<string> {
  const server = await checkAiReady()
  if (server) {
    const res = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    })
    if (!res.ok) throw new Error(await readError(res, 'Analyze failed'))
    let full = ''
    for await (const data of readSse(res)) {
      if (data.type === 'delta') {
        full += data.text as string
        onDelta?.(full)
      } else if (data.type === 'error') {
        throw new Error(data.message || 'AI error')
      }
    }
    return full
  }

  const model = getActiveLocalModel()
  await getLocalEngine()
  const prompt = `Analyze these study notes and reply in Markdown with: Coverage Score (0-100%), Complete Topic Map, Clarity & Structure Check, and Knowledge Gaps with follow-up questions.\n\nNotes:\n${content.slice(0, model.contextChars)}`
  let acc = ''
  for await (const d of localComplete([{ role: 'user', content: prompt }])) {
    acc += d
    onDelta?.(acc)
  }
  return acc
}
