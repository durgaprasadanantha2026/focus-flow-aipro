import { CreateMLCEngine, prebuiltAppConfig, type MLCEngine, type AppConfig } from '@mlc-ai/web-llm'

// The in-browser model. Everything runs on WebGPU via WebLLM: no API key, no server.
// The id exists in this @mlc-ai/web-llm version's prebuiltAppConfig.
export type LocalModel = {
  id: string
  label: string
  short: string
  /** How much note text we safely feed into this model's context window. */
  contextChars: number
}

export const LOCAL_MODELS: LocalModel[] = [
  {
    id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    label: 'Qwen 2.5 · 0.5B',
    short: 'Qwen 2.5',
    // ~350 MB of weights: downloads in well under a minute on a normal connection.
    contextChars: 4000,
  },
  {
    id: 'google-gemma-4b-it-q4f16_1-MLC',
    label: 'Gemma 4 · 4B',
    short: 'Gemma 4',
    // ~1.2 GB of weights: downloads in a few minutes on a normal connection.
    contextChars: 8000,
  },
]

/** Optional override from VITE_LOCAL_MODEL_ID. */
const ENV_MODEL_ID = (import.meta.env.VITE_LOCAL_MODEL_ID as string | undefined)?.trim() || ''
/** Optional self-hosted/mirror base URL for the model shards (VITE_MODEL_BASE_URL). */
const MODEL_BASE_URL = (import.meta.env.VITE_MODEL_BASE_URL as string | undefined)?.replace(/\/$/, '')

const STORAGE_KEY = 'focusflow-ai-model'
export const DEFAULT_LOCAL_MODEL_ID = LOCAL_MODELS.find((m) => m.id === ENV_MODEL_ID)?.id || LOCAL_MODELS[0].id

function readStoredModel(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && LOCAL_MODELS.some((m) => m.id === saved)) return saved
  } catch {
    // localStorage can be unavailable (private mode); fall through to the default.
  }
  return DEFAULT_LOCAL_MODEL_ID
}

let activeModelId = readStoredModel()

export function getActiveLocalModelId(): string {
  return activeModelId
}

export function getActiveLocalModel(): LocalModel {
  return LOCAL_MODELS.find((m) => m.id === activeModelId) ?? LOCAL_MODELS[0]
}

/** Pick the model used for every local request. The next request loads it. */
export function switchLocalModel(id: string): string {
  const next = LOCAL_MODELS.some((m) => m.id === id) ? id : DEFAULT_LOCAL_MODEL_ID
  if (next === activeModelId) return activeModelId
  activeModelId = next
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // Ignore: the choice still applies for this session.
  }
  return activeModelId
}

/** The MLC model libraries are versioned; only mirror them when asked to. */
function buildAppConfig(modelId: string): AppConfig {
  const cfg = JSON.parse(JSON.stringify(prebuiltAppConfig)) as AppConfig
  // OPFS avoids the Cache API's add(), which fails on large shards in some browsers.
  cfg.cacheBackend = 'opfs'
  for (const m of cfg.model_list) {
    if (m.model_id === modelId && MODEL_BASE_URL) {
      m.model = `${MODEL_BASE_URL}/${modelId}`
    }
    // raw.githubusercontent.com is blocked or reset on some networks. jsDelivr
    // mirrors the exact same repo, keeps the version path, and sends CORS headers.
    m.model_lib = m.model_lib.replace(
      'https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/main',
      'https://cdn.jsdelivr.net/gh/mlc-ai/binary-mlc-llm-libs@main',
    )
  }
  return cfg
}

export function isWebGPUSupported(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator
}

const engines = new Map<string, MLCEngine>()
const pending = new Map<string, Promise<MLCEngine>>()

export function isModelLoaded(id: string = activeModelId): boolean {
  return engines.has(id)
}

const MAX_LOAD_ATTEMPTS = 3
/** A download counts as stalled when no progress arrives for this long. */
const STALL_TIMEOUT_MS = 120_000

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function describeLoadError(modelId: string, err: unknown): string {
  const model = LOCAL_MODELS.find((m) => m.id === modelId)
  const name = model?.short ?? modelId
  const raw = err instanceof Error ? err.message : String(err)
  const hint =
    'Check your internet connection and press Retry. The weights download once and are then cached in your browser.'
  if (/shader-f16|required feature/i.test(raw)) {
    return `${name} needs a GPU with shader-f16 support, which this device does not expose. Open FocusFlow AI in Chrome/Edge on a machine with a dedicated GPU.`
  }
  if (/out of memory|oom|device lost|buffer size|allocation/i.test(raw)) {
    return `${name} ran out of GPU memory. Close other tabs or heavy apps and press Retry. (${raw})`
  }
  if (/stalled/i.test(raw)) {
    return `${name} stopped downloading: ${raw}. ${hint}`
  }
  return `Could not load ${name}: ${raw}. ${hint}`
}

