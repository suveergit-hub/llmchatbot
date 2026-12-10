import { useState } from 'react'
import {
  BUTTON_CLASS,
  type Message,
  type ModelProvider,
  type OpenRouterModelOption,
  type SelectionPopup,
  type SideThread,
} from '../types/chat'
import { highlightText } from '../utils/highlight'
import { splitMarkdownBlocks } from '../utils/markdown'
import { formatModelLabel } from '../utils/models'
import { formatRelativeTime } from '../utils/time'
import { MessageAttachmentsView } from './AttachmentList'
import { Icon } from './Icon'
import { InlineBranchCard, InlineBranchPrompt } from './InlineBranchCard'
import { MarkdownBlockView } from './MarkdownBlocks'

interface MessageItemProps {
  message: Message
  model: ModelProvider
  availableModels?: OpenRouterModelOption[]
  search: string
  now: number
  copiedId: number | null
  isStreaming?: boolean
  selection: SelectionPopup | null
  branchTarget: { id: number; quote: string } | null
  branchInput: string
  sideThreadsForMessage: SideThread[]
  onCaptureSelection: (id: number, paragraph: number, element: HTMLElement) => void
  onToggleBranch: (branchId: number) => void
  onDeleteBranch: (branchId: number) => void
  onBranchInputChange: (value: string) => void
  onAddBranch: () => void
  onCancelBranch: () => void
  onCopyMessage: (message: Message) => void
  onEditUserMessage: (messageId: number, newText: string) => void
  onRegenerateMessage: (messageId: number) => void
  onOpenSideThread: (message: Message, options?: { quote?: string; paragraph?: number }) => void
  onReopenSideThread: (thread: SideThread) => void
}

interface SavedSideThreadButtonProps {
  thread: SideThread
  onReopen: (thread: SideThread) => void
}

function SavedSideThreadButton({ thread, onReopen }: SavedSideThreadButtonProps) {
  return (
    <div className="my-3 border-l-2 border-zinc-300 pl-3 dark:border-zinc-700">
      <button
        type="button"
        onClick={() => onReopen(thread)}
        className={`${BUTTON_CLASS} flex w-full items-center gap-2.5 px-2 py-1.5 text-left`}
      >
        <Icon name="branch" className="h-3.5 w-3.5 opacity-70" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {thread.messages[0]?.text || 'Side thread'}
          </span>
          <span className="text-xs opacity-60">
            {thread.messages.filter(m => m.role === 'user').length} prompts · Reopen branch
          </span>
        </span>
        <Icon name="chevron" className="opacity-60" />
      </button>
    </div>
  )
}

