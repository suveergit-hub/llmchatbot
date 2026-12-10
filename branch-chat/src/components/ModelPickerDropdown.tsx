import { useState } from 'react'
import {
  EFFORT_LEVELS,
  MODELS,
  type EffortLevel,
  type ModelProvider,
  type OpenRouterModelOption,
} from '../types/chat'
import { formatContextLength, formatModelLabel, formatTokenPrice } from '../utils/models'
import { Icon } from './Icon'

interface ModelPickerDropdownProps {
  model: ModelProvider
  availableModels: OpenRouterModelOption[]
  effort?: EffortLevel
  onSelectModel: (model: ModelProvider) => void
  onSelectEffort?: (effort: EffortLevel) => void
}

const MAX_VISIBLE_MODELS = 60

export function ModelPickerDropdown({
  model,
  availableModels,
  effort,
  onSelectModel,
  onSelectEffort,
}: ModelPickerDropdownProps) {
  const [query, setQuery] = useState('')
  const [freeOnly, setFreeOnly] = useState(false)

  const normalizedQuery = query.trim().toLowerCase()
  const filteredModels = availableModels.filter(item => {
    if (freeOnly && !item.isFree) return false
    if (!normalizedQuery) return true
    return (
      item.name.toLowerCase().includes(normalizedQuery) ||
      item.id.toLowerCase().includes(normalizedQuery)
    )
  })
  const visibleModels = normalizedQuery ? filteredModels : filteredModels.slice(0, MAX_VISIBLE_MODELS)

  return (
    <div className="absolute bottom-12 right-0 z-30 w-72 rounded-2xl border border-black/10 bg-white p-2.5 shadow-xl sm:w-80 dark:border-white/15 dark:bg-zinc-900">
      <p className="px-1 pb-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
        Quick presets
      </p>
      <div className="grid grid-cols-2 gap-1">
        {MODELS.map(preset => {
          const active = model === preset
          return (
            <button
              key={preset}
              type="button"
              onClick={() => onSelectModel(preset)}
              className={`flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-indigo-500/40 bg-indigo-600/10 text-indigo-700 dark:border-[rgba(166,183,255,0.35)] dark:bg-[rgba(166,183,255,0.16)] dark:text-[rgb(166,183,255)]'
                  : 'border-black/10 text-zinc-700 dark:border-white/10 dark:text-zinc-200'
              }`}
            >
              <span>{preset}</span>
              {active && <Icon name="check" className="h-3.5 w-3.5" />}
            </button>
          )
        })}
      </div>

      {availableModels.length > 0 && (
        <div className="mt-2.5 border-t border-black/10 pt-2.5 dark:border-white/10">
          <div className="mb-2 flex items-center gap-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-black/10 px-2 py-1 dark:border-white/15">
              <Icon name="search" className="h-3.5 w-3.5 shrink-0 opacity-60" />
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={`Search ${availableModels.length} models…`}
                aria-label="Search OpenRouter models"
                className="min-w-0 flex-1 bg-transparent text-xs outline-none"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear model search"
                  onClick={() => setQuery('')}
                  className="cursor-pointer opacity-60 hover:opacity-100"
                >
                  <Icon name="close" className="h-3 w-3" />
                </button>
              )}
            </div>
            <button
              type="button"
              aria-pressed={freeOnly}
              onClick={() => setFreeOnly(prev => !prev)}
              className={`shrink-0 cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                freeOnly
                  ? 'border-indigo-500/40 text-indigo-700 dark:border-[rgba(166,183,255,0.35)] dark:text-[rgb(166,183,255)]'
                  : 'border-black/10 text-zinc-500 dark:border-white/15 dark:text-zinc-400'
              }`}
            >
              Free
            </button>
          </div>

          <div className="max-h-48 space-y-0.5 overflow-y-auto pr-0.5">
            {visibleModels.length === 0 ? (
              <p className="px-2 py-3 text-center text-xs text-zinc-400 dark:text-zinc-500">
                No matching OpenRouter models
              </p>
            ) : (
              visibleModels.map(item => {
                const active = model === item.id
                const label = formatModelLabel(item.id, [item])
                const ctx = formatContextLength(item.contextLength)
                const priceTag = item.isFree
                  ? 'Free'
                  : `${formatTokenPrice(item.promptPerMillion)}/${formatTokenPrice(item.completionPerMillion)}`

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectModel(item.id)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${
                      active
                        ? 'bg-indigo-600/10 text-indigo-700 dark:bg-[rgba(166,183,255,0.16)] dark:text-[rgb(166,183,255)]'
                        : 'text-zinc-800 dark:text-zinc-100'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-medium">{label}</span>
                        {active && <Icon name="check" className="h-3 w-3 shrink-0" />}
                      </div>
                      <span className="block truncate text-[10px] opacity-60">{item.id}</span>
                    </div>
                    <div className="shrink-0 text-right text-[10px] leading-tight opacity-75">
                      <span
                        className={`block font-medium ${
                          item.isFree ? 'text-indigo-600 dark:text-[rgb(166,183,255)]' : ''
                        }`}
                      >
                        {priceTag}
                      </span>
                      {ctx && <span className="block opacity-75">{ctx} ctx</span>}
                    </div>
                  </button>
                )
              })
            )}
            {!normalizedQuery && filteredModels.length > MAX_VISIBLE_MODELS && (
              <p className="px-2 py-1.5 text-center text-[10px] text-zinc-400 dark:text-zinc-500">
                Showing {MAX_VISIBLE_MODELS} of {filteredModels.length} — type to search all
              </p>
            )}
          </div>
        </div>
      )}

      {onSelectEffort && effort && (
        <div className="mt-2.5 border-t border-black/10 pt-2 dark:border-white/10">
          <p className="px-1 pb-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            Reasoning effort
          </p>
          <div className="grid grid-cols-4 gap-1">
            {EFFORT_LEVELS.map(level => (
              <button
                key={level}
                type="button"
                onClick={() => onSelectEffort(level)}
                className={`cursor-pointer rounded-md px-1.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                  effort === level
                    ? 'bg-indigo-600 text-zinc-50 dark:bg-indigo-400 dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
