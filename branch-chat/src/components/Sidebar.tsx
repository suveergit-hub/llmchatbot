import type { RefObject } from 'react'
import { BUTTON_CLASS, type SideThread } from '../types/chat'
import { Icon } from './Icon'

interface SidebarProps {
  open: boolean
  chats: string[]
  activeChat: string
  savedThreads: SideThread[]
  activeSideThreadId: number | null
  branchStorageError: boolean
  accountButtonRef: RefObject<HTMLButtonElement | null>
  onClose: () => void
  onGoHome: () => void
  onNewChat: () => void
  onOpenSearch: () => void
  onOpenChat: (title: string) => void
  onReopenSideThread: (thread: SideThread) => void
  onShowHowItWorks: () => void
  onOpenAccount: () => void
}

export function Sidebar({
  open,
  chats,
  activeChat,
  savedThreads,
  activeSideThreadId,
  branchStorageError,
  accountButtonRef,
  onClose,
  onGoHome,
  onNewChat,
  onOpenSearch,
  onOpenChat,
  onReopenSideThread,
  onShowHowItWorks,
  onOpenAccount,
}: SidebarProps) {
  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close sidebar"
          className="fixed inset-0 z-20 bg-black/20 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`${
          open ? 'flex' : 'hidden'
        } fixed inset-y-0 left-0 z-30 w-[264px] shrink-0 flex-col border-r border-[#e2e7df] bg-[#f0f3ed] px-5 py-7 lg:static lg:flex`}
      >
        <a
          href="#"
          aria-label="Panda home"
          className="mb-9 flex items-center gap-2.5 px-2 text-[29px] font-semibold tracking-[-1.5px]"
          onClick={e => {
            e.preventDefault()
            onGoHome()
          }}
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#274f3e] text-[#e5f1d9]">
            <Icon name="branch" className="h-5 w-5" />
          </span>
          panda
          <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#71946b]" />
        </a>

        <button
          type="button"
          onClick={onNewChat}
          className={`${BUTTON_CLASS} flex items-center gap-3 border border-[#d7dfd2] bg-[#fbfcf8] px-4 text-sm font-medium shadow-sm hover:bg-white`}
        >
          <Icon name="plus" />
          New conversation
          <span className="ml-auto text-xs text-slate-600">⌘ K</span>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className={`${BUTTON_CLASS} mt-3 flex items-center gap-3 px-4 text-sm text-[#56635a] hover:bg-[#e4eade]`}
        >
          <Icon name="search" />
          Search conversations
        </button>

        <div className="mb-3 mt-9 px-3 text-xs font-medium tracking-wider text-[#63715f]">
          YOUR CONVERSATIONS
        </div>
        <nav className="space-y-1" aria-label="Conversations">
          {chats.map((chat, i) => (
            <button
              key={chat}
              type="button"
              aria-current={activeChat === chat ? 'page' : undefined}
              onClick={() => onOpenChat(chat)}
              className={`${BUTTON_CLASS} flex w-full items-center gap-2.5 px-3 text-left text-sm ${
                activeChat === chat
                  ? 'bg-[#e0e8da] font-medium text-[#284c36]'
                  : 'text-[#5e685c] hover:bg-[#e5ebdf]'
              }`}
            >
              <Icon name="chat" />
              <span className="min-w-0 truncate">{chat}</span>
              {i === 0 && (
                <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-[#5e8053]" />
              )}
            </button>
          ))}
        </nav>

        {savedThreads.length > 0 && (
          <section className="mt-6 min-h-0 overflow-y-auto" aria-label="Saved branches">
            <div className="mb-2 flex items-center justify-between px-3 text-xs font-medium tracking-wider text-[#596a50]">
              <span>SAVED BRANCHES</span>
              <span>{savedThreads.length}</span>
            </div>
            <nav aria-label="Reopen saved branch" className="max-h-48 space-y-1 overflow-y-auto">
              {savedThreads.map(thread => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => onReopenSideThread(thread)}
                  aria-pressed={activeSideThreadId === thread.id}
                  className={`${BUTTON_CLASS} flex w-full items-center gap-2.5 px-3 py-2 text-left ${
                    activeSideThreadId === thread.id ? 'bg-[#e0e8da]' : 'hover:bg-[#e5ebdf]'
                  }`}
                >
                  <Icon name="branch" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {thread.messages[0]?.text || 'Side thread'}
                    </span>
                    <span className="block truncate text-xs text-[#5b6a53]">
                      {thread.messages.filter(m => m.role === 'user').length} prompts · {thread.chat}
                    </span>
                  </span>
                </button>
              ))}
            </nav>
            <p className="px-3 py-2 text-xs text-[#596a50]" role="status">
              {branchStorageError ? 'Storage unavailable · session only' : 'Saved on this device'}
            </p>
          </section>
        )}

        <div className="mt-auto">
          <div className="mb-5 rounded-xl border border-[#d9e2d2] bg-[#e9eee2] p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium">
              <Icon name="branch" />
              Room for every thought.
            </div>
            <p className="text-sm leading-6 text-[#5d6956]">
              Branch out without losing
              <br />
              your train of thought.
            </p>
            <button
              type="button"
              onClick={onShowHowItWorks}
              className={`${BUTTON_CLASS} mt-2 flex items-center gap-2 text-sm font-medium text-[#3c5b37]`}
            >
              See how it works <span>↗</span>
            </button>
          </div>
          <button
            ref={accountButtonRef}
            type="button"
            onClick={onOpenAccount}
            className={`${BUTTON_CLASS} flex w-full items-center gap-3 border-t border-[#dce2d7] pt-4 text-left`}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#d9e0cf] text-sm font-medium">
              AK
            </span>
            <span className="flex-1">
              <span className="block text-sm font-medium">Alex Kim</span>
              <span className="text-xs text-[#64705f]">Personal workspace</span>
            </span>
            <Icon name="settings" />
          </button>
        </div>
      </aside>
    </>
  )
}
