import {
  BUTTON_CLASS,
  type Message,
  type ModelProvider,
  type SelectionPopup,
  type SideThread,
} from '../types/chat'
import { highlightText } from '../utils/highlight'
import { Icon } from './Icon'
import { InlineBranchCard, InlineBranchPrompt } from './InlineBranchCard'

interface MessageItemProps {
  message: Message
  model: ModelProvider
  search: string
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
    <button
      type="button"
      onClick={() => onReopen(thread)}
      className={`${BUTTON_CLASS} my-3 flex w-full items-center gap-3 border border-[#d4dfca] bg-[#f0f5e9] px-4 py-3 text-left hover:bg-[#e5eedb]`}
    >
      <Icon name="branch" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">
          {thread.messages[0]?.text || 'Side thread'}
        </span>
        <span className="text-xs text-[#5d6c54]">
          {thread.messages.filter(m => m.role === 'user').length} prompts · Reopen branch
        </span>
      </span>
      <Icon name="chevron" />
    </button>
  )
}

export function MessageItem({
  message,
  model,
  search,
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
  if (message.role === 'user') {
    return (
      <article className="mb-8 ml-auto max-w-[600px]">
        <div className="rounded-2xl rounded-tr-sm bg-[#eef1e8] px-5 py-4 text-[15px] leading-7">
          {highlightText(message.text, search)}
        </div>
      </article>
    )
  }

  return (
    <article className="mb-8">
      <div className="flex gap-3.5">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#d9e4d0] bg-[#eff5e7] text-[#557044]">
          <Icon name="spark" className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
            Panda<span className="font-normal text-[#738068]">with {model}</span>
          </div>

          <div className="text-[15px] leading-[1.9] text-[#465044]">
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
                        <strong className="font-semibold text-[#2c3f2d]">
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
                    className={`${BUTTON_CLASS} flex shrink-0 items-center gap-1.5 px-2 text-xs text-[#6a7962] opacity-0 transition-opacity hover:bg-[#edf1e7] group-hover:opacity-100 focus-visible:opacity-100`}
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

          <div className="flex items-center gap-1 text-[#72806b]">
            <button
              type="button"
              aria-label="Copy reply"
              onClick={() => onCopyMessage(message)}
              className={`${BUTTON_CLASS} px-2 hover:bg-[#edf1e7]`}
            >
              <Icon name={copiedId === message.id ? 'check' : 'copy'} />
            </button>
            <button
              type="button"
              onClick={() => onOpenSideThread(message)}
              className={`${BUTTON_CLASS} flex items-center gap-2 px-2 text-xs hover:bg-[#edf1e7]`}
            >
              <Icon name="branch" />
              Branch from here
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
