import { useState, type ReactNode } from 'react'
import { highlightText } from '../utils/highlight'
import type { MarkdownBlock } from '../utils/markdown'
import { Icon } from './Icon'

const INLINE_TOKEN_RE =
  /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\((https?:\/\/[^\s)]+)\))/g

function renderInlineMarkdown(text: string, search: string): ReactNode {
  const nodes: ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  INLINE_TOKEN_RE.lastIndex = 0
  while ((match = INLINE_TOKEN_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(highlightText(text.slice(lastIndex, match.index), search))
    }

    const token = match[0]
    const key = `${match.index}-${token.length}`

    if (token.startsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-black/[0.06] px-1.5 py-0.5 font-mono text-[13px] text-zinc-900 dark:bg-white/[0.1] dark:text-zinc-100"
        >
          {highlightText(token.slice(1, -1), search)}
        </code>,
      )
    } else if (token.startsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-zinc-950 dark:text-white">
          {highlightText(token.slice(2, -2), search)}
        </strong>,
      )
    } else if (token.startsWith('*')) {
      nodes.push(
        <em key={key} className="italic">
          {highlightText(token.slice(1, -1), search)}
        </em>,
      )
    } else if (token.startsWith('[')) {
      const labelEnd = token.indexOf('](')
      const label = token.slice(1, labelEnd)
      const href = match[2]
      nodes.push(
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-indigo-600 underline underline-offset-2 hover:text-indigo-500 dark:text-[rgb(166,183,255)]"
        >
          {highlightText(label, search)}
        </a>,
      )
    }

    lastIndex = INLINE_TOKEN_RE.lastIndex
  }

  if (lastIndex < text.length) {
    nodes.push(highlightText(text.slice(lastIndex), search))
  }

  return nodes.length > 0 ? nodes : highlightText(text, search)
}

function CodeBlockView({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false)

  return (
    <div className="mb-3 overflow-hidden rounded-xl border border-black/10 bg-zinc-900 text-zinc-100 dark:border-white/10 dark:bg-black/40">
      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-1.5 text-xs text-zinc-400">
        <span className="font-mono">{lang || 'code'}</span>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(code).then(() => {
              setCopied(true)
              setTimeout(() => setCopied(false), 1800)
            })
          }}
          className="flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-[11px] text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
        >
          <Icon name={copied ? 'check' : 'copy'} className="h-3 w-3" />
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-[13px] leading-relaxed">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  )
}

export function MarkdownBlockView({ block, search }: { block: MarkdownBlock; search: string }) {
  if (block.kind === 'code') {
    return <CodeBlockView lang={block.lang} code={block.code} />
  }

  if (block.kind === 'heading') {
    const sizeClass =
      block.level === 1
        ? 'mt-1 mb-2.5 text-lg font-semibold text-zinc-950 dark:text-white'
        : block.level === 2
          ? 'mt-1 mb-2 text-base font-semibold text-zinc-950 dark:text-white'
          : 'mb-1.5 text-[15px] font-semibold text-zinc-950 dark:text-white'
    return <h3 className={sizeClass}>{renderInlineMarkdown(block.text, search)}</h3>
  }

  if (block.kind === 'blockquote') {
    return (
      <blockquote className="mb-3 border-l-2 border-indigo-500/50 pl-3.5 text-zinc-600 dark:border-[rgba(166,183,255,0.4)] dark:text-zinc-300">
        {renderInlineMarkdown(block.text, search)}
      </blockquote>
    )
  }

  if (block.kind === 'table') {
    return (
      <div className="mb-3 overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-black/[0.03] dark:bg-white/[0.04]">
            <tr>
              {block.headers.map((header, idx) => (
                <th
                  key={idx}
                  className="border-b border-black/10 px-3 py-2 font-semibold dark:border-white/10"
                >
                  {renderInlineMarkdown(header, search)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, rowIdx) => (
              <tr key={rowIdx} className="border-b border-black/5 last:border-b-0 dark:border-white/5">
                {row.map((cell, cellIdx) => (
                  <td key={cellIdx} className="px-3 py-2">
                    {renderInlineMarkdown(cell, search)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  if (block.kind === 'list') {
    const ListTag = block.ordered ? 'ol' : 'ul'
    return (
      <ListTag
        className={`mb-3 space-y-1.5 pl-5 ${block.ordered ? 'list-decimal' : 'list-disc'}`}
      >
        {block.items.map((item, idx) => (
          <li key={idx}>{renderInlineMarkdown(item, search)}</li>
        ))}
      </ListTag>
    )
  }

  return (
    <p className="mb-2.5 whitespace-pre-line">{renderInlineMarkdown(block.text, search)}</p>
  )
}
