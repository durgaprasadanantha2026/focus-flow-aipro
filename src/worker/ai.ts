// The Freebuff API client. The API is OpenAI-compatible (chat completions),
// so this uses the official `openai` package against the Freebuff base URL.
// The key is read from env here and nowhere else.

import OpenAI from 'openai'

import { FREEBUFF_API_URL, MAX_OUTPUT_TOKENS, MODELS, type ModelId } from '../shared/config'
import type { Env } from './env'

export type ChatMessage = { role: 'system' | 'user' | 'assistant' | 'tool'; content: string }

export class AiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 502,
  ) {
    super(message)
  }
}

export const aiConfigured = (env: Env) => Boolean(env.FREEBUFF_API_KEY)

function apiBase(env: Env) {
  return (env.FREEBUFF_BASE_URL || FREEBUFF_API_URL).replace(/\/$/, '')
}

function client(env: Env): OpenAI {
  if (!env.FREEBUFF_API_KEY) throw new AiError('not_configured', 'No API key is configured. Create one at https://freebuff.com/account/api and set FREEBUFF_API_KEY.', 503)
  return new OpenAI({ apiKey: env.FREEBUFF_API_KEY, baseURL: apiBase(env) })
}

export const isModelId = (value: unknown): value is ModelId => MODELS.some((m) => m.id === value)

// What the API offers, cached per isolate. Only the models in MODELS are kept;
// the API lists hundreds. A failed fetch yields null and the app carries on
// assuming every configured model exists and none streams, which always works.
type Capabilities = { streaming: boolean }
const MODELS_TTL = 10 * 60_000
let modelCache: { at: number; models: Map<string, Capabilities> } | undefined
let modelInflight: Promise<Map<string, Capabilities> | null> | undefined

export function availableModels(env: Env): Promise<Map<string, Capabilities> | null> {
  if (modelCache && Date.now() - modelCache.at < MODELS_TTL) return Promise.resolve(modelCache.models)
  modelInflight ??= (async () => {
    try {
      const response = await fetch(`${apiBase(env)}/models`, {
        headers: env.FREEBUFF_API_KEY ? { authorization: `Bearer ${env.FREEBUFF_API_KEY}` } : {},
        signal: AbortSignal.timeout(8_000),
      })
      if (!response.ok) return null
      const body = (await response.json()) as { data?: { id: string; capabilities?: { streaming?: boolean } }[] }
      const models = new Map<string, Capabilities>()
      for (const model of body.data ?? []) {
        if (isModelId(model.id)) models.set(model.id, { streaming: Boolean(model.capabilities?.streaming) })
      }
      modelCache = { at: Date.now(), models }
      return models
    } catch {
      return null
    } finally {
      modelInflight = undefined
    }
  })()
  return modelInflight
}

function mapError(error: unknown, timeoutAborted: boolean): AiError {
  if (error instanceof AiError) return error
  const e = error as { status?: number; code?: string; message?: string; name?: string; error?: { code?: string; message?: string } }
  if (timeoutAborted) return new AiError('timeout', 'The model took too long to answer.', 504)
  const status = e?.status ?? 0
  const code = e?.code ?? e?.error?.code ?? ''
  const detail = (e?.message ?? e?.error?.message ?? '').slice(0, 160)
  if (status === 401) return new AiError('invalid_key', 'The API key is not valid. Update FREEBUFF_API_KEY and try again.', 503)
  if (status === 402) return new AiError('no_credits', 'This app is out of API credits.', 503)
  if (status === 403 && code === 'model_not_allowed') return new AiError('model_not_allowed', 'The API key cannot use this model.', 503)
  if (status === 403) return new AiError('key_disabled', 'The API key is paused or disabled.', 503)
  if (status === 404) return new AiError('model_unavailable', 'This model is not available right now. Try another.', 503)
  if (status === 429) return new AiError('busy', 'The model is busy. Try again in a moment.', 429)
  if (status === 400) return new AiError('refused', detail ? `The request was refused: ${detail}` : 'The request was refused.', 400)
  if (e?.name === 'TypeError') return new AiError('network', 'Could not reach the Freebuff API.', 503)
  return new AiError('unavailable', 'The model is unavailable right now. Try again shortly.', 503)
}

export async function* complete(env: Env, input: { model: ModelId; messages: ChatMessage[]; signal?: AbortSignal }): AsyncGenerator<string> {
  const capabilities = await availableModels(env)
  const stream = capabilities?.get(input.model)?.streaming ?? false
  const timeout = AbortSignal.timeout(240_000)
  const signal = input.signal ? AbortSignal.any([input.signal, timeout]) : timeout

  const c = client(env)
  const params = { model: input.model, messages: input.messages as any, max_tokens: MAX_OUTPUT_TOKENS }

  if (!stream) {
    try {
      const response = await c.chat.completions.create(params, { signal })
      const text = response.choices?.[0]?.message?.content
      if (typeof text !== 'string') throw new AiError('malformed', 'The model returned an empty reply.', 502)
      yield text
      return
    } catch (error) {
      if (input.signal?.aborted) return
      if (timeout.aborted) throw new AiError('timeout', 'The model took too long to answer.', 504)
      throw mapError(error, timeout.aborted)
    }
  }

  try {
    const streamResp = await c.chat.completions.create({ ...params, stream: true }, { signal })
    for await (const chunk of streamResp) {
      const text = chunk.choices?.[0]?.delta?.content
      if (text) yield text
    }
  } catch (error) {
    if (input.signal?.aborted) return
    if (timeout.aborted) throw new AiError('timeout', 'The model took too long to answer.', 504)
    throw mapError(error, timeout.aborted)
  }
}
