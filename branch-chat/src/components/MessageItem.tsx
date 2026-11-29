import {
  BUTTON_CLASS,
  type Message,
  type ModelProvider,
  type SelectionPopup,
  type SideThread,
} from '../types/chat'
import { highlightText } from '../utils/highlight'
import { formatRelativeTime } from '../utils/time'
import { Icon } from './Icon'
import { InlineBranchCard, InlineBranchPrompt } from './InlineBranchCard'

interface MessageItemProps {
  message: Message
  model: ModelProvider
  search: string
  now: number
  copiedId: number | null
  selection: SelectionPopup | null
  branchTarget: { id: number; quote: string } | null
  branchInput: string
  sideThreadsForMessage: SideThread[]
  onCaptureSelection: (id: number, paragraph: number, element: HTMLElement) => void
  onToggleBranch: (branchId: number) => void
  onBranchInputChange: (value: string) => void
  onAddBranch: () => void
  onCancelBranch: () => void
  onCopyMessage: (message: Message) => void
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
  search,
  now,
  copiedId,
  selection,
  branchTarget,
  branchInput,
  sideThreadsForMessage,
  onCaptureSelection,
  onToggleBranch,
  onBranchInputChange,
  onAddBranch,
  onCancelBranch,
  onCopyMessage,
  onOpenSideThread,
  onReopenSideThread,
}: MessageItemProps) {
  const timeLabel = formatRelativeTime(message.createdAt, now)

  if (message.role === 'user') {
    return (
      <article className="mb-8 ml-auto w-fit max-w-[85%] sm:max-w-[600px]">
        <div className="whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm bg-[#eef1e8] px-4 py-2.5 text-[15px] leading-6">
          {highlightText(message.text, search)}
        </div>
        {timeLabel && <p className="mt-1.5 text-right text-[11px] text-[#7a8672]">{timeLabel}</p>}
      </article>
    )
  }

  return (
    <article className="mb-8">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
        Panda<span className="font-normal text-[#738068]">with {model}</span>
      </div>

          <div className="text-[15px] leading-[1.6] text-zinc-800 dark:text-zinc-100">
            {message.text.split('\n\n').map((paragraph, index) => (
              <div key={index} className="group relative">
                <div className="flex items-start gap-2">
                  <p
                    tabIndex={0}
                    onPointerUp={e => onCaptureSelection(message.id, index, e.currentTarget)}
                    onKeyUp={e => {
                      if (e.shiftKey) onCaptureSelection(message.id, index, e.currentTarget)
                    }}
                    className="mb-4 min-w-0 flex-1 whitespace-pre-line rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                  >
                    {/^\d+\./.test(paragraph) ? (
                      <>
                        <strong className="font-semibold text-zinc-950 dark:text-white">
                          {highlightText(paragraph.split('\n')[0], search)}
                        </strong>
                        {'\n'}
                        {highlightText(paragraph.split('\n').slice(1).join('\n'), search)}
                      </>
                    ) : (
                      highlightText(paragraph, search)
                    )}
                  </p>
                  <button
                    type="button"
                    aria-label={`Branch after paragraph ${index + 1}`}
                    title="Branch from this point"
                    onClick={() =>
                      onOpenSideThread(message, { quote: paragraph, paragraph: index })
                    }
                    className={`${BUTTON_CLASS} flex shrink-0 items-center gap-1.5 px-2 text-xs text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 dark:text-zinc-400`}
                  >
                    <Icon name="branch" className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Branch</span>
                  </button>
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
                    <InlineBranchCard key={b.id} branch={b} onToggle={onToggleBranch} />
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
              <InlineBranchCard key={b.id} branch={b} onToggle={onToggleBranch} />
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

          <div className="flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
            <button
              type="button"
              aria-label="Copy reply"
              onClick={() => onCopyMessage(message)}
              className={`${BUTTON_CLASS} px-2`}
            >
              <Icon name={copiedId === message.id ? 'check' : 'copy'} />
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
    </article>
  )
}
