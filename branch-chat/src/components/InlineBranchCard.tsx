import { useState } from 'react'
import { BUTTON_CLASS, type Branch } from '../types/chat'
import { splitMarkdownBlocks } from '../utils/markdown'
import { Icon } from './Icon'
import { MarkdownBlockView } from './MarkdownBlocks'

interface InlineBranchCardProps {
  branch: Branch
  onToggle: (branchId: number) => void
  onDelete: (branchId: number) => void
}

export function InlineBranchCard({ branch, onToggle, onDelete }: InlineBranchCardProps) {
  const [copied, setCopied] = useState(false)

  function copyAnswer() {
    navigator.clipboard
      ?.writeText(branch.answer)
      .then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 1800)
      })
      .catch(() => {})
  }

  return (
    <div className="my-3 border-l-2 border-indigo-700/25 pl-3 dark:border-[rgba(166,183,255,0.28)]">
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-expanded={branch.open}
          onClick={() => onToggle(branch.id)}
          className={`${BUTTON_CLASS} flex min-w-0 flex-1 items-center gap-2.5 px-2 py-1.5 text-left text-sm`}
        >
          <Icon name="branch" className="h-3.5 w-3.5 shrink-0 opacity-70" />
          <span className="min-w-0 flex-1 break-words">{branch.question}</span>
          <span className="hidden text-xs opacity-60 sm:block">
            {branch.model ? `Side thread · ${branch.model}` : 'Side thread'}
          </span>
          <Icon name="chevron" className={`opacity-60 ${branch.open ? 'rotate-90' : ''}`} />
        </button>

        <button
          type="button"
          aria-label="Delete inline branch"
          title="Delete inline branch"
          onClick={() => onDelete(branch.id)}
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:text-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <Icon name="trash" className="h-3.5 w-3.5" />
        </button>
      </div>

      {branch.open && (
        <div className="mt-1 pb-2 pl-2">
          <p className="mb-2 text-sm italic opacity-70">“{branch.quote}”</p>
          {!branch.answer ? (
            <p className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-zinc-400 dark:bg-zinc-500" />
              Thinking…
            </p>
          ) : (
            <div className="text-sm leading-[1.45] text-zinc-700 dark:text-zinc-200">
              {splitMarkdownBlocks(branch.answer).map((block, idx) => (
                <MarkdownBlockView key={idx} block={block} search="" />
              ))}
            </div>
          )}
          {branch.answer && (
            <div className="mt-2 flex items-center gap-1">
              <button
                type="button"
                onClick={copyAnswer}
                className="flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-[11px] text-zinc-500 transition-colors dark:text-zinc-400"
              >
                <Icon name={copied ? 'check' : 'copy'} className="h-3 w-3" />
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

interface InlineBranchPromptProps {
  messageId: number
  quote: string
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onCancel: () => void
}

export function InlineBranchPrompt({
  messageId,
  quote,
  value,
  onChange,
  onSubmit,
  onCancel,
}: InlineBranchPromptProps) {
  return (
    <div
      className="mb-4 rounded-xl border border-indigo-700/20 bg-indigo-50/60 p-4 shadow-sm dark:border-[rgba(166,183,255,0.25)] dark:bg-white/[0.04]"
      role="region"
      aria-label="Ask about this passage"
      onKeyDown={e => {
        if (e.key === 'Escape') onCancel()
      }}
    >
      <div className="mb-2 flex items-center gap-2 text-sm font-medium">
        <Icon name="branch" className="text-indigo-700 dark:text-[rgb(166,183,255)]" />
        Explore this thought
        <button
          type="button"
          aria-label="Cancel side question"
          onClick={onCancel}
          className={`${BUTTON_CLASS} ml-auto px-2`}
        >
          <Icon name="close" />
        </button>
      </div>
      <p className="mb-3 line-clamp-2 border-l-2 border-indigo-700/30 pl-3 text-sm text-zinc-600 dark:border-[rgba(166,183,255,0.35)] dark:text-zinc-300">
        “{quote}”
      </p>
      <form
        onSubmit={e => {
          e.preventDefault()
          onSubmit()
        }}
        className="flex gap-2"
      >
        <input
          key={`${messageId}-${quote}`}
          autoFocus
          aria-label="Prompt about selected text"
          placeholder="Ask a question about this..."
          value={value}
          onChange={e => onChange(e.target.value)}
          className="min-h-10 min-w-0 flex-1 rounded-lg border border-black/10 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500 dark:border-white/10 dark:bg-zinc-900/80"
        />
        <button
          type="submit"
          disabled={!value.trim()}
          aria-label="Send side question"
          className={`${BUTTON_CLASS} bg-indigo-700 px-3 text-white disabled:cursor-not-allowed disabled:opacity-40`}
        >
          <Icon name="arrow" />
        </button>
      </form>
      <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
        Your reply opens here, not in the main chat.
      </p>
    </div>
  )
}
