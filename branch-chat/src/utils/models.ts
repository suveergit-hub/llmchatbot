import { MODELS, type OpenRouterModelOption } from '../types/chat'

export function formatModelLabel(model: string, catalog: OpenRouterModelOption[] = []): string {
  if ((MODELS as string[]).includes(model)) return model

  const found = catalog.find(m => m.id === model)
  if (found) {
    const colonIdx = found.name.indexOf(': ')
    return colonIdx !== -1 ? found.name.slice(colonIdx + 2) : found.name
  }

  const slashIdx = model.indexOf('/')
  return slashIdx !== -1 ? model.slice(slashIdx + 1) : model
}

export function formatContextLength(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens <= 0) return ''
  if (tokens >= 1_000_000) {
    const m = tokens / 1_000_000
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`
  }
  return `${Math.round(tokens / 1000)}k`
}

export function formatTokenPrice(perMillion: number): string {
  if (perMillion <= 0) return '$0'
  if (perMillion < 0.01) return `$${perMillion.toFixed(4)}`
  if (perMillion < 1) return `$${perMillion.toFixed(2)}`
  return `$${Number.isInteger(perMillion) ? perMillion : perMillion.toFixed(2)}`
}
