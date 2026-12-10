import { decryptSecret } from './crypto.ts'
import { db } from './db.ts'

export type ProviderLabel = 'ChatGPT' | 'Claude' | 'Gemini' | 'Free'
export type EffortLevel = 'auto' | 'low' | 'medium' | 'high'

export const MODEL_MAP: Record<ProviderLabel, string> = {
  ChatGPT: 'openai/gpt-4o-mini',
  Claude: 'anthropic/claude-sonnet-4.5',
  Gemini: 'google/gemini-2.5-flash',
  Free: 'openrouter/free',
}

export type OpenRouterContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }
  | { type: 'file'; file: { filename: string; file_data: string } }

export interface OpenRouterMessage {
  role: 'system' | 'user' | 'assistant'
  content: string | OpenRouterContentPart[]
}

export interface IncomingAttachment {
  name: string
  mimeType: string
  kind: 'image' | 'pdf' | 'text'
  data: string
}

export function buildOpenRouterContent(
  text: string,
  attachments?: IncomingAttachment[],
): string | OpenRouterContentPart[] {
  if (!attachments || attachments.length === 0) {
    return text
  }

  const textFiles = attachments.filter(a => a.kind === 'text')
  const mediaFiles = attachments.filter(a => a.kind === 'image' || a.kind === 'pdf')

  const docSections = textFiles.map(file => `File: ${file.name}\n\`\`\`\n${file.data}\n\`\`\``)
  const combinedText = [...docSections, text.trim()].filter(Boolean).join('\n\n')

  if (mediaFiles.length === 0) {
    return combinedText
  }

  const parts: OpenRouterContentPart[] = [
    {
      type: 'text',
      text: combinedText || 'Please inspect the attached file(s).',
    },
  ]

  for (const file of mediaFiles) {
    if (file.kind === 'image') {
      parts.push({ type: 'image_url', image_url: { url: file.data } })
    } else if (file.kind === 'pdf') {
      parts.push({ type: 'file', file: { filename: file.name, file_data: file.data } })
    }
  }

  return parts
}

export interface OpenRouterModelOption {
  id: string
  name: string
  contextLength: number
  promptPerMillion: number
  completionPerMillion: number
  isFree: boolean
  supportsImages: boolean
  supportsReasoning: boolean
}

const MODELS_CACHE_TTL_MS = 10 * 60 * 1000
let modelsCache: { fetchedAt: number; data: OpenRouterModelOption[] } | null = null
let modelsInFlight: Promise<OpenRouterModelOption[]> | null = null

function parsePerMillion(raw: unknown): number {
  const num = Number(raw)
  if (!Number.isFinite(num) || num <= 0) return 0
  return Math.round(num * 1_000_000 * 10000) / 10000
}

export async function fetchOpenRouterModels(): Promise<OpenRouterModelOption[]> {
  if (modelsCache && Date.now() - modelsCache.fetchedAt < MODELS_CACHE_TTL_MS) {
    return modelsCache.data
  }
  if (modelsInFlight) return modelsInFlight

  modelsInFlight = (async () => {
    const res = await fetch('https://openrouter.ai/api/v1/models')
    if (!res.ok) {
      throw new Error(`Could not fetch OpenRouter models (${res.status})`)
    }
    const body = (await res.json()) as {
      data?: Array<{
        id?: string
        name?: string
        context_length?: number
        architecture?: {
          input_modalities?: string[]
          output_modalities?: string[]
        }
        pricing?: {
          prompt?: string
          completion?: string
        }
        supported_parameters?: string[]
      }>
    }

    const rawList = Array.isArray(body.data) ? body.data : []
    const parsed: OpenRouterModelOption[] = rawList
      .filter(m => {
        if (typeof m.id !== 'string' || !m.id.includes('/')) return false
        const out = m.architecture?.output_modalities
        return !out || out.includes('text')
      })
      .map(m => {
        const id = m.id!
        const promptPerMillion = parsePerMillion(m.pricing?.prompt)
        const completionPerMillion = parsePerMillion(m.pricing?.completion)
        const isFree =
          id === 'openrouter/free' ||
          id.endsWith(':free') ||
          (promptPerMillion === 0 && completionPerMillion === 0)
        const params = Array.isArray(m.supported_parameters) ? m.supported_parameters : []
        const inputs = Array.isArray(m.architecture?.input_modalities)
          ? m.architecture!.input_modalities
          : []
        return {
          id,
          name: typeof m.name === 'string' && m.name.trim() ? m.name.trim() : id,
          contextLength: typeof m.context_length === 'number' ? m.context_length : 0,
          promptPerMillion,
          completionPerMillion,
          isFree,
          supportsImages: inputs.includes('image'),
          supportsReasoning: params.includes('reasoning') || params.includes('include_reasoning'),
        }
      })

    modelsCache = { fetchedAt: Date.now(), data: parsed }
    return parsed
  })()

  try {
    return await modelsInFlight
  } finally {
    modelsInFlight = null
  }
}

