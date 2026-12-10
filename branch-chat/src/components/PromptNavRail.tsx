import { useRef, useState } from 'react'
import type { Message } from '../types/chat'

interface PromptNavRailProps {
  prompts: Message[]
  activePromptId: number | null
  onJump: (messageId: number) => void
}

interface HoveredPrompt {
  index: number
  label: string
  top: number
}

function getPromptPreview(message: Message): string {
  const trimmed = message.text.trim()
  if (trimmed) return trimmed
  if (message.attachments?.length) {
    return message.attachments.map(a => a.name).join(', ')
  }
  return 'Prompt'
}

export function PromptNavRail({ prompts, activePromptId, onJump }: PromptNavRailProps) {
  const navRef = useRef<HTMLElement>(null)
  const [hovered, setHovered] = useState<HoveredPrompt | null>(null)

  if (prompts.length === 0) return null

  return (
    <nav
      ref={navRef}
      aria-label="Jump to prompt"
      onPointerLeave={() => setHovered(null)}
      className="pointer-events-auto absolute right-3 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-center sm:flex"
    >
      {hovered && (
        <div
          style={{ top: hovered.top }}
          className="pointer-events-none absolute right-full mr-2.5 w-56 -translate-y-1/2 rounded-xl border border-black/10 bg-white/95 px-3 py-2 text-xs text-zinc-800 shadow-lg backdrop-blur-sm dark:border-white/15 dark:bg-zinc-900/95 dark:text-zinc-100"
        >
          <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
            Prompt {hovered.index + 1} of {prompts.length}
          </span>
          <p className="line-clamp-2 break-words leading-snug">{hovered.label}</p>
        </div>
      )}

      <div className="flex max-h-[55vh] flex-col items-center overflow-y-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {prompts.map((prompt, index) => {
          const isActive = activePromptId === prompt.id
          const preview = getPromptPreview(prompt)

          const showTooltipFor = (el: HTMLButtonElement) => {
            const navRect = navRef.current?.getBoundingClientRect()
            const btnRect = el.getBoundingClientRect()
            if (!navRect) return
            setHovered({
              index,
              label: preview,
              top: btnRect.top - navRect.top + btnRect.height / 2,
            })
          }

          return (
            <button
              key={prompt.id}
              type="button"
              aria-label={`Jump to prompt ${index + 1}: ${preview.slice(0, 60)}`}
              aria-current={isActive ? 'location' : undefined}
              onPointerEnter={e => showTooltipFor(e.currentTarget)}
              onFocus={e => showTooltipFor(e.currentTarget)}
              onBlur={() => setHovered(null)}
              onClick={() => onJump(prompt.id)}
              className="flex cursor-pointer items-center justify-center rounded-full px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <span
                className={`block rounded-full transition-all ${
                  isActive
                    ? 'h-2.5 w-2.5 bg-indigo-600 shadow-sm dark:bg-zinc-100'
                    : 'h-2 w-2 bg-zinc-400/50 hover:bg-zinc-600/80 dark:bg-white/20 dark:hover:bg-white/55'
                }`}
              />
            </button>
          )
        })}
      </div>
    </nav>
  )
}
