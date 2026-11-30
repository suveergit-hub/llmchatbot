import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { BUTTON_CLASS, MODELS, type ModelProvider, type SideThread } from '../types/chat'
import { formatRelativeTime } from '../utils/time'
import { Icon } from './Icon'

interface SideThreadPanelProps {
  sideThread: SideThread
  model: ModelProvider
  sideInput: string
  now: number
  branchStorageError: boolean
  composeRef: RefObject<HTMLTextAreaElement | null>
  endRef: RefObject<HTMLDivElement | null>
  themeToggle: ReactNode
  onInputChange: (value: string) => void
  onSend: () => void
  onChangeModel: (model: ModelProvider) => void
  onToggleContext: () => void
  onDeleteThread: (threadId: number) => void
  onClose: () => void
}

export function SideThreadPanel({
  sideThread,
  model,
  sideInput,
  now,
  branchStorageError,
  composeRef,
  endRef,
  themeToggle,
  onInputChange,
  onSend,
  onChangeModel,
  onToggleContext,
  onDeleteThread,
  onClose,
}: SideThreadPanelProps) {
  const [modelMenuOpen, setModelMenuOpen] = useState(false)
  const modelMenuRef = useRef<HTMLDivElement>(null)
  const threadModel = sideThread.model ?? model
  const includeMainContext = sideThread.includeMainContext ?? true

  useEffect(() => {
    if (!modelMenuOpen) return
    const dismiss = (e: PointerEvent) => {
      if (!modelMenuRef.current?.contains(e.target as Node)) setModelMenuOpen(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModelMenuOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [modelMenuOpen])

  return (
    <aside
      aria-label="Branch conversation"
      className="flex min-w-0 flex-1 flex-col border-l border-indigo-700/20 bg-indigo-50/40 dark:border-[rgba(166,183,255,0.28)] dark:bg-[rgba(255,255,255,0.03)] md:w-[42%] md:max-w-[480px] md:flex-none"
      onKeyDown={e => {
        if (e.key === 'Escape' && !modelMenuOpen) onClose()
      }}
    >
      <header className="flex min-h-[83px] items-center gap-2 border-b border-indigo-700/10 px-5 dark:border-[rgba(166,183,255,0.14)]">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600/10 text-indigo-700 dark:bg-[rgba(166,183,255,0.12)] dark:text-[rgb(166,183,255)]">
          <Icon name="branch" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold">
            {sideThread.messages[0]?.text || 'Side thread'}
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {sideThread.messages.length
              ? branchStorageError
                ? 'Session only · Storage unavailable'
                : 'Autosaved on this device'
              : `A new direction · ${threadModel}`}
          </p>
        </div>
        <div className="md:hidden">{themeToggle}</div>
        <button
          type="button"
          aria-label="Delete branch"
          title="Delete branch"
          onClick={() => onDeleteThread(sideThread.id)}
          className={`${BUTTON_CLASS} px-2.5 text-zinc-400 hover:text-red-500`}
        >
          <Icon name="trash" />
        </button>
        <button
          type="button"
          aria-label="Close side thread"
          title="Close side thread"
          onClick={onClose}
          className={`${BUTTON_CLASS} px-2.5`}
        >
          <Icon name="close" />
        </button>
      </header>

      <div className="border-b border-indigo-700/10 px-5 py-3.5 dark:border-[rgba(166,183,255,0.14)]">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-indigo-700/80 dark:text-[rgba(166,183,255,0.8)]">
            <Icon name="branch" className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {sideThread.paragraph !== undefined
                ? `BRANCHED FROM "${sideThread.quote.split(/\s+/).slice(0, 4).join(' ')}..."`
                : 'BRANCHED FROM MAIN CHAT'}
            </span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={includeMainContext}
            onClick={onToggleContext}
            title={
              includeMainContext
                ? 'AI sees main chat history up to this point (click for quote only)'
                : 'AI sees only the quoted passage (click to include main chat)'
            }
            className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
              includeMainContext
                ? 'border-indigo-700/25 bg-indigo-600/10 text-indigo-700 dark:border-[rgba(166,183,255,0.3)] dark:bg-[rgba(166,183,255,0.14)] dark:text-[rgb(166,183,255)]'
                : 'border-black/10 text-zinc-500 dark:border-white/10 dark:text-zinc-400'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                includeMainContext
                  ? 'bg-indigo-600 dark:bg-[rgb(166,183,255)]'
                  : 'bg-zinc-400 dark:bg-zinc-600'
              }`}
            />
            {includeMainContext ? 'Main context: On' : 'Quote only'}
          </button>
        </div>
        <details>
          <summary className="min-h-11 cursor-pointer rounded-lg border border-black/10 bg-black/[0.03] p-3 text-sm leading-[1.6] text-zinc-600 focus-visible:ring-2 focus-visible:ring-emerald-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-300">
            <span className="line-clamp-2">{sideThread.quote.split('\n')[0]}</span>
            <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400">
              View original context
            </span>
          </summary>
          <p className="max-h-48 overflow-y-auto whitespace-pre-line p-3 text-sm leading-[1.6] text-zinc-600 dark:text-zinc-300">
            {sideThread.quote}
          </p>
        </details>
      </div>

      <div aria-live="polite" className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-6">
        {sideThread.messages.length === 0 && (
          <div className="py-12 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-700/15 bg-indigo-600/10 text-indigo-700 dark:border-[rgba(166,183,255,0.2)] dark:bg-[rgba(166,183,255,0.1)] dark:text-[rgb(166,183,255)]">
              <Icon name="branch" className="h-6 w-6" />
            </span>
            <h3 className="mt-4 text-xl font-medium tracking-tight">Follow a new thought.</h3>
            <p className="mx-auto mt-3 max-w-64 text-sm leading-[1.6] text-zinc-500 dark:text-zinc-400">
              Start fresh from this point. Your main conversation stays just as you left it.
            </p>
          </div>
        )}
        {sideThread.messages.map(message => {
          const timeLabel = formatRelativeTime(message.createdAt, now)
          return (
            <div
              key={message.id}
              className={`rounded-xl p-4 ${
                message.role === 'user'
                  ? 'ml-5 bg-black/[0.04] dark:bg-white/[0.05]'
                  : 'border border-black/[0.06] bg-white/70 dark:border-[rgba(166,183,255,0.15)] dark:bg-white/[0.02]'
              }`}
            >
              <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                <span className="flex items-center gap-2">
                  {message.role === 'user' ? 'You' : `Arbor · ${threadModel}`}
                </span>
                {timeLabel && (
                  <span className="font-normal text-[11px] text-zinc-400 dark:text-zinc-500">
                    {timeLabel}
                  </span>
                )}
              </div>
              <p
                className={`whitespace-pre-line break-words text-sm text-zinc-600 dark:text-zinc-300 ${
                  message.role === 'user' ? 'leading-[1.4]' : 'leading-[1.45]'
                }`}
              >
                {message.text}
              </p>
            </div>
          )
        })}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={e => {
          e.preventDefault()
          onSend()
        }}
        className="border-t border-indigo-700/10 p-3 dark:border-[rgba(166,183,255,0.14)]"
      >
        <div className="flex items-center gap-2 rounded-[26px] border border-[#cfdcc3] bg-white px-3 py-1.5 shadow-sm">
          <textarea
            ref={composeRef}
            aria-label="Message in side thread"
            placeholder="Explore this direction..."
            value={sideInput}
            onChange={e => onInputChange(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                onSend()
              }
            }}
            rows={1}
            className="max-h-28 min-w-0 flex-1 resize-none py-1.5 text-sm leading-5 outline-none"
          />

          <div ref={modelMenuRef} className="relative shrink-0">
            <button
              type="button"
              aria-expanded={modelMenuOpen}
              onClick={() => setModelMenuOpen(prev => !prev)}
              className="flex h-8 cursor-pointer items-center gap-1 rounded-full px-2 text-xs font-medium text-zinc-600 transition-colors dark:text-zinc-300"
            >
              <span>{threadModel}</span>
              <Icon name="chevron" className="h-3 w-3 rotate-90" />
            </button>
            {modelMenuOpen && (
              <div className="absolute bottom-11 right-0 z-20 w-44 rounded-xl border border-[#dbe3d3] bg-white p-1.5 shadow-lg">
                {MODELS.map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      onChangeModel(m)
                      setModelMenuOpen(false)
                    }}
                    className={`${BUTTON_CLASS} flex w-full items-center justify-between px-3 text-sm`}
                  >
                    {m}
                    {threadModel === m && <Icon name="check" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            aria-label="Send branch message"
            disabled={!sideInput.trim()}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#34583d] text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:cursor-not-allowed disabled:bg-[#64755c]"
          >
            <Icon name="arrow" className="h-4 w-4" />
          </button>
        </div>
        <p role="status" className="mt-2 text-center text-[11px] text-[#617056]">
          {branchStorageError
            ? 'Storage unavailable · Branch stays in this session'
            : sideThread.messages.length
              ? 'Saved locally · Close and reopen anytime'
              : 'Your branch saves when you send a prompt'}
        </p>
      </form>
    </aside>
  )
}
