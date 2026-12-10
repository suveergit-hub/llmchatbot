export type TabStatus = 'idle' | 'generating' | 'done'

function dotIconDataUrl(fill: string, stroke: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="10" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

const GRAY_DOT = dotIconDataUrl('#9ca3af', '#71717a')
const PURPLE_DOT = dotIconDataUrl('#a6b7ff', '#6366f1')

export function updateTabIndicator(status: TabStatus): void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (status === 'generating') {
    document.title = 'Generating… · Arbor'
    if (link) link.href = GRAY_DOT
    return
  }
  if (status === 'done') {
    document.title = 'Arbor'
    if (link) link.href = PURPLE_DOT
    return
  }
  document.title = 'Arbor'
  if (link) link.href = '/favicon.svg?v=2'
}