export function MessageItem({
  message,
  model,
  availableModels = [],
  search,
  now,
  copiedId,
  isStreaming = false,
  selection,
  branchTarget,
  branchInput,
  sideThreadsForMessage,
  onCaptureSelection,
  onToggleBranch,
  onDeleteBranch,
  onBranchInputChange,
  onAddBranch,
  onCancelBranch,
  onCopyMessage,
  onEditUserMessage,
  onRegenerateMessage,
  onOpenSideThread,
  onReopenSideThread,
}: MessageItemProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(message.text)
  const timeLabel = formatRelativeTime(message.createdAt, now)

  if (message.role === 'user') {
    if (editing) {
      return (
        <article
          data-prompt-id={message.id}
          className="mb-8 ml-auto w-full max-w-[600px]"
        >
          <form
            onSubmit={e => {
              e.preventDefault()
              if (draft.trim() || (message.attachments?.length ?? 0) > 0) {
                onEditUserMessage(message.id, draft.trim())
                setEditing(false)
              }
            }}
            className="rounded-2xl border border-indigo-700/25 bg-[#eef1e8] p-3 dark:border-[rgba(166,183,255,0.3)]"
          >
            <textarea
              autoFocus
              aria-label="Edit message"
              value={draft}
              onChange={e => setDraft(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Escape') {
                  setEditing(false)
                  setDraft(message.text)
                }
              }}
              rows={2}
              className="w-full resize-none bg-transparent text-[15px] leading-[1.4] outline-none"
            />
            <div className="mt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(false)
                  setDraft(message.text)
                }}
                className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-500 transition-colors dark:text-zinc-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!draft.trim() && (message.attachments?.length ?? 0) === 0}
                className="cursor-pointer rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-medium text-white transition-colors disabled:opacity-40"
              >
                Save & resend
              </button>
            </div>
          </form>
        </article>
      )
    }

    return (
      <article
        data-prompt-id={message.id}
        className="group mb-8 ml-auto w-fit max-w-[85%] sm:max-w-[600px]"
      >
        <div className="space-y-2 rounded-2xl rounded-tr-sm bg-[#eef1e8] px-4 py-2 text-[15px] leading-[1.4]">
          <MessageAttachmentsView attachments={message.attachments} />
          {message.text && (
            <div className="whitespace-pre-wrap break-words">{highlightText(message.text, search)}</div>
          )}
        </div>
        <div className="mt-1 flex items-center justify-end gap-2">
          <button
            type="button"
            aria-label="Edit prompt"
            title="Edit & resend"
            onClick={() => {
              setDraft(message.text)
              setEditing(true)
            }}
            className="cursor-pointer rounded p-1 text-zinc-400 opacity-0 transition-opacity hover:text-zinc-700 group-hover:opacity-100 focus-visible:opacity-100 dark:hover:text-zinc-200"
          >
            <Icon name="pencil" className="h-3 w-3" />
          </button>
          {timeLabel && <p className="text-[11px] text-[#7a8672]">{timeLabel}</p>}
        </div>
      </article>
    )
  }

  return (
    <article className="mb-8">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
        Arbor
        <span className="font-normal text-[#738068]">
          with {formatModelLabel(model, availableModels)}
        </span>
      </div>

      {isStreaming && !message.text && (
        <p className="mb-2.5 flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-zinc-400 dark:bg-zinc-500" />
          Thinking…
        </p>
      )}

      {message.reasoning && (
        <details className="mb-3 rounded-lg border border-black/10 bg-black/[0.02] px-3 py-2 text-xs text-zinc-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-300">
          <summary className="cursor-pointer select-none font-medium text-zinc-500 dark:text-zinc-400">
            Thought process
          </summary>
          <div className="mt-2 whitespace-pre-wrap leading-relaxed opacity-90">
            {message.reasoning}
          </div>
        </details>
      )}

      <div className="text-[15px] leading-[1.45] text-zinc-800 dark:text-zinc-100">
        {splitMarkdownBlocks(message.text).map((block, index) => (
          <div key={index} className="group relative">
            <div className="flex items-start gap-2">
              <div
                tabIndex={0}
                onPointerUp={e => onCaptureSelection(message.id, index, e.currentTarget)}
                onKeyUp={e => {
                  if (e.shiftKey) onCaptureSelection(message.id, index, e.currentTarget)
                }}
                className="min-w-0 flex-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <MarkdownBlockView block={block} search={search} />
              </div>
              {!isStreaming && (
                <button
                  type="button"
                  aria-label={`Branch after paragraph ${index + 1}`}
                  title="Branch from this point"
                  onClick={() =>
                    onOpenSideThread(message, { quote: block.raw, paragraph: index })
                  }
                  className={`${BUTTON_CLASS} flex shrink-0 items-center gap-1.5 px-2 text-xs text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 dark:text-zinc-400`}
                >
                  <Icon name="branch" className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Branch</span>
                </button>
              )}
            </div>

            {selection?.id === message.id &&
              selection.paragraph === index &&
              branchTarget?.id === message.id && (
                <InlineBranchPrompt
                  messageId={message.id}
                  quote={branchTarget.quote}
                  value={branchInput}
                  onChange={onBranchInputChange}
                  onSubmit={onAddBranch}
                  onCancel={onCancelBranch}
                />
              )}

            {message.branches
              ?.filter(b => b.paragraph === index)
              .map(b => (
                <InlineBranchCard
                  key={b.id}
                  branch={b}
                  onToggle={onToggleBranch}
                  onDelete={onDeleteBranch}
                />
              ))}

            {sideThreadsForMessage
              .filter(thread => thread.paragraph === index)
              .map(thread => (
                <SavedSideThreadButton
                  key={thread.id}
                  thread={thread}
                  onReopen={onReopenSideThread}
                />
              ))}
          </div>
        ))}
      </div>

      {message.branches
        ?.filter(b => b.paragraph === undefined)
        .map(b => (
          <InlineBranchCard
            key={b.id}
            branch={b}
            onToggle={onToggleBranch}
            onDelete={onDeleteBranch}
          />
        ))}

      {sideThreadsForMessage
        .filter(thread => thread.paragraph === undefined)
        .map(thread => (
          <SavedSideThreadButton
            key={thread.id}
            thread={thread}
            onReopen={onReopenSideThread}
          />
        ))}

      {branchTarget?.id === message.id && selection?.id !== message.id && (
        <InlineBranchPrompt
          messageId={message.id}
          quote={branchTarget.quote}
          value={branchInput}
          onChange={onBranchInputChange}
          onSubmit={onAddBranch}
          onCancel={onCancelBranch}
        />
      )}

      {!isStreaming && (
        <div className="flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
          <button
            type="button"
            aria-label="Copy reply"
            title="Copy reply"
            onClick={() => onCopyMessage(message)}
            className={`${BUTTON_CLASS} px-2`}
          >
            <Icon name={copiedId === message.id ? 'check' : 'copy'} />
          </button>
          <button
            type="button"
            aria-label="Regenerate reply"
            title="Regenerate reply"
            onClick={() => onRegenerateMessage(message.id)}
            className={`${BUTTON_CLASS} px-2`}
          >
            <Icon name="refresh" />
          </button>
          <button
            type="button"
            onClick={() => onOpenSideThread(message)}
            className={`${BUTTON_CLASS} flex items-center gap-2 px-2 text-xs`}
          >
            <Icon name="branch" />
            Branch from here
          </button>
          {timeLabel && <span className="ml-auto text-[11px] opacity-70">{timeLabel}</span>}
        </div>
      )}
    </article>
  )
}
