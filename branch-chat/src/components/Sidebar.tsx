import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Chat, Notebook, SideThread } from '../types/chat'
import { getUserInitials, type AuthUser } from '../utils/api'
import { Icon } from './Icon'

interface SidebarProps {
  open: boolean
  desktopOpen: boolean
  user: AuthUser
  chats: Chat[]
  notebooks: Notebook[]
  activeChatId: string | null
  activeNotebookId: string | null
  savedThreads: SideThread[]
  activeSideThreadId: number | null
  branchStorageError: boolean
  accountButtonRef: RefObject<HTMLButtonElement | null>
  themeToggle: ReactNode
  onClose: () => void
  onHideDesktop: () => void
  onGoHome: () => void
  onNewChat: () => void
  onOpenInThreadSearch: () => void
  onEnterFocusMode: () => void
  onOpenChat: (chatId: string, highlightQuery?: string) => void
  onTogglePinChat: (chatId: string) => void
  onRenameChat: (chatId: string, newTitle: string) => void
  onDownloadChat: (chatId: string) => void
  onDeleteChat: (chatId: string) => void
  onAssignChatNotebook: (chatId: string, notebookId?: string) => void
  onOpenNotebook: (notebookId: string) => void
  onCreateNotebook: (name: string) => void
  onRenameNotebook: (notebookId: string, name: string) => void
  onDeleteNotebook: (notebookId: string) => void
  onReopenSideThread: (thread: SideThread) => void
  onDeleteSideThread: (threadId: number) => void
  onOpenAccount: () => void
}

type MenuTarget =
  | { kind: 'chat'; id: string; x: number; y: number }
  | { kind: 'notebook'; id: string; x: number; y: number }

const SIDEBAR_ITEM =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700'

const SIDEBAR_ICON_BTN =
  'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700'

