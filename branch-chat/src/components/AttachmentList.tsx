import type { Attachment } from '../types/chat'
import { formatFileSize } from '../utils/attachments'
import { Icon } from './Icon'

export function PendingAttachmentsBar({
  attachments,
  onRemove,
}: {
  attachments: Attachment[]
  onRemove?: (id: string) => void
}) {
  if (attachments.length === 0) return null

  return (
    <div className="mb-1.5 flex flex-wrap gap-2 px-1.5 pt-1">
      {attachments.map(att =>
        att.kind === 'image' ? (
          <div
            key={att.id}
            className="group relative h-14 w-14 overflow-hidden rounded-xl border border-black/10 dark:border-white/10"
          >
            <img src={att.data} alt={att.name} className="h-full w-full object-cover" />
            {onRemove && (
              <button
                type="button"
                aria-label={`Remove ${att.name}`}
                onClick={() => onRemove(att.id)}
                className="absolute right-1 top-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-zinc-900/80 text-zinc-100 transition-opacity hover:bg-zinc-900"
              >
                <Icon name="close" className="h-3 w-3" />
              </button>
            )}
          </div>
        ) : (
          <div
            key={att.id}
            className="flex items-center gap-1.5 rounded-xl border border-black/10 bg-black/[0.03] py-1 pl-2.5 pr-1.5 text-xs text-zinc-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200"
          >
            <Icon name="file" className="h-3.5 w-3.5 opacity-75" />
            <span className="max-w-[140px] truncate font-medium">{att.name}</span>
            <span className="text-[11px] opacity-60">{formatFileSize(att.size)}</span>
            {onRemove && (
              <button
                type="button"
                aria-label={`Remove ${att.name}`}
                onClick={() => onRemove(att.id)}
                className="ml-0.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-black/10 dark:text-zinc-400 dark:hover:bg-white/10"
              >
                <Icon name="close" className="h-3 w-3" />
              </button>
            )}
          </div>
        ),
      )}
    </div>
  )
}

export function MessageAttachmentsView({ attachments }: { attachments?: Attachment[] }) {
  if (!attachments || attachments.length === 0) return null

  return (
    <div className="flex flex-wrap gap-2">
      {attachments.map(att =>
        att.kind === 'image' ? (
          <a
            key={att.id}
            href={att.data}
            target="_blank"
            rel="noopener noreferrer"
            title={att.name}
            className="block overflow-hidden rounded-xl border border-black/10 dark:border-white/10"
          >
            <img src={att.data} alt={att.name} className="max-h-56 max-w-full object-contain" />
          </a>
        ) : (
          <div
            key={att.id}
            className="flex items-center gap-2 rounded-xl border border-black/10 bg-black/[0.04] px-2.5 py-1.5 text-xs dark:border-white/15 dark:bg-white/[0.06]"
          >
            <Icon name="file" className="h-3.5 w-3.5 opacity-75" />
            <span className="max-w-[180px] truncate font-medium">{att.name}</span>
            <span className="text-[11px] opacity-60">{formatFileSize(att.size)}</span>
          </div>
        ),
      )}
    </div>
  )
}
