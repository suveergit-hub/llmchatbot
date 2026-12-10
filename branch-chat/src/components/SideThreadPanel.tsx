import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import {
  BUTTON_CLASS,
  type Attachment,
  type ModelProvider,
  type OpenRouterModelOption,
  type SideThread,
} from '../types/chat'
import { ACCEPTED_FILE_TYPES } from '../utils/attachments'
import { splitMarkdownBlocks } from '../utils/markdown'
import { formatModelLabel } from '../utils/models'
import { loadFromStorage, saveToStorage } from '../utils/storage'
import { formatRelativeTime } from '../utils/time'
import { MessageAttachmentsView, PendingAttachmentsBar } from './AttachmentList'
import { Icon } from './Icon'
import { MarkdownBlockView } from './MarkdownBlocks'
import { ModelPickerDropdown } from './ModelPickerDropdown'

const DEFAULT_PANEL_WIDTH = 440
const MIN_PANEL_WIDTH = 320
const MAX_PANEL_WIDTH = 920

interface SideThreadPanelProps {
  sideThread: SideThread
  model: ModelProvider
  availableModels?: OpenRouterModelOption[]
  sideInput: string
  attachments?: Attachment[]
  now: number
  branchStorageError: boolean
  maximized: boolean
  streamingMessageId?: number | null
  composeRef: RefObject<HTMLTextAreaElement | null>
  endRef: RefObject<HTMLDivElement | null>
  themeToggle: ReactNode
  onInputChange: (value: string) => void
  onAddFiles?: (files: FileList | File[]) => void
  onRemoveAttachment?: (id: string) => void
  onSend: () => void
  onStop?: () => void
  onChangeModel: (model: ModelProvider) => void
  onToggleContext: () => void
  onToggleMaximize: () => void
  onHide: () => void
  onDeleteThread: (threadId: number) => void
  onClose: () => void
}

