import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Chat, SideThread } from '../types/chat'
import { Icon } from './Icon'

interface SidebarProps {
  open: boolean
  desktopOpen: boolean
  chats: Chat[]
  activeChatId: string
  savedThreads: SideThread[]
  activeSideThreadId: number | null
  branchStorageError: boolean
  accountButtonRef: RefObject<HTMLButtonElement | null>
  themeToggle: ReactNode
  onClose: () => void
  onHideDesktop: () => void
  onGoHome: () => void
  onNewChat: () => void
  onOpenSearch: () => void
  onEnterFocusMode: () => void
  onOpenChat: (chatId: string) => void
  onTogglePinChat: (chatId: string) => void
  onRenameChat: (chatId: string, newTitle: string) => void
  onDeleteChat: (chatId: string) => void
  onReopenSideThread: (thread: SideThread) => void
  onOpenAccount: () => void
}

const SIDEBAR_ITEM =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700'

const SIDEBAR_ICON_BTN =
  'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700'

export function Sidebar({
  open,
  desktopOpen,
  chats,
  activeChatId,
  savedThreads,
  activeSideThreadId,
  branchStorageError,
  accountButtonRef,
  themeToggle,
  onClose,
  onHideDesktop,
  onGoHome,
  onNewChat,
  onOpenSearch,
  onEnterFocusMode,
  onOpenChat,
  onTogglePinChat,
  onRenameChat,
  onDeleteChat,
  onReopenSideThread,
  onOpenAccount,
}: SidebarProps) {
  const [menuState, setMenuState] = useState<{ chatId: string; x: number; y: number } | null>(null)
  const [editingChatId, setEditingChatId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [savedBranchesOpen, setSavedBranchesOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // Close the chat options menu when clicking outside or pressing Escape
  useEffect(() => {
    if (!menuState) return
    const dismiss = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuState(null)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuState(null)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [menuState])

  function startRename(chat: Chat) {
    setMenuState(null)
    setEditingChatId(chat.id)
    setEditingTitle(chat.title)
  }

  function saveRename(chatId: string) {
    if (editingTitle.trim()) {
      onRenameChat(chatId, editingTitle.trim())
    }
    setEditingChatId(null)
    setEditingTitle('')
  }

  function openMenu(chatId: string, buttonEl: HTMLButtonElement) {
    if (menuState?.chatId === chatId) {
      setMenuState(null)
      return
    }
    const rect = buttonEl.getBoundingClientRect()
    const x = Math.min(rect.left, window.innerWidth - 160)
    const y = rect.bottom + 130 < window.innerHeight ? rect.bottom + 4 : rect.top - 128
    setMenuState({ chatId, x, y })
  }

  function renderChatRow(chat: Chat) {
    const isActive = activeChatId === chat.id
    const isMenuOpen = menuState?.chatId === chat.id

    if (editingChatId === chat.id) {
      return (
        <form
          key={chat.id}
          onSubmit={e => {
            e.preventDefault()
            saveRename(chat.id)
          }}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1"
        >
          <input
            autoFocus
            aria-label="Rename conversation"
            value={editingTitle}
            onChange={e => setEditingTitle(e.target.value)}
            onBlur={() => saveRename(chat.id)}
            onKeyDown={e => {
              if (e.key === 'Escape') {
                setEditingChatId(null)
                setEditingTitle('')
              }
            }}
            className="min-w-0 flex-1 rounded border border-emerald-600/50 bg-transparent px-1.5 py-1 text-sm outline-none"
          />
        </form>
      )
    }

    return (
      <div key={chat.id} className="group relative flex items-center">
        <button
          type="button"
          aria-current={isActive ? 'page' : undefined}
          onClick={() => onOpenChat(chat.id)}
          className={`${SIDEBAR_ITEM} pr-8 ${
            isActive ? 'font-medium' : 'text-zinc-600 dark:text-zinc-400'
          }`}
        >
          <span className="min-w-0 flex-1 truncate">{chat.title}</span>
          {chat.pinned && <Icon name="pin" className="h-3 w-3 shrink-0 opacity-60" />}
        </button>

        <button
          type="button"
          aria-label={`Options for ${chat.title}`}
          aria-expanded={isMenuOpen}
          onClick={e => openMenu(chat.id, e.currentTarget)}
          className={`absolute right-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-zinc-500 transition-opacity focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:text-zinc-400 ${
            isMenuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          <Icon name="more" className="h-3.5 w-3.5" />
        </button>
      </div>
    )
  }

  const pinnedChats = chats.filter(c => c.pinned)
  const regularChats = chats.filter(c => !c.pinned)
  const menuChat = menuState ? chats.find(c => c.id === menuState.chatId) : null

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
        } fixed inset-y-0 left-0 z-30 w-[272px] shrink-0 flex-col border-r border-[#e2e7df] px-4 py-6 ${
          desktopOpen ? 'lg:static lg:flex' : 'lg:hidden'
        }`}
      >
        <div className="mb-7 flex items-center justify-between gap-2">
          <a
            href="#"
            aria-label="Panda home"
            className="flex shrink-0 items-center gap-2 whitespace-nowrap px-1.5 text-[22px] font-semibold tracking-[-1px]"
            onClick={e => {
              e.preventDefault()
              onGoHome()
            }}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#274f3e] text-[#e5f1d9]">
              <Icon name="branch" className="h-4 w-4" />
            </span>
            panda
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#71946b]" />
          </a>

          <div className="flex shrink-0 items-center gap-1 text-zinc-600 dark:text-zinc-400">
            <button
              type="button"
              onClick={onEnterFocusMode}
              aria-label="Enter focus mode"
              title="Focus mode (Ctrl+Shift+F)"
              className={SIDEBAR_ICON_BTN}
            >
              <Icon name="expand" />
            </button>
            <button
              type="button"
              onClick={() => {
                onClose()
                onHideDesktop()
              }}
              aria-label="Hide sidebar"
              title="Hide sidebar (Ctrl+B)"
              className={SIDEBAR_ICON_BTN}
            >
              <Icon name="panel" />
            </button>
          </div>
        </div>

        <div className="space-y-0.5 text-zinc-700 dark:text-zinc-300">
          <button type="button" onClick={onNewChat} className={`${SIDEBAR_ITEM} font-medium`}>
            <Icon name="plus" />
            <span>New conversation</span>
            <span className="ml-auto text-xs text-zinc-400 dark:text-zinc-500">⌘K</span>
          </button>

          <button type="button" onClick={onOpenSearch} className={SIDEBAR_ITEM}>
            <Icon name="search" />
            <span>Search conversations</span>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pt-6">
          {pinnedChats.length > 0 && (
            <div className="mb-5">
              <div className="mb-2 px-2.5 text-[11px] font-medium tracking-wider text-zinc-400 dark:text-zinc-500">
                PINNED
              </div>
              <nav className="space-y-0.5" aria-label="Pinned conversations">
                {pinnedChats.map(renderChatRow)}
              </nav>
            </div>
          )}

          <div className="mb-2 px-2.5 text-[11px] font-medium tracking-wider text-zinc-400 dark:text-zinc-500">
            YOUR CONVERSATIONS
          </div>
          <nav className="space-y-0.5" aria-label="Conversations">
            {regularChats.map(renderChatRow)}
          </nav>
        </div>

        {savedThreads.length > 0 && (
          <section
            className="mt-3 border-t border-black/10 pt-2 dark:border-white/10"
            aria-label="Saved branches"
          >
            <button
              type="button"
              aria-expanded={savedBranchesOpen}
              onClick={() => setSavedBranchesOpen(prev => !prev)}
              className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-[11px] font-medium tracking-wider text-zinc-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:text-zinc-500"
            >
              <span>SAVED BRANCHES</span>
              <span className="flex items-center gap-1.5">
                <span>{savedThreads.length}</span>
                <Icon
                  name="chevron"
                  className={`h-3.5 w-3.5 transition-transform ${savedBranchesOpen ? 'rotate-90' : ''}`}
                />
              </span>
            </button>

            {savedBranchesOpen && (
              <>
                <nav
                  aria-label="Reopen saved branch"
                  className="mt-1 max-h-40 space-y-0.5 overflow-y-auto"
                >
                  {savedThreads.map(thread => {
                    const promptCount = thread.messages.filter(m => m.role === 'user').length
                    return (
                      <button
                        key={thread.id}
                        type="button"
                        onClick={() => onReopenSideThread(thread)}
                        aria-pressed={activeSideThreadId === thread.id}
                        className={SIDEBAR_ITEM}
                      >
                        <Icon name="branch" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">
                            {thread.messages[0]?.text || 'Side thread'}
                          </span>
                          <span className="block truncate text-xs text-zinc-400 dark:text-zinc-500">
                            {promptCount} {promptCount === 1 ? 'prompt' : 'prompts'} · {thread.chat}
                          </span>
                        </span>
                      </button>
                    )
                  })}
                </nav>
                {branchStorageError && (
                  <p
                    className="px-2.5 pt-1 text-[11px] text-zinc-400 dark:text-zinc-500"
                    role="status"
                  >
                    Storage unavailable · session only
                  </p>
                )}
              </>
            )}
          </section>
        )}

        <div className="mt-auto flex items-center gap-1 border-t border-black/10 pt-3 dark:border-white/10">
          <button
            ref={accountButtonRef}
            type="button"
            onClick={onOpenAccount}
            className={`${SIDEBAR_ITEM} min-w-0 flex-1`}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
              AK
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">Alex Kim</span>
              <span className="block truncate text-xs text-zinc-400 dark:text-zinc-500">
                Personal workspace
              </span>
            </span>
            <Icon name="settings" />
          </button>
          <div className="text-zinc-600 dark:text-zinc-400">{themeToggle}</div>
        </div>
      </aside>

      {menuState && menuChat && (
        <div
          ref={menuRef}
          role="menu"
          style={{ left: menuState.x, top: menuState.y }}
          className="fixed z-50 w-36 rounded-xl border border-[#dbe3d3] bg-white p-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onTogglePinChat(menuChat.id)
              setMenuState(null)
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors"
          >
            <Icon name="pin" className="h-3.5 w-3.5" />
            {menuChat.pinned ? 'Unpin' : 'Pin'}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => startRename(menuChat)}
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors"
          >
            <Icon name="pencil" className="h-3.5 w-3.5" />
            Rename
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDeleteChat(menuChat.id)
              setMenuState(null)
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-red-600 transition-colors dark:text-red-400"
          >
            <Icon name="trash" className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      )}
    </>
  )
}
