import { useRef, type RefObject } from 'react'
import type {
  Attachment,
  EffortLevel,
  ModelProvider,
  OpenRouterModelOption,
} from '../types/chat'
import { ACCEPTED_FILE_TYPES } from '../utils/attachments'
import { formatModelLabel } from '../utils/models'
import { PendingAttachmentsBar } from './AttachmentList'
import { Icon, type IconName } from './Icon'
import { ModelPickerDropdown } from './ModelPickerDropdown'

interface ChatComposerProps {
  input: string
  model: ModelProvider
  availableModels?: OpenRouterModelOption[]
  effort?: EffortLevel
  attachments?: Attachment[]
  modelOpen: boolean
  isGenerating?: boolean
  placeholder?: string
  composeRef: RefObject<HTMLTextAreaElement | null>
  modelPickerRef: RefObject<HTMLDivElement | null>
  leftIcon: IconName
  leftLabel: string
  leftTitle: string
  onLeftClick: () => void
  onInputChange: (value: string) => void
  onAddFiles?: (files: FileList | File[]) => void
  onRemoveAttachment?: (id: string) => void
  onSend: () => void
  onStop?: () => void
  onToggleModelOpen: () => void
  onSelectModel: (model: ModelProvider) => void
  onSelectEffort?: (effort: EffortLevel) => void
}

export function ChatComposer({
  input,
  model,
  availableModels = [],
  effort = 'auto',
  attachments = [],
  modelOpen,
  isGenerating = false,
  placeholder = 'Ask Arbor...',
  composeRef,
  modelPickerRef,
  leftIcon,
  leftLabel,
  leftTitle,
  onLeftClick,
  onInputChange,
  onAddFiles,
  onRemoveAttachment,
  onSend,
  onStop,
  onToggleModelOpen,
  onSelectModel,
  onSelectEffort,
}: ChatComposerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  return (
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
      className="rounded-[28px] border border-[#d9dfd1] bg-white px-2.5 py-1.5 shadow-[0_3px_16px_0_#344b3010]"
    >
      <PendingAttachmentsBar attachments={attachments} onRemove={onRemoveAttachment} />

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onLeftClick}
          aria-label={leftLabel}
          title={leftTitle}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#5c6854] transition-colors hover:bg-[#f1f4ed] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
        >
          <Icon name={leftIcon} className="h-4 w-4" />
        </button>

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
              aria-label="Attach pictures or documents"
              title="Attach pictures, PDFs, or text files"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#5c6854] transition-colors hover:bg-[#f1f4ed] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <Icon name="paperclip" className="h-4 w-4" />
            </button>
          </>
        )}

        <textarea
          ref={composeRef}
          aria-label="Message"
          placeholder={placeholder}
          rows={1}
          value={input}
          onChange={e => {
            onInputChange(e.target.value)
            e.target.style.height = 'auto'
            e.target.style.height = `${Math.min(e.target.scrollHeight, 128)}px`
          }}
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
              if (!isGenerating) onSend()
            }
          }}
          className="max-h-32 min-w-0 flex-1 resize-none py-1.5 text-sm leading-5 outline-none placeholder:text-[#77806f]"
        />

      <div ref={modelPickerRef} className="relative shrink-0">
        <button
          type="button"
          aria-expanded={modelOpen}
          onClick={onToggleModelOpen}
          className="flex h-9 max-w-[180px] cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors hover:bg-[#f1f4ed] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
        >
          <span className="truncate">
            {formatModelLabel(model, availableModels)}
            {effort !== 'auto' ? ` · ${effort}` : ''}
          </span>
          <Icon name="chevron" className="h-3 w-3 shrink-0 rotate-90" />
        </button>
        {modelOpen && (
          <ModelPickerDropdown
            model={model}
            availableModels={availableModels}
            effort={effort}
            onSelectModel={onSelectModel}
            onSelectEffort={onSelectEffort}
          />
        )}
      </div>

      {isGenerating && onStop ? (
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop generating"
          title="Stop generating"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#34583d] text-white transition-colors hover:bg-[#25432d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
        >
          <Icon name="stop" className="h-4 w-4" />
        </button>
      ) : (
        <button
          type="button"
          onClick={onSend}
          disabled={!input.trim() && attachments.length === 0}
          aria-label="Send message"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#34583d] text-white transition-colors hover:bg-[#25432d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:cursor-not-allowed disabled:bg-[#dce6d3] disabled:text-[#526845]"
        >
          <Icon name="arrow" className="h-4 w-4" />
        </button>
      )}
      </div>
    </div>
  )
}