export async function streamOpenRouterChat(options: {
  apiKey: string
  model: string
  messages: OpenRouterMessage[]
  effort?: EffortLevel
  signal?: AbortSignal
  onDelta: (chunk: { content?: string; reasoning?: string }) => void
}): Promise<void> {
  const cachedModel = modelsCache?.data.find(m => m.id === options.model)
  const modelAllowsReasoning =
    options.model !== 'openrouter/free' && (cachedModel ? cachedModel.supportsReasoning : true)
  const reasoning =
    modelAllowsReasoning && options.effort && options.effort !== 'auto'
      ? { effort: options.effort }
      : undefined

  const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    signal: options.signal,
    headers: {
      Authorization: `Bearer ${options.apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'http://localhost:5173',
      'X-Title': 'Arbor',
    },
    body: JSON.stringify({
      model: options.model,
      messages: options.messages,
      stream: true,
      ...(reasoning ? { reasoning } : {}),
    }),
  })

  if (!upstream.ok || !upstream.body) {
    const errBody = (await upstream.json().catch(() => null)) as
      | { error?: { message?: string } }
      | null
    throw new Error(
      errBody?.error?.message || `OpenRouter error (${upstream.status})`,
    )
  }

  const reader = upstream.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? '' // Keep incomplete last line for the next chunk

    for (const rawLine of lines) {
      const line = rawLine.trim()
      if (!line.startsWith('data: ')) continue

      const payload = line.slice(6).trim()
      if (payload === '[DONE]') return

      let parsed: {
        error?: { message?: string }
        choices?: Array<{
          delta?: {
            content?: string | null
            reasoning?: string | null
            reasoning_content?: string | null
          }
        }>
      }
      try {
        parsed = JSON.parse(payload)
      } catch {
        continue
      }

      if (parsed.error?.message) {
        throw new Error(parsed.error.message)
      }

      const delta = parsed.choices?.[0]?.delta
      const content = delta?.content ?? undefined
      const reasoning = delta?.reasoning ?? delta?.reasoning_content ?? undefined
      if (content || reasoning) {
        options.onDelta({ content, reasoning })
      }
    }
  }
}

const OPENROUTER_SLUG_RE = /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._:-]*$/i

export function resolveOpenRouterModel(model?: string, effort?: EffortLevel): string {
  if (effort && effort !== 'auto' && model === 'ChatGPT') {
    return 'openai/o4-mini'
  }
  if (model && model in MODEL_MAP) return MODEL_MAP[model as ProviderLabel]
  if (model && OPENROUTER_SLUG_RE.test(model.trim())) return model.trim()
  return MODEL_MAP.Free
}

export function getUserOpenRouterKey(userId: string): string | null{
    const row = db.prepare('SELECT openrouter_key_enc FROM users WHERE id = ?').get(userId) as { openrouter_key_enc : string|null} | undefined
    if (!row?.openrouter_key_enc) {
  return null;
}

try {
  return decryptSecret(row.openrouter_key_enc);
} catch {
  return null;
}

    
}