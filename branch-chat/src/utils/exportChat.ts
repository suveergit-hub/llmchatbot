import type { Chat, Message, Notebook, SideThread } from '../types/chat'

function formatMessageMarkdown(message: Message): string[] {
  const lines: string[] = []
  const speaker = message.role === 'user' ? '## You' : '## Arbor'
  lines.push(speaker, '')

  if (message.attachments && message.attachments.length > 0) {
    for (const att of message.attachments) {
      lines.push(`- Attachment: \`${att.name}\` (${att.kind})`)
    }
    lines.push('')
  }

  if (message.text.trim()) {
    lines.push(message.text.trim(), '')
  }

  if (message.branches && message.branches.length > 0) {
    for (const branch of message.branches) {
      lines.push(`> **Inline Ask:** ${branch.question}`)
      if (branch.quote.trim()) {
        lines.push(`> *Quoted:* "${branch.quote.trim().replace(/\n+/g, ' ')}"`)
      }
      if (branch.answer.trim()) {
        lines.push('>', ...branch.answer.trim().split('\n').map(l => `> ${l}`))
      }
      lines.push('')
    }
  }

  return lines
}

export function formatChatAsMarkdown(
  chat: Chat,
  options?: { notebook?: Notebook | null; sideThreads?: SideThread[] },
): string {
  const lines: string[] = [`# ${chat.title || 'Untitled conversation'}`, '']

  if (options?.notebook) {
    lines.push(`**Notebook:** ${options.notebook.name}`)
    if (options.notebook.notes?.trim()) {
      lines.push('', `> **Notebook notes:** ${options.notebook.notes.trim().replace(/\n+/g, ' ')}`)
    }
    lines.push('')
  }

  lines.push('---', '')

  for (const msg of chat.messages) {
    lines.push(...formatMessageMarkdown(msg))
  }

  const threads = options?.sideThreads ?? []
  if (threads.length > 0) {
    lines.push('---', '', '## Side Branches', '')
    for (const thread of threads) {
      const heading =
        thread.messages[0]?.text.trim() ||
        thread.messages[0]?.attachments?.[0]?.name ||
        'Side thread'
      lines.push(`### ${heading}`, '')
      if (thread.quote.trim()) {
        lines.push(`> *Branched from:* "${thread.quote.trim().replace(/\n+/g, ' ')}"`, '')
      }
      for (const m of thread.messages) {
        const who = m.role === 'user' ? '**You:**' : '**Arbor:**'
        const attNote = m.attachments?.length
          ? ` (${m.attachments.map(a => a.name).join(', ')})`
          : ''
        lines.push(`${who}${attNote}`, '', m.text.trim(), '')
      }
    }
  }

  return lines.join('\n').trimEnd() + '\n'
}

export function downloadChatMarkdown(
  chat: Chat,
  options?: { notebook?: Notebook | null; sideThreads?: SideThread[] },
): void {
  const content = formatChatAsMarkdown(chat, options)
  const slug = (chat.title || 'arbor-chat')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  const filename = `${slug || 'arbor-chat'}.md`

  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
