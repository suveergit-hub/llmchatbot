import { BUTTON_CLASS, type Branch } from '../types/chat'
import { Icon } from './Icon'

interface InlineBranchCardProps {
  branch: Branch
  onToggle: (branchId: number) => void
}

export function InlineBranchCard({ branch, onToggle }: InlineBranchCardProps) {
  return (
    <div className="my-3 border-l-2 border-zinc-300 pl-3 dark:border-zinc-700">
      <button
        type="button"
        aria-expanded={branch.open}
        onClick={() => onToggle(branch.id)}
        className={`${BUTTON_CLASS} flex w-full items-center gap-2.5 px-2 py-1.5 text-left text-sm`}
      >
        <Icon name="branch" className="h-3.5 w-3.5 opacity-70" />
        <span className="min-w-0 flex-1 break-words">{branch.question}</span>
        <span className="hidden text-xs opacity-60 sm:block">
          {branch.model ? `Side thread · ${branch.model}` : 'Side thread'}
        </span>
        <Icon name="chevron" className={`opacity-60 ${branch.open ? 'rotate-90' : ''}`} />
      </button>
      {branch.open && (
        <div className="mt-1 pb-2 pl-2">
          <p className="mb-2 text-sm italic opacity-70">“{branch.quote}”</p>
          <p className="whitespace-pre-line text-sm leading-[1.45] text-zinc-600 dark:text-zinc-300">
            {branch.answer}
          </p>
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
      className="mb-4 rounded-xl border border-[#b8cba9] bg-[#f1f5ea] p-4 shadow-sm"
      role="region"
      aria-label="Ask about this passage"
      onKeyDown={e => {
        if (e.key === 'Escape') onCancel()
      }}
    >
      <div className="mb-2 flex items-center gap-2 text-sm font-medium">
        <Icon name="branch" />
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
      <p className="mb-3 line-clamp-2 border-l-2 border-[#b8cba9] pl-3 text-sm text-[#56634c]">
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
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-[#d5dfcb] bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-[#7f9b69]"
        />
        <button
          type="submit"
          disabled={!value.trim()}
          aria-label="Send side question"
          className={`${BUTTON_CLASS} bg-[#31543c] px-3 text-white disabled:cursor-not-allowed disabled:bg-[#66765e]`}
        >
          <Icon name="arrow" />
        </button>
      </form>
      <p className="mt-2 text-xs text-[#5e6c54]">Your reply opens here, not in the main chat.</p>
    </div>
  )
}
