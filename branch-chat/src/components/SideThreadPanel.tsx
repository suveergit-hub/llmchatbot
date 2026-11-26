import type { ReactNode, RefObject } from 'react'
import { BUTTON_CLASS, type ModelProvider, type SideThread } from '../types/chat'
import { Icon } from './Icon'

interface SideThreadPanelProps {
  sideThread: SideThread
  model: ModelProvider
  sideInput: string
  branchStorageError: boolean
  composeRef: RefObject<HTMLTextAreaElement | null>
  endRef: RefObject<HTMLDivElement | null>
  themeToggle: ReactNode
  onInputChange: (value: string) => void
  onSend: () => void
  onClose: () => void
}

export function SideThreadPanel({
  sideThread,
  model,
  sideInput,
  branchStorageError,
  composeRef,
  endRef,
  themeToggle,
  onInputChange,
  onSend,
  onClose,
}: SideThreadPanelProps) {
  return (
    <aside
      aria-label="Branch conversation"
      className="flex min-w-0 flex-1 flex-col border-l border-[#d9e2d1] bg-[#f5f7f0] md:w-[42%] md:max-w-[480px] md:flex-none"
      onKeyDown={e => {
        if (e.key === 'Escape') onClose()
      }}
    >
      <header className="flex min-h-[83px] items-center gap-3 border-b border-[#dfe6d7] px-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e2ebd8] text-[#416137]">
          <Icon name="branch" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold">
            {sideThread.messages[0]?.text || 'Side thread'}
          </h2>
          <p className="mt-1 text-xs text-[#5f7054]">
            {sideThread.messages.length
              ? branchStorageError
                ? 'Session only · Storage unavailable'
                : 'Autosaved on this device'
              : `A new direction · ${model}`}
          </p>
        </div>
        <div className="md:hidden">{themeToggle}</div>
        <button
          type="button"
          aria-label="Close side thread"
          title="Close side thread"
          onClick={onClose}
          className={`${BUTTON_CLASS} px-3 hover:bg-[#e5eddd]`}
        >
          <Icon name="close" />
        </button>
      </header>

      <div className="border-b border-[#dfe6d7] px-5 py-4">
        <div className="mb-2 flex items-center gap-2 text-xs font-medium text-[#5d7052]">
          <Icon name="branch" />
          BRANCHED FROM MAIN CHAT
        </div>
        <details>
          <summary className="min-h-11 cursor-pointer rounded-lg border border-[#dce5d2] bg-[#edf2e6] p-3 text-sm leading-6 focus-visible:ring-2 focus-visible:ring-emerald-700">
            <span className="line-clamp-2">{sideThread.quote.split('\n')[0]}</span>
            <span className="mt-1 block text-xs text-[#5f7054]">View original context</span>
          </summary>
          <p className="max-h-48 overflow-y-auto whitespace-pre-line p-3 text-sm leading-7">
            {sideThread.quote}
          </p>
        </details>
      </div>

      <div aria-live="polite" className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-6">
        {sideThread.messages.length === 0 && (
          <div className="py-12 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#d6e2ca] bg-[#e9f0e0]">
              <Icon name="branch" className="h-6 w-6" />
            </span>
            <h3 className="mt-4 text-xl font-medium tracking-tight">Follow a new thought.</h3>
            <p className="mx-auto mt-3 max-w-64 text-sm leading-6 text-[#607054]">
              Start fresh from this point. Your main conversation stays just as you left it.
            </p>
          </div>
        )}
        {sideThread.messages.map(message => (
          <div
            key={message.id}
            className={`rounded-xl p-4 ${
              message.role === 'user'
                ? 'ml-5 bg-[#e5ecdc]'
                : 'border border-[#e0e7d7] bg-[#fbfcf8]'
            }`}
          >
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#4e6543]">
              {message.role === 'assistant' && <Icon name="spark" />}
              {message.role === 'user' ? 'You' : `Panda · ${model}`}
            </div>
            <p className="whitespace-pre-line break-words text-sm leading-7">{message.text}</p>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={e => {
          e.preventDefault()
          onSend()
        }}
        className="border-t border-[#dfe6d7] p-4"
      >
        <div className="rounded-xl border border-[#cfdcc3] bg-white p-3 shadow-sm">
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
            rows={3}
            className="w-full resize-none text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#617056]">{model} · Demo</span>
            <button
              type="submit"
              aria-label="Send branch message"
              disabled={!sideInput.trim()}
              className={`${BUTTON_CLASS} flex w-11 items-center justify-center bg-[#34583d] text-white disabled:cursor-not-allowed disabled:bg-[#64755c]`}
            >
              <Icon name="arrow" />
            </button>
          </div>
        </div>
        <p role="status" className="mt-3 text-center text-xs text-[#617056]">
          {branchStorageError
            ? 'Storage unavailable · Branch stays in this session'
            : sideThread.messages.length
              ? 'Saved locally · Close and reopen anytime'
              : 'Your branch saves when you send a prompt'}
        </p>
        <p className="mt-1 text-center text-xs text-[#617056]">
          Simulated AI responses · No cloud sync
        </p>
      </form>
    </aside>
  )
}