export function SideThreadPanel({
  sideThread,
  model,
  availableModels = [],
  sideInput,
  attachments = [],
  now,
  branchStorageError,
  maximized,
  streamingMessageId = null,
  composeRef,
  endRef,
  themeToggle,
  onInputChange,
  onAddFiles,
  onRemoveAttachment,
  onSend,
  onStop,
  onChangeModel,
  onToggleContext,
  onToggleMaximize,
  onHide,
  onDeleteThread,
  onClose,
}: SideThreadPanelProps) {
  const [modelMenuOpen, setModelMenuOpen] = useState(false)
  const [panelWidth, setPanelWidth] = useState(() =>
    Math.min(MAX_PANEL_WIDTH, Math.max(MIN_PANEL_WIDTH, loadFromStorage('thread-side-width', DEFAULT_PANEL_WIDTH))),
  )
  const modelMenuRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const stopDragRef = useRef<(() => void) | null>(null)
  const threadModel = sideThread.model ?? model
  const includeMainContext = sideThread.includeMainContext ?? true

  useEffect(() => {
    saveToStorage('thread-side-width', panelWidth)
  }, [panelWidth])

  useEffect(() => {
    return () => stopDragRef.current?.()
  }, [])

  function startResize(e: ReactPointerEvent<HTMLDivElement>) {
    if (maximized) return
    e.preventDefault()
    const startX = e.clientX
    const startWidth = panelWidth
    const maxAllowed = Math.max(MIN_PANEL_WIDTH + 80, Math.min(MAX_PANEL_WIDTH, window.innerWidth - 320))

    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'

    const onMove = (moveEvent: PointerEvent) => {
      const nextWidth = startWidth + (startX - moveEvent.clientX)
      setPanelWidth(Math.min(maxAllowed, Math.max(MIN_PANEL_WIDTH, nextWidth)))
    }

    const stop = () => {
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', stop)
      stopDragRef.current = null
    }

    stopDragRef.current = stop
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', stop)
  }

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

  useEffect(() => {
    const el = composeRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`
  }, [composeRef, sideInput])

  return (
    <aside
      aria-label="Branch conversation"
      style={maximized ? undefined : ({ '--side-panel-width': `${panelWidth}px` } as CSSProperties)}
      className={`relative flex min-w-0 flex-1 flex-col bg-indigo-50/40 dark:bg-[rgba(255,255,255,0.03)] ${
        maximized
          ? ''
          : 'border-l border-indigo-700/20 dark:border-[rgba(166,183,255,0.28)] md:w-[var(--side-panel-width)] md:max-w-[70%] md:flex-none'
      }`}
      onKeyDown={e => {
        if (e.key === 'Escape' && !modelMenuOpen) {
          e.stopPropagation()
          if (maximized) onToggleMaximize()
          else onClose()
        }
      }}
    >
      {!maximized && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize branch panel"
          aria-valuemin={MIN_PANEL_WIDTH}
          aria-valuemax={MAX_PANEL_WIDTH}
          aria-valuenow={panelWidth}
          tabIndex={0}
          title="Drag to resize · Double-click to reset"
          onPointerDown={startResize}
          onDoubleClick={() => setPanelWidth(DEFAULT_PANEL_WIDTH)}
          onKeyDown={e => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault()
              setPanelWidth(prev => Math.min(MAX_PANEL_WIDTH, prev + 24))
            } else if (e.key === 'ArrowRight') {
              e.preventDefault()
              setPanelWidth(prev => Math.max(MIN_PANEL_WIDTH, prev - 24))
            }
          }}
          className="group absolute inset-y-0 -left-1 z-20 hidden w-2.5 cursor-col-resize items-center justify-center focus-visible:outline-none md:flex"
        >
          <span className="h-12 w-0.5 rounded-full bg-transparent transition-colors group-hover:bg-indigo-500/50 group-focus-visible:bg-indigo-500 dark:group-hover:bg-[rgba(166,183,255,0.5)]" />
        </div>
      )}

      <header className="border-b border-indigo-700/10 px-5 py-3.5 dark:border-[rgba(166,183,255,0.14)]">
        <div className="flex items-center gap-1.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600/10 text-indigo-700 dark:bg-[rgba(166,183,255,0.12)] dark:text-[rgb(166,183,255)]">
            <Icon name="branch" />
          </span>
          <div className="min-w-0 flex-1 pl-0.5">
            <h2 className="truncate text-sm font-semibold">
              {sideThread.messages[0]?.text ||
                sideThread.messages[0]?.attachments?.[0]?.name ||
                'Side thread'}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {sideThread.messages.length
                ? branchStorageError
                  ? 'Session only · Storage unavailable'
                  : 'Autosaved on this device'
                : `A new direction · ${formatModelLabel(threadModel, availableModels)}`}
            </p>
          </div>
          <div className="md:hidden">{themeToggle}</div>
          <button
            type="button"
            aria-label={maximized ? 'Restore main chat' : 'Maximize branch pane'}
            aria-pressed={maximized}
            title={maximized ? 'Show main chat (Esc)' : 'Maximize branch pane'}
            onClick={onToggleMaximize}
            className={`${BUTTON_CLASS} hidden px-2.5 text-zinc-600 dark:text-zinc-400 md:inline-flex md:items-center md:justify-center`}
          >
            <Icon name={maximized ? 'collapse' : 'expand'} />
          </button>
          <button
            type="button"
            aria-label="Hide branch panel"
            title="Hide branch panel"
            onClick={onHide}
            className={`${BUTTON_CLASS} hidden px-2.5 text-zinc-600 dark:text-zinc-400 md:inline-flex md:items-center md:justify-center`}
          >
            <Icon name="panel" className="rotate-180" />
          </button>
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
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[11px] font-medium text-indigo-700/80 dark:text-[rgba(166,183,255,0.8)]">
            {sideThread.paragraph !== undefined
              ? `BRANCHED FROM "${sideThread.quote.split(/\s+/).slice(0, 4).join(' ')}..."`
              : 'BRANCHED FROM MAIN CHAT'}
          </span>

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
      </header>

      <div aria-live="polite" className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
        <div className={maximized ? 'mx-auto w-full max-w-3xl space-y-7' : 'space-y-7'}>
        <details className="border-l-2 border-indigo-700/25 pl-3.5 dark:border-[rgba(166,183,255,0.25)]">
          <summary className="cursor-pointer rounded py-0.5 text-sm leading-[1.5] text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:text-zinc-400">
            <span className="line-clamp-2">{sideThread.quote.split('\n')[0]}</span>
            <span className="mt-1 block text-[11px] text-zinc-400 dark:text-zinc-500">
              Original context
            </span>
          </summary>
          <p className="mt-2 whitespace-pre-line text-sm leading-[1.55] text-zinc-600 dark:text-zinc-300">
            {sideThread.quote}
          </p>
        </details>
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
          if (message.role === 'user') {
            return (
              <article key={message.id} className="ml-auto w-fit max-w-[85%] sm:max-w-[600px]">
                <div className="space-y-2 rounded-2xl rounded-tr-sm bg-[#eef1e8] px-4 py-2 text-[15px] leading-[1.4]">
                  <MessageAttachmentsView attachments={message.attachments} />
                  {message.text && (
                    <div className="whitespace-pre-wrap break-words">{message.text}</div>
                  )}
                </div>
                {timeLabel && (
                  <p className="mt-1 text-right text-[11px] text-[#7a8672]">{timeLabel}</p>
                )}
              </article>
            )
          }

          const isStreaming = streamingMessageId === message.id
          return (
            <article key={message.id}>
              <div className="mb-2 flex items-center justify-between gap-2 text-sm font-semibold">
                <span className="flex items-center gap-2">
                  Arbor
                  <span className="font-normal text-[#738068]">
                    with {formatModelLabel(threadModel, availableModels)}
                  </span>
                </span>
                {timeLabel && !isStreaming && (
                  <span className="font-normal text-[11px] text-[#7a8672]">{timeLabel}</span>
                )}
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
                  <MarkdownBlockView key={index} block={block} search="" />
                ))}
              </div>
            </article>
          )
        })}
        <div ref={endRef} />
        </div>
      </div>

      <form
        onSubmit={e => {
          e.preventDefault()
          if (streamingMessageId === null) onSend()
        }}
        className="border-t border-indigo-700/10 p-3 dark:border-[rgba(166,183,255,0.14)]"
      >
        <div className={maximized ? 'mx-auto w-full max-w-3xl' : ''}>
        <div
          onDragOver={e => {
            if (onAddFiles && e.dataTransfer.types.includes('Files')) {
              e.preventDefault()
            }
          }}
          onDrop={e => {
            if (!onAddFiles || !e.dataTransfer.files?.length) return
            e.preventDefault()
            onAddFiles(e.dataTransfer.files)
          }}
          className="rounded-[26px] border border-[#cfdcc3] bg-white px-2.5 py-1.5 shadow-sm"
        >
          <PendingAttachmentsBar attachments={attachments} onRemove={onRemoveAttachment} />

          <div className="flex items-center gap-1.5">
            {onAddFiles && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={ACCEPTED_FILE_TYPES}
                  className="hidden"
                  onChange={e => {
                    if (e.target.files?.length) onAddFiles(e.target.files)
                    e.target.value = ''
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach pictures or documents to branch"
                  title="Attach pictures, PDFs, or text files"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#5c6854] transition-colors hover:bg-[#f1f4ed] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                >
                  <Icon name="paperclip" className="h-4 w-4" />
                </button>
              </>
            )}

            <textarea
              ref={composeRef}
              aria-label="Message in side thread"
              placeholder="Explore this direction..."
              value={sideInput}
              onChange={e => onInputChange(e.target.value)}
              onPaste={e => {
                if (!onAddFiles) return
                const imageFiles = Array.from(e.clipboardData.files).filter(f =>
                  f.type.startsWith('image/'),
                )
                if (imageFiles.length > 0) {
                  e.preventDefault()
                  onAddFiles(imageFiles)
                }
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  if (streamingMessageId === null) onSend()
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
              className="flex h-8 max-w-[150px] cursor-pointer items-center gap-1 rounded-full px-2 text-xs font-medium text-zinc-600 transition-colors dark:text-zinc-300"
            >
              <span className="truncate">{formatModelLabel(threadModel, availableModels)}</span>
              <Icon name="chevron" className="h-3 w-3 shrink-0 rotate-90" />
            </button>
            {modelMenuOpen && (
              <ModelPickerDropdown
                model={threadModel}
                availableModels={availableModels}
                onSelectModel={nextModel => {
                  onChangeModel(nextModel)
                  setModelMenuOpen(false)
                }}
              />
            )}
          </div>

          {streamingMessageId !== null && onStop ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop branch generation"
              title="Stop generating"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#34583d] text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <Icon name="stop" className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="submit"
              aria-label="Send branch message"
              disabled={!sideInput.trim() && attachments.length === 0}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#34583d] text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:cursor-not-allowed disabled:bg-[#64755c]"
            >
              <Icon name="arrow" className="h-4 w-4" />
            </button>
          )}
          </div>
        </div>
        <p role="status" className="mt-2 text-center text-[11px] text-[#617056]">
          {branchStorageError
            ? 'Storage unavailable · Branch stays in this session'
            : sideThread.messages.length
              ? 'Saved locally · Close and reopen anytime'
              : 'Your branch saves when you send a prompt'}
        </p>
        </div>
      </form>
    </aside>
  )
}
