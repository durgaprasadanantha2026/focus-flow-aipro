
import {
  ChevronLeft,
  FileText,
  ListChecks,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'

import { BRAND } from '../../shared/config'
import { getSoundEngine, SOUND_PRESETS, CHANNEL_LABELS, type ChannelId } from '../../audio/soundEngine'
import { deleteNote, listNotes, newNote, saveNote, wordCount, readTime, type Note } from '../../lib/notesDb'
import { useTimer } from '../../lib/useTimer'
import { streamChat, simplifyContent, analyzeContent } from '../../lib/aiClient'
import { Sun, Moon } from 'lucide-react'
import { getTheme, toggleTheme, type Theme } from '../../lib/theme'
import {
  getLocalEngine,
  LOCAL_MODELS,
  switchLocalModel,
  getActiveLocalModelId,
  isModelLoaded,
  isModelDownloaded,
  THINKING_LEVELS,
  getThinkingLevel,
  setThinkingLevel,
  resetLocalEngine,
  type ThinkingLevel,
} from '../../lib/localAi'
import { getProfile, saveProfile, type Profile } from '../../lib/profile'
import { readFileText, isSupportedFile, type FileText as AttachedFile } from '../../lib/readFile'
import { useChatHistory, appendChatMessage } from '../../lib/aiSession'
import { checkAiReady } from '../../lib/aiClient'
import { cx } from '../lib/cx'
import { MODEL_GUIDE, THINKING_GUIDE } from '../lib/modelGuide'
import { FocusMark } from '../components/FocusMark'
import { Welcome } from '../components/Welcome'
import { Markdown } from '../components/Markdown'
import { PracticePanel } from '../components/PracticePanel'
import { Button, Menu as PopoverMenu, Spinner, useToast } from '../components/ui'

// ---------- helpers ----------
function spotifyEmbedUrl(input: string): string | null {
  const m = input.trim().match(/open\.spotify\.com\/(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/)
  if (m) return `https://open.spotify.com/embed/${m[1]}/${m[2]}`
  // allow raw id with type
  const m2 = input.trim().match(/^(track|album|playlist|artist|episode|show):([A-Za-z0-9]+)$/)
  if (m2) return `https://open.spotify.com/embed/${m2[1]}/${m2[2]}`
  return null
}

const SPOTIFY_PRESETS = [
  { name: 'Lofi Beats', url: 'https://open.spotify.com/playlist/37i9dQZF1DWWQRwui0ExPn' },
  { name: 'Chill Lofi', url: 'https://open.spotify.com/playlist/0vvXsWCC9xrXsKd4FyS8kM' },
  { name: 'Study Lofi', url: 'https://open.spotify.com/playlist/37i9dQZF1DX8Uebhn9wzrS' },
]

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

// ---------- Timer Ring ----------
function TimerRing({ remaining, total }: { remaining: number; total: number }) {
  const size = 180
  const stroke = 8
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const progress = total > 0 ? 1 - remaining / total : 0
  const dash = c * progress
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-line" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeDasharray={`${dash} ${c}`}
        strokeLinecap="round"
        className="text-accent transition-all duration-300"
      />
    </svg>
  )
}

// ---------- Sound Mixer ----------
function SoundMixer() {
  const engine = getSoundEngine()
  const [volumes, setVolumes] = useState<Record<ChannelId, number>>({
    rain: 0,
    brown: 0,
    cafe: 0,
    fireplace: 0,
    warmpad: 0,
  })
  const [muted, setMuted] = useState(false)
  const [unlocked, setUnlocked] = useState(false)

  const unlock = () => {
    if (!unlocked) {
      engine.unlock()
      setUnlocked(true)
    }
  }

  const setVol = (id: ChannelId, v: number) => {
    unlock()
    engine.setVolume(id, v)
    setVolumes((prev) => ({ ...prev, [id]: v }))
    engine.autoSuspend()
  }

  const applyPreset = (name: string) => {
    unlock()
    const p = SOUND_PRESETS[name]
    if (!p) return
    for (const id of Object.keys(p) as ChannelId[]) {
      engine.setVolume(id, p[id]!)
      setVolumes((prev) => ({ ...prev, [id]: p[id]! }))
    }
    engine.autoSuspend()
  }

  const toggleMute = () => {
    unlock()
    const next = !muted
    engine.setMuted(next)
    setMuted(next)
  }

  return (
    <div className="space-y-3" onClick={unlock}>
      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-semibold uppercase tracking-wide text-muted">Ambient Mixer</h3>
        <button onClick={toggleMute} className="text-muted hover:text-fg" aria-label="Mute">
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </button>
      </div>
      <div className="flex gap-1.5">
        {Object.keys(SOUND_PRESETS).map((name) => (
          <button
            key={name}
            onClick={() => applyPreset(name)}
            className="rounded-tile bg-surface-2 px-2 py-1 text-[11px] font-medium text-muted hover:bg-surface hover:text-fg"
          >
            {name}
          </button>
        ))}
      </div>
      {(Object.keys(CHANNEL_LABELS) as ChannelId[]).map((id) => (
        <div key={id} className="space-y-1">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-fg">{CHANNEL_LABELS[id]}</span>
            <span className="text-faint">{Math.round(volumes[id] * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volumes[id]}
            onChange={(e) => setVol(id, parseFloat(e.target.value))}
            className="w-full accent-accent"
          />
        </div>
      ))}
      {!unlocked && <p className="text-[11px] text-faint">Click anywhere to enable audio.</p>}
    </div>
  )
}

// ---------- Notes Editor ----------
function NotesPanel({
  note,
  onChange,
  onSimplify,
  onAnalyze,
  simplifying,
  analyzing,
  simplifiedView,
  setSimplifiedView,
  aiResult,
  aiLoading,
  aiError,
  onRetry,
}: {
  note: Note | null
  onChange: (patch: Partial<Note>) => void
  onSimplify: () => void
  onAnalyze: () => void
  simplifying: boolean
  analyzing: boolean
  simplifiedView: boolean
  setSimplifiedView: (v: boolean) => void
  aiResult: string
  aiLoading: boolean
  aiError: string
  onRetry: () => void
}) {
  if (!note) {
    return (
      <div className="flex h-full items-center justify-center text-muted">
        <div className="text-center">
          <FileText className="mx-auto size-8 opacity-40" />
          <p className="mt-2 text-[13px]">Select or create a note</p>
        </div>
      </div>
    )
  }
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-line px-4 py-2">
        <input
          value={note.title}
          onChange={(e) => onChange({ title: e.target.value })}
          className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold outline-none"
          placeholder="Note title"
        />
        <div className="flex items-center gap-1">
          <button
            onClick={() => setSimplifiedView(false)}
            className={cx('rounded-tile px-2 py-1 text-[11px] font-medium', !simplifiedView ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2')}
          >
            Write
          </button>
          <button
            onClick={() => setSimplifiedView(true)}
            className={cx('rounded-tile px-2 py-1 text-[11px] font-medium', simplifiedView ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2')}
          >
            Simplified
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2">
        <button
          onClick={onSimplify}
          disabled={simplifying || !note.content.trim()}
          className="inline-flex items-center gap-1.5 rounded-control bg-accent-soft px-3 py-1.5 text-[12px] font-medium text-accent hover:bg-accent/20 disabled:opacity-50"
        >
          <Sparkles className="size-3.5" />
          {simplifying ? 'Simplifying…' : 'Simplify All Topics'}
        </button>
        <button
          onClick={onAnalyze}
          disabled={analyzing || !note.content.trim()}
          className="inline-flex items-center gap-1.5 rounded-control bg-surface-2 px-3 py-1.5 text-[12px] font-medium text-muted hover:bg-surface hover:text-fg disabled:opacity-50"
        >
          <ListChecks className="size-3.5" />
          {analyzing ? 'Analyzing…' : 'Analyze Coverage & Gaps'}
        </button>
        <span className="ml-auto text-[11px] text-faint">
          {wordCount(note.content)} words · {readTime(note.content)}
        </span>
      </div>
      <div className="flex-1 overflow-hidden">
        {simplifiedView ? (
          <div className="h-full overflow-y-auto px-4 py-3">
            {note.simplified ? (
              <div className="prose-chat">
                <Markdown>{note.simplified}</Markdown>
              </div>
            ) : (
              <p className="text-[13px] text-muted">No simplified version yet. Click "Simplify All Topics".</p>
            )}
          </div>
        ) : (
          <textarea
            value={note.content}
            onChange={(e) => onChange({ content: e.target.value })}
            className="h-full w-full resize-none bg-transparent px-4 py-3 font-mono text-[13.5px] leading-relaxed outline-none"
            placeholder="Write your raw notes here (Markdown supported)…"
            spellCheck={false}
          />
        )}
      </div>
      {(aiLoading || aiResult || aiError) && (
        <div className="max-h-60 overflow-y-auto border-t border-line bg-surface-2 px-4 py-3">
          {aiLoading && !aiResult && !aiError && (
            <div className="flex items-center gap-2 text-[12px] text-muted">
              <Spinner className="size-3" /> Thinking…
            </div>
          )}
          {aiError && (
            <div className="rounded-card border border-danger/30 bg-danger-soft px-3 py-2 text-[12.5px]">
              <p className="font-medium text-danger">AI failed</p>
              <p className="mt-1 text-muted">{aiError}</p>
              <button
                onClick={onRetry}
                disabled={aiLoading}
                className="mt-2 rounded-control bg-accent px-3 py-1.5 text-[11px] font-medium text-white disabled:opacity-50"
              >
                Retry
              </button>
            </div>
          )}
          {aiResult && !aiError && (
            <div className="prose-chat text-[13px]">
              <Markdown>{aiResult}</Markdown>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ---------- Local model picker ----------
function LocalModelBar({ disabled }: { disabled: boolean }) {
  const [modelId, setModelId] = useState(getActiveLocalModelId)
  const [loaded, setLoaded] = useState(() => isModelLoaded(getActiveLocalModelId()))
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [level, setLevel] = useState<ThinkingLevel>(getThinkingLevel)
  const [downloaded, setDownloaded] = useState<Record<string, boolean>>({})
  const toast = useToast()
  const model = LOCAL_MODELS.find((m) => m.id === modelId) ?? LOCAL_MODELS[0]

  const refreshDownloaded = useCallback(async () => {
    const entries = await Promise.all(
      LOCAL_MODELS.map(async (m) => [m.id, await isModelDownloaded(m.id)] as const),
    )
    setDownloaded(Object.fromEntries(entries))
  }, [])

  useEffect(() => {
    refreshDownloaded()
  }, [refreshDownloaded])

  const choose = (id: string) => {
    const next = switchLocalModel(id)
    setModelId(next)
    setLoaded(isModelLoaded(next))
    setProgress('')
  }

  const chooseLevel = (next: ThinkingLevel) => {
    setLevel(setThinkingLevel(next))
  }

  const downloadAll = async () => {
    setBusy(true)
    const previous = modelId
    try {
      for (let i = 0; i < LOCAL_MODELS.length; i++) {
        const m = LOCAL_MODELS[i]
        const next = switchLocalModel(m.id)
        setModelId(next)
        setLoaded(isModelLoaded(next))
        setProgress(`(${i + 1}/${LOCAL_MODELS.length}) ${m.label} · ${m.size}`)
        await getLocalEngine((t) => setProgress(`(${i + 1}/${LOCAL_MODELS.length}) ${m.label} · ${t}`))
        // Free the GPU memory now that the weights are cached on disk.
        resetLocalEngine(next)
        refreshDownloaded()
      }
      toast('All models are downloaded', 'neutral')
    } catch (e: any) {
      toast(e?.message ?? 'Could not download every model', 'danger')
    } finally {
      const back = switchLocalModel(previous)
      setModelId(back)
      setLoaded(isModelLoaded(back))
      setBusy(false)
      setProgress('')
    }
  }

  const download = async () => {
    setBusy(true)
    setProgress('Starting download…')
    try {
      await getLocalEngine((t) => setProgress(t))
      setLoaded(true)
      refreshDownloaded()
      toast(`${model.short} is ready`, 'neutral')
    } catch (e: any) {
      toast(e?.message ?? 'Could not load the model', 'danger')
    } finally {
      setBusy(false)
      setProgress('')
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-1.5">
      <select
        value={modelId}
        onChange={(e) => choose(e.target.value)}
        disabled={busy || disabled}
        aria-label="AI model"
        className="max-w-[190px] rounded-tile border border-line-strong bg-surface px-1.5 py-1 text-[11px] outline-none focus:border-accent disabled:opacity-50"
      >
        {LOCAL_MODELS.map((m) => (
          <option key={m.id} value={m.id}>
            {m.label} · {m.size}
            {downloaded[m.id] ? ' · downloaded' : ''}
          </option>
        ))}
      </select>
      <div className="flex items-center gap-0.5 rounded-tile bg-surface-2 p-0.5" role="group" aria-label="Thinking level">
        {THINKING_LEVELS.map((l) => (
          <button
            key={l}
            onClick={() => chooseLevel(l)}
            aria-pressed={level === l}
            title={`Thinking level: ${l}`}
            className={cx(
              'rounded-tile px-1.5 py-0.5 text-[11px] font-medium capitalize',
              level === l ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg',
            )}
          >
            {l === 'med' ? 'Med' : l.charAt(0).toUpperCase() + l.slice(1)}
          </button>
        ))}
      </div>
      {loaded ? (
        <span className="rounded-tile bg-surface-2 px-2 py-1 text-[11px] text-muted">Loaded</span>
      ) : (
        <button
          onClick={download}
          disabled={busy || disabled}
          className="rounded-tile bg-accent-soft px-2 py-1 text-[11px] font-medium text-fg disabled:opacity-50"
          title="The weights download once and stay in your browser"
        >
          {busy ? 'Downloading…' : `Download ${model.size}`}
        </button>
      )}
      {!loaded && !busy && <span className="text-[11px] text-faint">Free, no API key</span>}
      <button
        onClick={downloadAll}
        disabled={busy || disabled}
        className="rounded-tile bg-surface-2 px-2 py-1 text-[11px] font-medium text-muted hover:text-fg disabled:opacity-50"
        title="Download every model once; they stay cached in this browser"
      >
        Download all
      </button>
      <span className="w-full text-[11px] text-muted">Thinking: {level === 'med' ? 'medium' : level}</span>
      <details className="w-full text-[11px] text-muted">
        <summary className="cursor-pointer select-none text-faint hover:text-fg">About the models and thinking levels</summary>
        <ul className="mt-1.5 space-y-1.5">
          {MODEL_GUIDE.map((g) => (
            <li key={g.id}>
              <span className="font-medium text-fg">{g.name}</span>
              <span className="text-muted"> · {g.size} · {g.speed}</span>
              <span className="block text-faint">{g.bestFor} {g.needs}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 font-medium text-fg">Thinking levels</p>
        <ul className="mt-1 space-y-0.5 text-faint">
          {THINKING_GUIDE.map((t) => (
            <li key={t.level}>
              <span className="text-muted">{t.level}:</span> {t.text}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-faint">
          All five models are free, need no API key, and run in your browser. After one download they also work offline.
        </p>
      </details>
      {progress && <span className="w-full truncate text-[11px] text-muted">{progress}</span>}
    </div>
  )
}

// ---------- AI Chat Panel ----------
function ChatPanel({
  noteContext,
  scope,
  setScope,
}: {
  noteContext: string
  scope: 'current' | 'all'
  setScope: (s: 'current' | 'all') => void
}) {
  const [aiReady, setAiReady] = useState<boolean | null>(null)
  useEffect(() => {
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((d: any) => {
        if (d?.ai) setAiReady(true)
        else if (typeof navigator !== 'undefined' && 'gpu' in navigator) setAiReady(true)
        else setAiReady(false)
      })
      .catch(() => {
        if (typeof navigator !== 'undefined' && 'gpu' in navigator) setAiReady(true)
        else setAiReady(false)
      })
  }, [])
  const messages = useChatHistory()
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [streaming, setStreaming] = useState('')
  const [aiError, setAiError] = useState('')
  const [attached, setAttached] = useState<AttachedFile[]>([])
  const [reading, setReading] = useState('')
  const [openText, setOpenText] = useState<string | null>(null)
  const attachRef = useRef<HTMLInputElement>(null)

  const pickFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    for (const file of files) {
      if (!isSupportedFile(file)) {
        toast(`${file.name} is not a file I can read. Use an image, a PDF or a text document.`, 'danger')
        continue
      }
      setReading(`Reading ${file.name}…`)
      try {
        const result = await readFileText(file, setReading)
        setAttached((list) => [...list.filter((x) => x.name !== result.name), result].slice(0, 3))
      } catch (err: any) {
        toast(err?.message ?? `Could not read ${file.name}`, 'danger')
      } finally {
        setReading('')
      }
    }
  }

  const lastTextRef = useRef('')
  const toast = useToast()
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streaming])

  const send = async (text: string, files: AttachedFile[] = attached) => {
    const body = text.trim() || (files.length ? 'Please read the attached file and summarize it.' : '')
    if (!body || loading) return
    const attachBlock = files.map((f) => `--- Attached file: ${f.name} (${f.kind}) ---\n${f.text}`).join('\n\n')
    const modelText = attachBlock ? `${body}\n\n${attachBlock}` : body
    const shown = attachBlock ? `${body}\n\n*Attached: ${files.map((f) => f.name).join(', ')}*` : body
    const userMsg = { role: 'user' as const, content: shown }
    appendChatMessage(userMsg)
    setInput('')
    setAttached([])
    setLoading(true)
    setStreaming('')
    setAiError('')
    lastTextRef.current = body
    try {
      const history = [...messages, { role: 'user' as const, content: modelText }].map((m) => ({ role: m.role, content: m.content }))
      const server = await checkAiReady()
      if (!server) {
        setStreaming('Loading local AI model (first time may take a minute)…')
        await getLocalEngine((t) => setStreaming('Loading model: ' + t))
        setStreaming('')
      }
      let acc = ''
      for await (const delta of streamChat(history, noteContext)) {
        acc += delta
        setStreaming(acc)
      }
      if (acc) {
        appendChatMessage({ role: 'assistant', content: acc })
      }
      setStreaming('')
    } catch (e: any) {
      const msg = e?.message ?? 'AI request failed'
      setAiError(msg)
      toast(msg, 'danger')
      setStreaming('')
    } finally {
      setLoading(false)
      setStreaming('')
    }
  }

  const quickActions = [
    { label: 'Summarize simply', prompt: 'Summarize my notes simply.' },
    { label: 'List every topic covered', prompt: 'List every topic covered in my notes.' },
    { label: 'Quiz me (5 Qs)', prompt: 'Quiz me with 5 questions based on my notes.' },
    { label: 'Find gaps in my notes', prompt: 'Find gaps and missing explanations in my notes.' },
  ]

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
        <h3 className="text-[13px] font-semibold">AI Tutor</h3>
        <div className="flex items-center gap-1 rounded-tile bg-surface-2 p-0.5">
          <button
            onClick={() => setScope('current')}
            className={cx('rounded-tile px-2 py-0.5 text-[11px] font-medium', scope === 'current' ? 'bg-surface text-fg shadow-card' : 'text-muted')}
          >
            Current Note
          </button>
          <button
            onClick={() => setScope('all')}
            className={cx('rounded-tile px-2 py-0.5 text-[11px] font-medium', scope === 'all' ? 'bg-surface text-fg shadow-card' : 'text-muted')}
          >
            All Notes
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 border-b border-line px-3 py-2">
        {quickActions.map((a) => (
          <button
            key={a.label}
            onClick={() => send(a.prompt)}
            disabled={loading}
            className="rounded-tile bg-surface-2 px-2 py-1 text-[11px] font-medium text-muted hover:bg-surface hover:text-fg disabled:opacity-50"
          >
            {a.label}
          </button>
        ))}
      </div>
      <LocalModelBar disabled={loading || aiReady === false} />
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {aiReady === false && (
          <div className="rounded-card bg-surface-2 p-3 text-[12px]">
            <p className="font-semibold text-fg">AI not available</p>
            <p className="mt-1 text-muted">This browser lacks WebGPU and no API key is configured. Use a WebGPU-capable browser (Chrome/Edge) or set FREEBUFF_API_KEY.</p>
          </div>
        )}
        {messages.length === 0 && !streaming && aiReady !== false && (
          <p className="text-[12px] text-muted">
            Ask anything about your notes or general topics. Attach an image, a PDF or a document, and I will read it.
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={cx('rounded-card px-3 py-2 text-[13px]', m.role === 'user' ? 'ml-6 bg-accent-soft' : 'mr-2 bg-surface shadow-card')}>
            <div className="prose-chat">
              <Markdown>{m.content}</Markdown>
            </div>
          </div>
        ))}
        {streaming && (
          <div className="mr-2 rounded-card bg-surface px-3 py-2 shadow-card">
            <div className="prose-chat">
              <Markdown>{streaming}</Markdown>
            </div>
          </div>
        )}
                {loading && !streaming && (
          <div className="flex items-center gap-2 text-[12px] text-muted">
            <Spinner className="size-3" /> Thinking…
          </div>
        )}
        {aiError && (
          <div className="mr-2 rounded-card border border-danger/30 bg-danger-soft px-3 py-2 text-[12.5px]">
            <p className="font-medium text-danger">AI failed to respond</p>
            <p className="mt-1 text-muted">{aiError}</p>
            <button
              onClick={() => send(lastTextRef.current)}
              disabled={loading || !lastTextRef.current}
              className="mt-2 rounded-control bg-accent px-3 py-1.5 text-[11px] font-medium text-white disabled:opacity-50"
            >
              Retry
            </button>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
      <div className="border-t border-line p-2">
        {attached.length > 0 && (
          <div className="mb-2 space-y-1">
            {attached.map((f) => (
              <div key={f.name} className="flex items-start gap-2 rounded-tile bg-surface-2 px-2 py-1 text-[11px]">
                <span className="min-w-0 flex-1">
                  <button
                    onClick={() => setOpenText((v) => (v === f.name ? null : f.name))}
                    className="font-medium text-fg underline decoration-dotted"
                    title="Show the text I read from this file"
                  >
                    {f.name}
                  </button>
                  <span className="text-muted"> · {f.kind} · {f.text.length.toLocaleString()} characters read</span>
                  {f.warning && <span className="mt-0.5 block text-faint">{f.warning}</span>}
                  {openText === f.name && (
                    <pre className="mt-1 max-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-tile bg-surface p-2 text-[11px] text-fg">
                      {f.text}
                    </pre>
                  )}
                </span>
                <button
                  onClick={() => setAttached((list) => list.filter((x) => x !== f))}
                  aria-label={`Remove ${f.name}`}
                  className="text-muted hover:text-fg"
                >
                  <X className="size-3" />
                </button>
              </div>
            ))}
          </div>
        )}
        {reading && <p className="mb-1 text-[11px] text-muted">{reading}</p>}
        <div className="flex items-center gap-2">
          <button
            onClick={() => attachRef.current?.click()}
            disabled={loading || aiReady === false || attached.length >= 3}
            aria-label="Attach a file"
            title="Attach an image, PDF or document"
            className="grid size-8 shrink-0 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-50"
          >
            <Paperclip className="size-4" />
          </button>
          <input
            ref={attachRef}
            type="file"
            multiple
            accept="image/*,application/pdf,.pdf,.txt,.md,.markdown,.csv,.tsv,.json,.log,.html,.htm,.rtf,.py,.js,.jsx,.ts,.tsx,.sh,.bash,.yml,.yaml,.xml,.ini,.properties,.css,.sql,.tex,.srt,.vtt"
            className="hidden"
            onChange={pickFiles}
          />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send(input)
              }
            }}
            placeholder="Ask anything, or attach a file…"
            className="flex-1 rounded-control border border-line-strong bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
          />
          <button
            onClick={() => send(input)}
            disabled={loading || (!input.trim() && attached.length === 0) || aiReady === false}
            className="rounded-control bg-accent px-3 py-2 text-[12px] font-medium text-white disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------- Main FocusFlow Page ----------
export function FocusFlow() {
  const timer = useTimer()
  const toast = useToast()
  const [profile, setProfile] = useState<Profile | null>(() => getProfile())
  const [justJoined, setJustJoined] = useState(false)
  const [leftOpen, setLeftOpen] = useState(true)
  const [rightOpen, setRightOpen] = useState(true)
  // On phones only one column is on screen at a time; these are the tabs.
  const [mobilePane, setMobilePane] = useState<'focus' | 'notes' | 'tutor'>('notes')
  const [rightTab, setRightTab] = useState<'tutor' | 'practice'>('tutor')
  const [notes, setNotes] = useState<Note[]>([])
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null)
  const [activeNote, setActiveNote] = useState<Note | null>(null)
  const [search, setSearch] = useState('')
  const [folder, setFolder] = useState<string>('All')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [simplifiedView, setSimplifiedView] = useState(false)
  const [simplifying, setSimplifying] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [aiResult, setAiResult] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const aiRetryRef = useRef<(() => void) | null>(null)
  const [scope, setScope] = useState<'current' | 'all'>('current')
  const [editingGoal, setEditingGoal] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [theme, setTheme] = useState<Theme>(() => getTheme())
  const [goalInput, setGoalInput] = useState('')
  const [spotifyInput, setSpotifyInput] = useState('')
  const [spotifyEmbed, setSpotifyEmbed] = useState<string>('')
  const [spotifyLoop, setSpotifyLoop] = useState(false)
  const [spotifyExpanded, setSpotifyExpanded] = useState(false)
  const saveTimer = useRef<number | null>(null)

  const refreshNotes = useCallback(async () => {
    const list = await listNotes()
    setNotes(list)
  }, [])

  useEffect(() => {
    refreshNotes()
  }, [refreshNotes])

  useEffect(() => {
    if (activeNoteId) {
      listNotes().then((list) => {
        const n = list.find((x) => x.id === activeNoteId)
        if (n) setActiveNote(n)
      })
    } else {
      setActiveNote(null)
    }
  }, [activeNoteId, notes])

  const persistNote = useCallback(
    (patch: Partial<Note>) => {
      if (!activeNote) return
      const updated = { ...activeNote, ...patch, updatedAt: Date.now() }
      setActiveNote(updated)
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => {
        saveNote(updated).then(refreshNotes)
      }, 800)
    },
    [activeNote, refreshNotes],
  )

  const createNote = async () => {
    const n = newNote()
    await saveNote(n)
    await refreshNotes()
    setActiveNoteId(n.id)
  }

  const uploadDocument = async (file: File) => {
    if (!isSupportedFile(file)) {
      toast(`${file.name} is not a file I can read. Use an image, a PDF or a text document.`, 'danger')
      return
    }
    toast(`Reading ${file.name}…`, 'neutral')
    try {
      const result = await readFileText(file)
      const folder = result.kind === 'image' ? 'Scans' : 'Documents'
      const n = newNote({ title: result.name.replace(/\.[^.]+$/, ''), content: result.text, folder })
      await saveNote(n)
      await refreshNotes()
      setActiveNoteId(n.id)
      toast(result.warning ? `Imported ${file.name}. ${result.warning}` : `Imported ${file.name}`, 'neutral')
    } catch (e: any) {
      toast(e?.message ?? 'Could not read file', 'danger')
    }
  }

  const removeNote = async (id: string) => {
    await deleteNote(id)
    if (activeNoteId === id) setActiveNoteId(null)
    await refreshNotes()
  }

  const runSimplify = async () => {
    if (!activeNote || !activeNote.content.trim()) return
    setSimplifying(true)
    setAiResult('')
    setAiError('')
    setAiLoading(true)
    aiRetryRef.current = runSimplify
    try {
      const server = await checkAiReady()
      if (!server) {
        setAiResult('Loading local AI model (first time may take a minute)…')
        await getLocalEngine((t) => setAiResult('Loading model: ' + t))
        setAiResult('')
      }
      const full = await simplifyContent(activeNote.content, (t) => setAiResult(t))
      setAiResult(full)
      // save simplified
      if (full) {
        persistNote({ simplified: full })
        setSimplifiedView(true)
      }
    } catch (e: any) {
      const msg = e?.message ?? 'Simplify failed'
      setAiError(msg)
      toast(msg, 'danger')
    } finally {
      setSimplifying(false)
      setAiLoading(false)
    }
  }

  const runAnalyze = async () => {
    if (!activeNote || !activeNote.content.trim()) return
    setAnalyzing(true)
    setAiResult('')
    setAiError('')
    setAiLoading(true)
    aiRetryRef.current = runAnalyze
    try {
      const server = await checkAiReady()
      if (!server) {
        setAiResult('Loading local AI model (first time may take a minute)…')
        await getLocalEngine((t) => setAiResult('Loading model: ' + t))
        setAiResult('')
      }
      const full = await analyzeContent(activeNote.content, (t) => setAiResult(t))
      setAiResult(full)
    } catch (e: any) {
      const msg = e?.message ?? 'Analyze failed'
      setAiError(msg)
      toast(msg, 'danger')
    } finally {
      setAnalyzing(false)
      setAiLoading(false)
    }
  }

  const joinAs = (rawName: string) => {
    const next = saveProfile(rawName)
    // A first-time user starts from a clean slate, then everything is tracked.
    timer.resetProgress()
    setProfile(next)
    setJustJoined(true)
    setMobilePane('focus')
    toast(`Have a great study start, ${next.name}!`, 'neutral')
  }

  const folders = ['All', ...Array.from(new Set(notes.map((n) => n.folder)))]
  const filteredNotes = notes.filter((n) => {
    if (folder !== 'All' && n.folder !== folder) return false
    if (search && !n.title.toLowerCase().includes(search.toLowerCase()) && !n.content.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const noteContextForChat =
    scope === 'current' && activeNote
      ? `# ${activeNote.title}\n\n${activeNote.content}${activeNote.simplified ? '\n\n## Simplified\n' + activeNote.simplified : ''}`
      : notes.map((n) => `# ${n.title}\n\n${n.content}`).join('\n\n---\n\n')

  if (!profile) return <Welcome onSubmit={joinAs} />

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      {/* Header */}
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-surface px-2 md:gap-3 md:px-2">
        <button onClick={() => setLeftOpen((v) => !v)} className="hidden text-muted hover:text-fg md:block">
          <Menu className="size-4" />
        </button>
        <div className="flex min-w-0 items-center gap-2">
          <FocusMark size={22} />
          <span className="truncate text-[15px] font-semibold tracking-tight">{BRAND}</span>
        </div>
        <button onClick={() => setTheme(toggleTheme())} aria-label="Toggle theme" className="grid size-8 shrink-0 place-items-center rounded-tile text-muted hover:bg-surface-2 hover:text-fg">
          {theme === 'light' ? <Moon className="size-4" /> : <Sun className="size-4" />}
        </button>
        <button
          className="rounded-tile px-2 py-1 text-[12px] font-medium text-fg hover:bg-surface-2 hover:text-fg"
          onClick={() => alert("On Android, open Chrome or Edge over HTTPS, tap the menu (\u22EE), then tap 'Install app' (older phones show 'Add to home screen'). This creates a WebAPK.")}
        >
          Install App
        </button>
        <div className="hidden flex-1 md:mx-4 md:block">
          <div className="flex items-center gap-3">
            <div className="text-[12px] text-muted">
              Today: {Math.floor(timer.focusToday / 3600)}h {Math.floor((timer.focusToday % 3600) / 60)}m /
              {editingGoal ? (
                <input
                  autoFocus
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  onBlur={() => {
                    const mins = parseInt(goalInput, 10)
                    if (!isNaN(mins) && mins > 0) timer.setFocusGoal(mins * 60)
                    setEditingGoal(false)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                    if (e.key === 'Escape') setEditingGoal(false)
                  }}
                  placeholder="goal mins"
                  className="ml-1 w-14 rounded-tile bg-surface-2 px-1 text-[12px] outline-none"
                />
              ) : (
                <button
                  onClick={() => {
                    setGoalInput(String(Math.round(timer.focusGoal / 60)))
                    setEditingGoal(true)
                  }}
                  className="ml-1 rounded-tile px-1 hover:bg-surface-2"
                  title="Click to edit goal (minutes)"
                >
                  {Math.floor(timer.focusGoal / 3600)}h {Math.floor((timer.focusGoal % 3600) / 60)}m goal
                </button>
              )}
            </div>
            <div className="h-1.5 flex-1 max-w-xs rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{ width: `${Math.min(100, (timer.focusToday / timer.focusGoal) * 100)}%` }}
              />
            </div>
            <span className="text-[12px] text-warning">🔥 {timer.streak}-day streak</span>
          </div>
        </div>
        <button
          onClick={() => {
            setGoalInput(String(Math.round(timer.focusGoal / 60)))
            setSettingsOpen(true)
          }}
          className="ml-auto rounded-tile px-2.5 py-1 text-[14px] font-bold text-blue-500 hover:bg-blue-500/10 hover:text-blue-600"
          title="Focus settings"
        >
          ⚙
        </button>
        <button onClick={() => setRightOpen((v) => !v)} className="hidden text-muted hover:text-fg md:block">
          <MessageSquare className="size-4" />
        </button>
      </header>

      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-[320px] max-w-[calc(100vw-2rem)] rounded-card bg-surface p-5 shadow-card">
            <h3 className="text-[15px] font-semibold">Focus settings</h3>
            <div className="mt-4 space-y-3">
              <label className="block text-[12px] text-muted">Daily goal (minutes)</label>
              <input
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                className="w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => {
                  timer.resetProgress()
                  setGoalInput(String(Math.round(timer.focusGoal / 60)))
                }}
                className="rounded-control px-3 py-1.5 text-[12px] text-danger hover:bg-danger/10"
              >
                Reset progress
              </button>
              <button
                onClick={() => setSettingsOpen(false)}
                className="rounded-control px-3 py-1.5 text-[12px] text-muted hover:bg-surface-2"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const mins = parseInt(goalInput, 10)
                  if (!isNaN(mins) && mins > 0) timer.setFocusGoal(mins * 60)
                  setSettingsOpen(false)
                }}
                className="rounded-control bg-accent px-3 py-1.5 text-[12px] font-medium text-white"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left column */}
        <aside
          className={cx(
            'min-h-0 flex-col overflow-hidden border-line bg-surface md:w-[300px] md:shrink-0 md:border-r',
            mobilePane === 'focus' ? 'flex flex-1' : 'hidden',
            leftOpen ? 'md:flex' : 'md:hidden',
          )}
        >
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {justJoined && (
                  <div className="flex items-start gap-2 rounded-card border border-accent/40 bg-accent-soft px-3 py-2.5">
                    <Sparkles className="mt-0.5 size-4 shrink-0 text-accent" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold">Have a great study start, {profile.name}!</p>
                      <p className="mt-0.5 text-[11.5px] text-muted">You're at zero. Press Start and your first session counts toward today.</p>
                    </div>
                    <button
                      onClick={() => setJustJoined(false)}
                      aria-label="Dismiss greeting"
                      className="rounded-tile p-1 text-muted hover:bg-surface hover:text-fg"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                )}
                {/* On phones the header stats are hidden, so show them here. */}
                <div className="flex items-center justify-between rounded-card bg-surface-2 px-3 py-2 text-[12px] md:hidden">
                  <span>
                    <span className="text-muted">Today </span>
                    <span className="font-semibold tabular-nums">
                      {Math.floor(timer.focusToday / 3600)}h {Math.floor((timer.focusToday % 3600) / 60)}m
                    </span>
                    <span className="text-faint">
                      {' '}
                      / {Math.floor(timer.focusGoal / 3600)}h {Math.floor((timer.focusGoal % 3600) / 60)}m goal
                    </span>
                  </span>
                  <span className="text-warning">🔥 {timer.streak}d</span>
                </div>
                {/* Timer Card */}
                <div className="rounded-card bg-surface-2 p-4 text-center">
                  <div className="relative mx-auto" style={{ width: 180, height: 180 }}>
                    <TimerRing remaining={timer.remaining} total={timer.total || 1} />
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-mono text-3xl font-bold tabular-nums">
                        {timer.mode === 'stopwatch' ? formatTime(timer.elapsed) : formatTime(timer.remaining)}
                      </span>
                      <span className="text-[11px] text-muted">{timer.running ? 'Running' : 'Paused'}</span>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                    {(['pomodoro', 'deep', 'stopwatch'] as const).map((m) => (
                      <button
                        key={m}
                        onClick={() => timer.setMode(m)}
                        className={cx(
                          'rounded-tile px-2.5 py-1 text-[11px] font-medium',
                          timer.mode === m ? 'bg-accent text-white' : 'bg-surface text-muted hover:text-fg',
                        )}
                      >
                        {m === 'pomodoro' ? 'Pomodoro 25/5' : m === 'deep' ? 'Deep 50/10' : 'Stopwatch'}
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 flex justify-center gap-2">
                    <button
                      onClick={timer.toggle}
                      className="inline-flex items-center gap-1.5 rounded-control bg-accent px-4 py-2 text-[13px] font-medium text-white"
                    >
                      {timer.running ? <Pause className="size-4" /> : <Play className="size-4" />}
                      {timer.running ? 'Pause' : 'Start'}
                    </button>
                    <button
                      onClick={timer.reset}
                      className="inline-flex items-center gap-1.5 rounded-control bg-surface px-3 py-2 text-[13px] text-muted hover:text-fg"
                    >
                      <RotateCcw className="size-4" />
                    </button>
                  </div>
                  <p className="mt-2 text-[11px] text-faint">Space to start/pause</p>
                </div>

                {/* Sound Mixer */}
                <div className="rounded-card bg-surface-2 p-4">
                  <SoundMixer />
                </div>

                {/* Spotify Lofi */}
                <div className="rounded-card bg-surface-2 p-4 space-y-3">
                  <h3 className="text-[13px] font-semibold uppercase tracking-wide text-muted">Spotify Lofi</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {SPOTIFY_PRESETS.map((p) => (
                      <button
                        key={p.name}
                        onClick={() => {
                          const u = spotifyEmbedUrl(p.url)
                          if (u) setSpotifyEmbed(u)
                        }}
                        className="rounded-tile bg-surface px-2 py-1 text-[11px] font-medium text-muted hover:text-fg"
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={spotifyInput}
                      onChange={(e) => setSpotifyInput(e.target.value)}
                      placeholder="Paste Spotify track/playlist URL"
                      className="flex-1 rounded-tile bg-surface px-2 py-1.5 text-[11px] outline-none"
                    />
                    <button
                      onClick={() => {
                        const u = spotifyEmbedUrl(spotifyInput)
                        if (u) setSpotifyEmbed(u)
                        else toast('Invalid Spotify URL', 'danger')
                      }}
                      className="rounded-tile bg-accent px-2 py-1.5 text-[11px] font-medium text-white"
                    >
                      Play
                    </button>
                  </div>
                  {spotifyEmbed && (
                    <iframe
                      src={spotifyLoop ? `${spotifyEmbed}?loop=1` : spotifyEmbed}
                      width="100%"
                      height={spotifyExpanded ? '420' : '152'}
                      frameBorder="0"
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      loading="lazy"
                      className="rounded-tile"
                      title="Spotify player"
                    />
                  )}
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant={spotifyLoop ? 'primary' : 'secondary'} onClick={() => setSpotifyLoop((v) => !v)}>
                      {spotifyLoop ? 'Loop: on' : 'Loop: off'}
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setSpotifyExpanded((v) => !v)}>
                      {spotifyExpanded ? 'Compact' : 'Enlarge'}
                    </Button>
                  </div>
                  <p className="text-[10px] text-faint">Spotify playback requires a Spotify account; embeds play 30s previews without Premium.</p>
                </div>
              </div>
        </aside>

        {/* Center column */}
        <main
          className={cx(
            'min-w-0 flex-col overflow-hidden bg-bg md:flex md:flex-1',
            mobilePane === 'notes' ? 'flex flex-1' : 'hidden',
          )}
        >
          {/* Note tabs / search */}
          <div className={cx('flex flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-2', activeNote && 'hidden md:flex')}>
            <div className="relative min-w-[150px] flex-1">
              <Search className="absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes…"
                className="w-full rounded-tile bg-surface-2 py-2 pl-7 pr-3 text-[12px] outline-none"
              />
            </div>
            <select
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              className="rounded-tile bg-surface-2 px-2 py-1.5 text-[12px] outline-none"
            >
              {folders.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <button
              onClick={createNote}
              className="inline-flex items-center gap-1 rounded-control bg-accent px-2.5 py-1.5 text-[12px] font-medium text-white"
            >
              <Plus className="size-3.5" /> New
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-control bg-surface-2 px-2.5 py-1.5 text-[12px] font-medium text-muted hover:bg-surface hover:text-fg"
            >
              <FileText className="size-3.5" /> Upload Doc
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf,.pdf,.txt,.md,.markdown,.csv,.tsv,.json,.log,.html,.htm,.rtf,.py,.js,.jsx,.ts,.tsx,.sh,.bash,.yml,.yaml,.xml,.ini,.properties,.css,.sql,.tex,.srt,.vtt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) uploadDocument(f)
                e.target.value = ''
              }}
            />
          </div>
          {/* Notes list (compact) when no active note */}
          {!activeNote && (
            <div className="flex-1 overflow-y-auto p-4">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {filteredNotes.map((n) => (
                  <div key={n.id} className="group relative rounded-card bg-surface p-3 shadow-card hover:bg-surface-2">
                    <button onClick={() => setActiveNoteId(n.id)} className="w-full text-left">
                      <div className="flex items-center justify-between">
                        <span className="truncate text-[13px] font-semibold">{n.title}</span>
                        <span className="text-[10px] text-faint">{n.folder}</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[12px] text-muted">{n.content.slice(0, 120) || 'Empty note'}</p>
                      <div className="mt-2 flex items-center gap-2 text-[10px] text-faint">
                        <span>{wordCount(n.content)} words</span>
                        {n.simplified && <span className="text-accent">✓ simplified</span>}
                      </div>
                    </button>
                    <div className="absolute right-2 top-2 opacity-0 transition-opacity group-hover:opacity-100">
                      <PopoverMenu
                        trigger={<button className="rounded-tile p-1 text-muted hover:bg-surface hover:text-fg" aria-label="Note options"><MoreHorizontal className="size-4" /></button>}
                        items={[
                          {
                            label: 'Rename',
                            onSelect: () => {
                              const t = prompt('Rename note', n.title)
                              if (t && t.trim()) {
                                saveNote({ ...n, title: t.trim(), updatedAt: Date.now() }).then(refreshNotes)
                              }
                            },
                          },
                          {
                            label: 'Download .md',
                            onSelect: () => {
                              const blob = new Blob([n.content], { type: 'text/markdown' })
                              const url = URL.createObjectURL(blob)
                              const a = document.createElement('a')
                              a.href = url
                              a.download = `${n.title || 'note'}.md`
                              a.click()
                              URL.revokeObjectURL(url)
                            },
                          },
                          {
                            label: 'Delete',
                            danger: true,
                            onSelect: () => {
                              if (confirm(`Delete "${n.title}"?`)) removeNote(n.id)
                            },
                          },
                        ]}
                      />
                    </div>
                  </div>
                ))}
                {filteredNotes.length === 0 && (
                  <div className="col-span-full py-12 text-center text-muted">
                    <FileText className="mx-auto size-8 opacity-40" />
                    <p className="mt-2 text-[13px]">No notes yet. Click "New" to start.</p>
                  </div>
                )}
              </div>
            </div>
          )}
          {activeNote && (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="flex items-center gap-2 border-b border-line bg-surface px-3 py-1.5">
                <button onClick={() => setActiveNoteId(null)} className="text-muted hover:text-fg">
                  <ChevronLeft className="size-4" />
                </button>
                <span className="text-[12px] text-muted">Notes</span>
                <div className="ml-auto">
                  <PopoverMenu
                    trigger={<button className="rounded-tile p-1 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Note options"><MoreHorizontal className="size-4" /></button>}
                    items={[
                      {
                        label: 'Rename',
                        onSelect: () => {
                          const t = prompt('Rename note', activeNote.title)
                          if (t && t.trim()) persistNote({ title: t.trim() })
                        },
                      },
                      {
                        label: 'Download .md',
                        onSelect: () => {
                          const blob = new Blob([activeNote.content], { type: 'text/markdown' })
                          const url = URL.createObjectURL(blob)
                          const a = document.createElement('a')
                          a.href = url
                          a.download = `${activeNote.title || 'note'}.md`
                          a.click()
                          URL.revokeObjectURL(url)
                        },
                      },
                      {
                        label: 'Delete',
                        danger: true,
                        onSelect: () => {
                          if (confirm(`Delete "${activeNote.title}"?`)) removeNote(activeNote.id)
                        },
                      },
                    ]}
                  />
                </div>
              </div>
              <div className="flex-1 overflow-hidden">
                <NotesPanel
                  note={activeNote}
                  onChange={persistNote}
                  onSimplify={runSimplify}
                  onAnalyze={runAnalyze}
                  simplifying={simplifying}
                  analyzing={analyzing}
                  simplifiedView={simplifiedView}
                  setSimplifiedView={setSimplifiedView}
                  aiResult={aiResult}
                  aiLoading={aiLoading}
                  aiError={aiError}
                  onRetry={() => aiRetryRef.current?.()}
                />
              </div>
            </div>
          )}
        </main>

        {/* Right column */}
        <aside
          className={cx(
            'min-h-0 flex-col overflow-hidden border-line bg-surface md:w-[340px] md:shrink-0 md:border-l',
            mobilePane === 'tutor' ? 'flex flex-1' : 'hidden',
            rightOpen ? 'md:flex' : 'md:hidden',
          )}
        >
              <div className="flex shrink-0 gap-1 border-b border-line px-2 py-1.5">
                <button
                  onClick={() => setRightTab('tutor')}
                  className={cx('rounded-tile px-2 py-0.5 text-[11px] font-medium', rightTab === 'tutor' ? 'bg-surface-2 text-fg' : 'text-muted hover:text-fg')}
                >
                  AI Tutor
                </button>
                <button
                  onClick={() => setRightTab('practice')}
                  className={cx('rounded-tile px-2 py-0.5 text-[11px] font-medium', rightTab === 'practice' ? 'bg-surface-2 text-fg' : 'text-muted hover:text-fg')}
                >
                  Write &amp; Check
                </button>
              </div>
              <div className="min-h-0 flex-1">
                {rightTab === 'tutor' ? (
                  <ChatPanel noteContext={noteContextForChat} scope={scope} setScope={setScope} />
                ) : (
                  <PracticePanel noteContext={noteContextForChat} />
                )}
              </div>
        </aside>
      </div>

      {/* Phone tabs: one column at a time */}
      <nav className="flex min-h-14 shrink-0 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Sections">
        {(
          [
            ['focus', Timer, 'Focus'],
            ['notes', FileText, 'Notes'],
            ['tutor', MessageSquare, 'AI Tutor'],
          ] as const
        ).map(([pane, Icon, label]) => (
          <button
            key={pane}
            onClick={() => setMobilePane(pane)}
            aria-current={mobilePane === pane}
            className={cx(
              'flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
              mobilePane === pane ? 'text-accent' : 'text-muted',
            )}
          >
            <Icon className="size-[19px]" />
            {label}
          </button>
        ))}
      </nav>
    </div>
  )
}

// Markdown component import path fix: re-export
export default FocusFlow