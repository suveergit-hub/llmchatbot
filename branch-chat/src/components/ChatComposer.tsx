import type { RefObject } from 'react'
import { BUTTON_CLASS, MODELS, type ModelProvider } from '../types/chat'
import { Icon, type IconName } from './Icon'

interface ChatComposerProps {
  input: string
  model: ModelProvider
  modelOpen: boolean
  placeholder?: string
  composeRef: RefObject<HTMLTextAreaElement | null>
  modelPickerRef: RefObject<HTMLDivElement | null>
  leftIcon: IconName
  leftLabel: string
  leftTitle: string
  onLeftClick: () => void
  onInputChange: (value: string) => void
  onSend: () => void
  onToggleModelOpen: () => void
  onSelectModel: (model: ModelProvider) => void
}

export function ChatComposer({
  input,
  model,
  modelOpen,
  placeholder = 'Ask Panda...',
  composeRef,
  modelPickerRef,
  leftIcon,
  leftLabel,
  leftTitle,
  onLeftClick,
  onInputChange,
  onSend,
  onToggleModelOpen,
  onSelectModel,
}: ChatComposerProps) {
  return (
    <div className="flex items-center gap-2 rounded-[28px] border border-[#d9dfd1] bg-white px-2.5 py-1.5 shadow-[0_3px_16px_0_#344b3010]">
      <button
        type="button"
        onClick={onLeftClick}
        aria-label={leftLabel}
        title={leftTitle}
        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#5c6854] transition-colors hover:bg-[#f1f4ed] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
      >
        <Icon name={leftIcon} className="h-4 w-4" />
      </button>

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
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            onSend()
          }
        }}
        className="max-h-32 min-w-0 flex-1 resize-none py-1.5 text-sm leading-5 outline-none placeholder:text-[#77806f]"
      />

      <div ref={modelPickerRef} className="relative shrink-0">
        <button
          type="button"
          aria-expanded={modelOpen}
          onClick={onToggleModelOpen}
          className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors hover:bg-[#f1f4ed] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
        >
          <span>{model}</span>
          <Icon name="chevron" className="h-3 w-3 rotate-90" />
        </button>
        {modelOpen && (
          <div className="absolute bottom-12 right-0 z-20 w-52 rounded-xl border border-[#dbe3d3] bg-white p-2 shadow-lg">
            <p className="px-3 py-2 text-xs text-[#68745c]">Choose your thinking partner</p>
            {MODELS.map(m => (
              <button
                key={m}
                type="button"
                onClick={() => onSelectModel(m)}
                className={`${BUTTON_CLASS} flex w-full items-center justify-between px-3 text-sm hover:bg-[#edf3e6]`}
              >
                {m}
                {model === m && <Icon name="check" />}
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onSend}
        disabled={!input.trim()}
        aria-label="Send message"
        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#34583d] text-white transition-colors hover:bg-[#25432d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:cursor-not-allowed disabled:bg-[#dce6d3] disabled:text-[#526845]"
      >
        <Icon name="arrow" className="h-4 w-4" />
      </button>
    </div>
  )
}