function loadOnce(modelId: string, onProgress?: (text: string) => void): Promise<MLCEngine> {
  return new Promise<MLCEngine>((resolve, reject) => {
    let settled = false
    let lastActivity = Date.now()
    let loaded: MLCEngine | null = null

    const finish = (err: Error | null, engine?: MLCEngine) => {
      if (settled) return
      settled = true
      clearInterval(watchdog)
      if (err) {
        // Free the partially initialised engine so a retry starts clean.
        try {
          ;(loaded as any)?.unload?.()
        } catch {
          // ignore
        }
        reject(err)
      } else if (engine) {
        resolve(engine)
      }
    }

    const watchdog = setInterval(() => {
      if (!settled && Date.now() - lastActivity > STALL_TIMEOUT_MS) {
        finish(new Error('the download stalled (no progress for 2 minutes)'))
      }
    }, 5_000)

    CreateMLCEngine(modelId, {
      appConfig: buildAppConfig(modelId),
      initProgressCallback: (report) => {
        lastActivity = Date.now()
        const pct = typeof report.progress === 'number' ? Math.round(report.progress * 100) : null
        onProgress?.(pct === null ? report.text : `${report.text} (${pct}%)`)
      },
    })
      .then((engine) => {
        loaded = engine
        if (settled) {
          try {
            ;(engine as any).unload?.()
          } catch {
            // ignore
          }
          return
        }
        finish(null, engine)
      })
      .catch((err) => finish(err instanceof Error ? err : new Error(String(err))))
  })
}

async function loadWithRetry(modelId: string, onProgress?: (text: string) => void): Promise<MLCEngine> {
  let lastError: unknown = null
  const shortName = LOCAL_MODELS.find((m) => m.id === modelId)?.short ?? 'model'
  for (let attempt = 1; attempt <= MAX_LOAD_ATTEMPTS; attempt++) {
    onProgress?.(
      attempt === 1
        ? `Loading ${shortName} (the first run downloads it)…`
        : `Retrying model download (attempt ${attempt}/${MAX_LOAD_ATTEMPTS})…`,
    )
    try {
      const engine = await loadOnce(modelId, onProgress)
      engines.set(modelId, engine)
      onProgress?.('Model ready.')
      return engine
    } catch (err) {
      lastError = err
      const msg = err instanceof Error ? err.message : String(err)
      // Retrying cannot fix a missing GPU feature; fail fast with a useful message.
      if (/shader-f16|required feature|out of memory|device lost/i.test(msg)) break
      if (attempt < MAX_LOAD_ATTEMPTS) await sleep(1_000 * attempt)
    }
  }
  throw new Error(describeLoadError(modelId, lastError))
}

export function getLocalEngine(onProgress?: (text: string) => void): Promise<MLCEngine> {
  const modelId = activeModelId
  const ready = engines.get(modelId)
  if (ready) return Promise.resolve(ready)
  const inFlight = pending.get(modelId)
  if (inFlight) return inFlight
  if (!isWebGPUSupported()) {
    return Promise.reject(
      new Error(
        'This browser does not support WebGPU, which the in-browser AI needs. Open FocusFlow AI in Chrome or Edge (113+), or enable hardware acceleration.',
      ),
    )
  }
  const promise = loadWithRetry(modelId, onProgress).catch((err) => {
    pending.delete(modelId)
    throw err
  })
  pending.set(modelId, promise)
  return promise
}

export async function* localComplete(
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  onProgress?: (text: string) => void,
): AsyncGenerator<string> {
  const engine = await getLocalEngine(onProgress)
  const chunks = await engine.chat.completions.create({
    messages,
    temperature: 0.4,
    max_tokens: 1024,
    stream: true,
  })
  for await (const chunk of chunks) {
    const delta = chunk.choices?.[0]?.delta?.content
    if (delta) yield delta
  }
}

/** Drop loaded engines (e.g. after switching models). */
export function resetLocalEngine(modelId?: string) {
  const ids = modelId ? [modelId] : [...new Set([...engines.keys(), ...pending.keys()])]
  for (const id of ids) {
    const engine = engines.get(id)
    if (engine) {
      try {
        ;(engine as any).unload?.()
      } catch {
        // ignore
      }
    }
    engines.delete(id)
    pending.delete(id)
  }
}