export function Sidebar({
  open,
  desktopOpen,
  user,
  chats,
  notebooks,
  activeChatId,
  activeNotebookId,
  savedThreads,
  activeSideThreadId,
  branchStorageError,
  accountButtonRef,
  themeToggle,
  onClose,
  onHideDesktop,
  onGoHome,
  onNewChat,
  onOpenInThreadSearch,
  onEnterFocusMode,
  onOpenChat,
  onTogglePinChat,
  onRenameChat,
  onDownloadChat,
  onDeleteChat,
  onAssignChatNotebook,
  onOpenNotebook,
  onCreateNotebook,
  onRenameNotebook,
  onDeleteNotebook,
  onReopenSideThread,
  onDeleteSideThread,
  onOpenAccount,
}: SidebarProps) {
  const [menuState, setMenuState] = useState<MenuTarget | null>(null)
  const [editingChatId, setEditingChatId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [creatingNotebook, setCreatingNotebook] = useState(false)
  const [newNotebookName, setNewNotebookName] = useState('')
  const [editingNotebookId, setEditingNotebookId] = useState<string | null>(null)
  const [editingNotebookName, setEditingNotebookName] = useState('')
  const [savedBranchesOpen, setSavedBranchesOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const menuRef = useRef<HTMLDivElement>(null)

  // Close the options menu when clicking outside or pressing Escape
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

  function openMenu(kind: 'chat' | 'notebook', id: string, buttonEl: HTMLButtonElement) {
    if (menuState?.kind === kind && menuState.id === id) {
      setMenuState(null)
      return
    }
    const rect = buttonEl.getBoundingClientRect()
    const x = Math.min(rect.left, window.innerWidth - 180)
    const estimatedHeight = kind === 'chat' ? 200 + notebooks.length * 32 : 96
    const y =
      rect.bottom + estimatedHeight < window.innerHeight
        ? rect.bottom + 4
        : Math.max(12, rect.top - estimatedHeight)
    setMenuState({ kind, id, x, y })
  }

  function startRenameChat(chat: Chat) {
    setMenuState(null)
    setEditingChatId(chat.id)
    setEditingTitle(chat.title)
  }

  function saveRenameChat(chatId: string) {
    if (editingTitle.trim()) onRenameChat(chatId, editingTitle.trim())
    setEditingChatId(null)
    setEditingTitle('')
  }

  function submitNewNotebook() {
    const trimmed = newNotebookName.trim()
    if (trimmed) onCreateNotebook(trimmed)
    setCreatingNotebook(false)
    setNewNotebookName('')
  }

  function startRenameNotebook(notebook: Notebook) {
    setMenuState(null)
    setEditingNotebookId(notebook.id)
    setEditingNotebookName(notebook.name)
  }

  function saveRenameNotebook(notebookId: string) {
    if (editingNotebookName.trim()) onRenameNotebook(notebookId, editingNotebookName.trim())
    setEditingNotebookId(null)
    setEditingNotebookName('')
  }

  const normalizedQuery = searchQuery.trim().toLowerCase()

  function chatMatchesSearch(chat: Chat) {
    if (!normalizedQuery) return true
    if (chat.title.toLowerCase().includes(normalizedQuery)) return true
    return chat.messages.some(
      m =>
        m.text.toLowerCase().includes(normalizedQuery) ||
        m.branches?.some(
          b =>
            b.question.toLowerCase().includes(normalizedQuery) ||
            b.answer.toLowerCase().includes(normalizedQuery),
        ) ||
        m.attachments?.some(a => a.name.toLowerCase().includes(normalizedQuery)),
    )
  }

  function renderChatRow(chat: Chat) {
    const isActive = activeChatId === chat.id
    const isMenuOpen = menuState?.kind === 'chat' && menuState.id === chat.id

    if (editingChatId === chat.id) {
      return (
        <form
          key={chat.id}
          onSubmit={e => {
            e.preventDefault()
            saveRenameChat(chat.id)
          }}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1"
        >
          <input
            autoFocus
            aria-label="Rename conversation"
            value={editingTitle}
            onChange={e => setEditingTitle(e.target.value)}
            onBlur={() => saveRenameChat(chat.id)}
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
          onClick={() => onOpenChat(chat.id, normalizedQuery || undefined)}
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
          onClick={e => openMenu('chat', chat.id, e.currentTarget)}
          className={`absolute right-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-zinc-500 transition-opacity focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:text-zinc-400 ${
            isMenuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          <Icon name="more" className="h-3.5 w-3.5" />
        </button>
      </div>
    )
  }

  function renderNotebookRow(notebook: Notebook) {
    const isActive = activeNotebookId === notebook.id && !activeChatId
    const isMenuOpen = menuState?.kind === 'notebook' && menuState.id === notebook.id
    const count = chats.filter(c => c.notebookId === notebook.id).length

    if (editingNotebookId === notebook.id) {
      return (
        <form
          key={notebook.id}
          onSubmit={e => {
            e.preventDefault()
            saveRenameNotebook(notebook.id)
          }}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1"
        >
          <Icon name="book" className="h-4 w-4 shrink-0 opacity-70" />
          <input
            autoFocus
            aria-label="Rename notebook"
            value={editingNotebookName}
            onChange={e => setEditingNotebookName(e.target.value)}
            onBlur={() => saveRenameNotebook(notebook.id)}
            onKeyDown={e => {
              if (e.key === 'Escape') {
                setEditingNotebookId(null)
                setEditingNotebookName('')
              }
            }}
            className="min-w-0 flex-1 rounded border border-emerald-600/50 bg-transparent px-1.5 py-1 text-sm outline-none"
          />
        </form>
      )
    }

    return (
      <div key={notebook.id} className="group relative flex items-center">
        <button
          type="button"
          aria-current={isActive ? 'page' : undefined}
          onClick={() => onOpenNotebook(notebook.id)}
          className={`${SIDEBAR_ITEM} pr-8 ${
            isActive ? 'font-medium' : 'text-zinc-600 dark:text-zinc-400'
          }`}
        >
          <Icon name="book" className="h-4 w-4 shrink-0 opacity-75" />
          <span className="min-w-0 flex-1 truncate">{notebook.name}</span>
          {count > 0 && (
            <span className="text-[11px] text-zinc-400 group-hover:opacity-0 dark:text-zinc-500">
              {count}
            </span>
          )}
        </button>

        <button
          type="button"
          aria-label={`Options for ${notebook.name}`}
          aria-expanded={isMenuOpen}
          onClick={e => openMenu('notebook', notebook.id, e.currentTarget)}
          className={`absolute right-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-zinc-500 transition-opacity focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:text-zinc-400 ${
            isMenuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          <Icon name="more" className="h-3.5 w-3.5" />
        </button>
      </div>
    )
  }

  const filteredNotebooks = normalizedQuery
    ? notebooks.filter(
        nb =>
          nb.name.toLowerCase().includes(normalizedQuery) ||
          (nb.notes ?? '').toLowerCase().includes(normalizedQuery),
      )
    : notebooks
  const filteredChats = chats.filter(chatMatchesSearch)
  const pinnedChats = filteredChats.filter(c => c.pinned)
  const regularChats = filteredChats.filter(c => !c.pinned)
  const filteredThreads = normalizedQuery
    ? savedThreads.filter(
        t =>
          t.chat.toLowerCase().includes(normalizedQuery) ||
          t.quote.toLowerCase().includes(normalizedQuery) ||
          t.messages.some(m => m.text.toLowerCase().includes(normalizedQuery)),
      )
    : savedThreads

  const menuChat = menuState?.kind === 'chat' ? chats.find(c => c.id === menuState.id) : null
  const menuNotebook =
    menuState?.kind === 'notebook' ? notebooks.find(n => n.id === menuState.id) : null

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
            aria-label="Arbor home"
            className="flex shrink-0 items-center gap-2 whitespace-nowrap px-1.5 text-[22px] font-semibold tracking-[-1px]"
            onClick={e => {
              e.preventDefault()
              onGoHome()
            }}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#274f3e] text-[#e5f1d9]">
              <Icon name="branch" className="h-4 w-4" />
            </span>
            arbor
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

          {searchOpen ? (
            <div className="space-y-1 pt-1">
              <div className="flex items-center gap-2 rounded-lg border border-black/10 px-2.5 py-1.5 dark:border-white/10">
                <Icon name="search" className="h-3.5 w-3.5 shrink-0 opacity-60" />
                <input
                  autoFocus
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Escape') {
                      setSearchOpen(false)
                      setSearchQuery('')
                    }
                  }}
                  placeholder="Search chats & messages..."
                  aria-label="Search conversations"
                  className="min-w-0 flex-1 bg-transparent text-xs outline-none"
                />
                <button
                  type="button"
                  aria-label="Close sidebar search"
                  onClick={() => {
                    setSearchOpen(false)
                    setSearchQuery('')
                  }}
                  className="cursor-pointer opacity-60 hover:opacity-100"
                >
                  <Icon name="close" className="h-3.5 w-3.5" />
                </button>
              </div>
              {activeChatId && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenInThreadSearch()
                    onClose()
                  }}
                  className="px-2.5 py-1 text-[11px] font-medium text-indigo-700 underline-offset-2 hover:underline dark:text-[rgb(166,183,255)]"
                >
                  Find inside current chat (Ctrl+F)
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className={SIDEBAR_ITEM}
            >
              <Icon name="search" />
              <span>Search conversations</span>
            </button>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pt-6">
          {(!normalizedQuery || filteredNotebooks.length > 0) && (
            <div className="mb-5">
              <div className="mb-1.5 px-2.5 text-[11px] font-medium tracking-wider text-zinc-400 dark:text-zinc-500">
                NOTEBOOKS
              </div>
              <div className="space-y-0.5">
                {filteredNotebooks.map(renderNotebookRow)}
                {!normalizedQuery &&
                  (creatingNotebook ? (
                    <form
                      onSubmit={e => {
                        e.preventDefault()
                        submitNewNotebook()
                      }}
                      className="flex items-center gap-2 rounded-lg px-2 py-1"
                    >
                      <Icon name="book" className="h-4 w-4 shrink-0 opacity-70" />
                      <input
                        autoFocus
                        aria-label="New notebook name"
                        placeholder="Notebook name..."
                        value={newNotebookName}
                        onChange={e => setNewNotebookName(e.target.value)}
                        onBlur={submitNewNotebook}
                        onKeyDown={e => {
                          if (e.key === 'Escape') {
                            setCreatingNotebook(false)
                            setNewNotebookName('')
                          }
                        }}
                        className="min-w-0 flex-1 rounded border border-emerald-600/50 bg-transparent px-1.5 py-1 text-sm outline-none"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCreatingNotebook(true)}
                      className={`${SIDEBAR_ITEM} text-zinc-600 dark:text-zinc-400`}
                    >
                      <Icon name="plus" />
                      <span>New notebook</span>
                    </button>
                  ))}
              </div>
            </div>
          )}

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
            {normalizedQuery && filteredChats.length === 0 && (
              <p className="px-2.5 py-2 text-xs text-zinc-400 dark:text-zinc-500">
                No matching conversations
              </p>
            )}
          </nav>
        </div>

        {filteredThreads.length > 0 && (
          <section
            className="mt-3 border-t border-black/10 pt-2 dark:border-white/10"
            aria-label="Saved branches"
          >
            <button
              type="button"
              aria-expanded={savedBranchesOpen || Boolean(normalizedQuery)}
              onClick={() => setSavedBranchesOpen(prev => !prev)}
              className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-[11px] font-medium tracking-wider text-zinc-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:text-zinc-500"
            >
              <span>SAVED BRANCHES</span>
              <span className="flex items-center gap-1.5">
                <span>{filteredThreads.length}</span>
                <Icon
                  name="chevron"
                  className={`h-3.5 w-3.5 transition-transform ${
                    savedBranchesOpen || normalizedQuery ? 'rotate-90' : ''
                  }`}
                />
              </span>
            </button>

            {(savedBranchesOpen || Boolean(normalizedQuery)) && (
              <>
                <nav
                  aria-label="Reopen saved branch"
                  className="mt-1 max-h-40 space-y-0.5 overflow-y-auto"
                >
                  {filteredThreads.map(thread => {
                    const promptCount = thread.messages.filter(m => m.role === 'user').length
                    return (
                      <div key={thread.id} className="group relative flex items-center">
                        <button
                          type="button"
                          onClick={() => onReopenSideThread(thread)}
                          aria-pressed={activeSideThreadId === thread.id}
                          className={`${SIDEBAR_ITEM} pr-8`}
                        >
                          <Icon name="branch" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">
                              {thread.messages[0]?.text ||
                                thread.messages[0]?.attachments?.[0]?.name ||
                                'Side thread'}
                            </span>
                            <span className="block truncate text-xs text-zinc-400 dark:text-zinc-500">
                              {promptCount} {promptCount === 1 ? 'prompt' : 'prompts'} ·{' '}
                              {thread.chat}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label="Delete saved branch"
                          title="Delete saved branch"
                          onClick={() => onDeleteSideThread(thread.id)}
                          className="absolute right-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-zinc-400 opacity-0 transition-opacity hover:text-red-500 group-hover:opacity-100 focus-visible:opacity-100"
                        >
                          <Icon name="trash" className="h-3.5 w-3.5" />
                        </button>
                      </div>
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
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600/15 text-xs font-semibold text-indigo-700 dark:bg-[rgba(166,183,255,0.16)] dark:text-[rgb(166,183,255)]">
              {getUserInitials(user.name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{user.name}</span>
              <span className="block truncate text-xs text-zinc-400 dark:text-zinc-500">
                {user.hasOpenRouterKey ? 'OpenRouter connected' : 'Add API key'}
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
          className="fixed z-50 w-44 rounded-xl border border-[#dbe3d3] bg-white p-1 shadow-lg"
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
            onClick={() => startRenameChat(menuChat)}
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors"
          >
            <Icon name="pencil" className="h-3.5 w-3.5" />
            Rename
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDownloadChat(menuChat.id)
              setMenuState(null)
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors"
          >
            <Icon name="download" className="h-3.5 w-3.5" />
            Download (.md)
          </button>

          {notebooks.length > 0 && (
            <div className="my-1 border-t border-black/10 pt-1 dark:border-white/10">
              <p className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                Notebook
              </p>
              {notebooks.map(nb => {
                const inThisNotebook = menuChat.notebookId === nb.id
                return (
                  <button
                    key={nb.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onAssignChatNotebook(menuChat.id, inThisNotebook ? undefined : nb.id)
                      setMenuState(null)
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors"
                  >
                    <span className="truncate">{nb.name}</span>
                    {inThisNotebook && <Icon name="check" className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                )
              })}
            </div>
          )}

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

      {menuState && menuNotebook && (
        <div
          ref={menuRef}
          role="menu"
          style={{ left: menuState.x, top: menuState.y }}
          className="fixed z-50 w-36 rounded-xl border border-[#dbe3d3] bg-white p-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => startRenameNotebook(menuNotebook)}
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors"
          >
            <Icon name="pencil" className="h-3.5 w-3.5" />
            Rename
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDeleteNotebook(menuNotebook.id)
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
