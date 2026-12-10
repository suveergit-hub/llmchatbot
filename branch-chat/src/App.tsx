import { useEffect, useRef, useState } from 'react'
import { AuthScreen } from './components/AuthScreen'
import { ChatComposer } from './components/ChatComposer'
import { Icon } from './components/Icon'
import { InteractiveDots } from './components/InteractiveDots'
import { MessageItem } from './components/MessageItem'
import { PromptNavRail } from './components/PromptNavRail'
import { Sidebar } from './components/Sidebar'
import { SideThreadPanel } from './components/SideThreadPanel'
import { WorkspaceModal } from './components/WorkspaceModal'
import {
  BUTTON_CLASS,
  MODELS,
  type Attachment,
  type Branch,
  type Chat,
  type EffortLevel,
  type Message,
  type ModelProvider,
  type Notebook,
  type OpenRouterModelOption,
  type SelectionPopup,
  type SideThread,
} from './types/chat'
import { api, type AuthUser } from './utils/api'
import { readAttachmentFiles } from './utils/attachments'
import { downloadChatMarkdown } from './utils/exportChat'
import { isStorageBlocked, loadFromStorage, removeFromStorage, saveToStorage } from './utils/storage'
import { updateTabIndicator, type TabStatus } from './utils/tabIndicator'
import { DARK_THEME_CLASSES, LIGHT_THEME_CLASSES } from './utils/theme'

const createTimestamp = () => Date.now()

export default function App() {
  // 1. Theme & Auth session state
  const [darkMode, setDarkMode] = useState(() => {
    const saved = loadFromStorage<string | null>('thread-theme', null)
    if (saved === 'dark' || saved === 'light') return saved === 'dark'
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })
  const [user, setUser] = useState<AuthUser | null>(null)
  const [authChecking, setAuthChecking] = useState(true)
  const [workspaceLoadedUserId, setWorkspaceLoadedUserId] = useState<string | null>(null)
  const workspaceLoading = Boolean(user && workspaceLoadedUserId !== user.id)

  // 2. Main chat & notebook state (loaded from SQLite on boot)
  const [chats, setChats] = useState<Chat[]>([])
  const [notebooks, setNotebooks] = useState<Notebook[]>([])
  const [activeChatId, setActiveChatId] = useState<string | null>(() =>
    loadFromStorage<string | null>('thread-active-chat', null),
  )
  const [activeNotebookId, setActiveNotebookId] = useState<string | null>(() =>
    loadFromStorage<string | null>('thread-active-notebook', null),
  )
  const activeChat = activeChatId ? chats.find(c => c.id === activeChatId) ?? null : null
  const activeNotebook = activeNotebookId
    ? notebooks.find(n => n.id === activeNotebookId) ?? null
    : null
  const messages = activeChat?.messages ?? []
  const [model, setModel] = useState<ModelProvider>(() => {
    const saved = loadFromStorage<string | null>('thread-model', null)
    if (saved && ((MODELS as string[]).includes(saved) || saved.includes('/'))) {
      return saved
    }
    return 'Free'
  })
  const [openRouterModels, setOpenRouterModels] = useState<OpenRouterModelOption[]>([])
  const [effort, setEffort] = useState<EffortLevel>('auto')
  const [modelOpen, setModelOpen] = useState(false)
  const [input, setInput] = useState('')
  const [pendingAttachments, setPendingAttachments] = useState<Attachment[]>([])
  const [pendingSideAttachments, setPendingSideAttachments] = useState<Attachment[]>([])
  const [streamingMessageId, setStreamingMessageId] = useState<number | null>(null)
  const [streamingSideMessageId, setStreamingSideMessageId] = useState<number | null>(null)
  const [tabStatus, setTabStatus] = useState<TabStatus>('idle')

  // 3. Search & navigation state
  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [sidebar, setSidebar] = useState(false)
  const [desktopSidebar, setDesktopSidebar] = useState(true)

  // 4. Inline dropdown ("Ask") & side-panel ("Branch") state
  const [branchTarget, setBranchTarget] = useState<{ id: number; quote: string } | null>(null)
  const [branchInput, setBranchInput] = useState('')
  const [selection, setSelection] = useState<SelectionPopup | null>(null)
  const [sideThread, setSideThread] = useState<SideThread | null>(null)
  const [savedThreads, setSavedThreads] = useState<SideThread[]>([])
  const [branchStorageError] = useState(isStorageBlocked)
  const [sideInput, setSideInput] = useState('')

  // 5. Account modal, focus mode, live timestamps, scroll button, copy feedback, and notice
  const [account, setAccount] = useState(false)
  const [focusMode, setFocusMode] = useState(false)
  const [focusComposerOpen, setFocusComposerOpen] = useState(false)
  const [sidePanelOpen, setSidePanelOpen] = useState(true)
  const [sideMaximized, setSideMaximized] = useState(false)
  const [showScrollDown, setShowScrollDown] = useState(false)
  const [activePromptId, setActivePromptId] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const [notice, setNotice] = useState('')

  // Refs let us focus inputs or scroll elements directly when needed
  const chatScrollRef = useRef<HTMLDivElement>(null)
  const startPageRef = useRef<HTMLDivElement>(null)
  const sideCompose = useRef<HTMLTextAreaElement>(null)
  const sideEnd = useRef<HTMLDivElement>(null)
  const branchTrigger = useRef<HTMLElement | null>(null)
  const askPopup = useRef<HTMLDivElement>(null)
  const modelPickerRef = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDivElement>(null)
  const accountButton = useRef<HTMLButtonElement>(null)
  const compose = useRef<HTMLTextAreaElement>(null)
  const notesSaveTimers = useRef<Map<string, number>>(new Map())
  const streamAbortRef = useRef<AbortController | null>(null)
  const sideAbortRef = useRef<AbortController | null>(null)
  const branchAbortRef = useRef<AbortController | null>(null)
  const discardedStreamsRef = useRef<WeakSet<AbortController>>(new WeakSet())

  function syncDb(promise: Promise<unknown>) {
    promise.catch(err => {
      console.error('Database sync failed:', err)
      setNotice('Could not save to SQLite — make sure npm run dev is running.')
    })
  }

  // Save theme and last active view preferences in browser storage
  useEffect(() => {
    document.title = 'Arbor'
    document.documentElement.style.colorScheme = darkMode ? 'dark' : 'light'
    saveToStorage('thread-theme', darkMode ? 'dark' : 'light')
  }, [darkMode])

  // Keep the browser tab favicon dot synced with streaming state (gray -> indigo/purple -> cleared on focus)
  useEffect(() => {
    updateTabIndicator(tabStatus)
  }, [tabStatus])

  useEffect(() => {
    const clearDoneOnReturn = () => {
      if (document.visibilityState === 'visible') {
        setTabStatus(prev => (prev === 'done' ? 'idle' : prev))
      }
    }
    window.addEventListener('focus', clearDoneOnReturn)
    document.addEventListener('visibilitychange', clearDoneOnReturn)
    return () => {
      window.removeEventListener('focus', clearDoneOnReturn)
      document.removeEventListener('visibilitychange', clearDoneOnReturn)
    }
  }, [])

  useEffect(() => {
    const abortRefs = [streamAbortRef, sideAbortRef, branchAbortRef]
    return () => {
      for (const ref of abortRefs) {
        ref.current?.abort()
      }
    }
  }, [])

  // Check active login cookie once on boot
  useEffect(() => {
    let cancelled = false
    const timers = notesSaveTimers.current

    async function checkAuth() {
      try {
        const res = await api.getMe()
        if (!cancelled) setUser(res.user)
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to check session:', err)
          setUser(null)
        }
      } finally {
        if (!cancelled) setAuthChecking(false)
      }
    }

    checkAuth()
    return () => {
      cancelled = true
      for (const timer of timers.values()) {
        window.clearTimeout(timer)
      }
      timers.clear()
    }
  }, [])

  // Load this user's notebooks, chats, and saved side threads from SQLite whenever signed in
  useEffect(() => {
    if (!user?.id) return
    let cancelled = false

    async function loadWorkspace() {
      try {
        let workspace = await api.getWorkspace()

        const isDbEmpty =
          workspace.chats.length === 0 &&
          workspace.notebooks.length === 0 &&
          workspace.savedThreads.length === 0

        if (isDbEmpty) {
          const localChats = loadFromStorage<Chat[]>('thread-chats', [])
          const localNotebooks = loadFromStorage<Notebook[]>('thread-notebooks', [])
          const localThreads = loadFromStorage<SideThread[]>('thread-saved-branches', [])

          if (localChats.length > 0 || localNotebooks.length > 0 || localThreads.length > 0) {
            const result = await api.seedWorkspace({
              notebooks: localNotebooks,
              chats: localChats,
              savedThreads: localThreads,
            })
            workspace = result.workspace
            removeFromStorage('thread-chats')
            removeFromStorage('thread-notebooks')
            removeFromStorage('thread-saved-branches')
          }
        }

        if (cancelled) return
        setNotebooks(workspace.notebooks)
        setChats(workspace.chats)
        setSavedThreads(workspace.savedThreads)
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to load workspace:', err)
          setNotice('Could not reach SQLite backend — make sure npm run dev is running.')
        }
      } finally {
        if (!cancelled && user?.id) {
          setWorkspaceLoadedUserId(user.id)
        }
      }
    }

    loadWorkspace()
    api
      .getAiModels()
      .then(res => {
        if (!cancelled) setOpenRouterModels(res.models)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [user?.id])

  useEffect(() => {
    saveToStorage('thread-active-chat', activeChat?.id ?? null)
  }, [activeChat?.id])

  useEffect(() => {
    saveToStorage('thread-active-notebook', activeNotebook?.id ?? null)
  }, [activeNotebook?.id])

  useEffect(() => {
    saveToStorage('thread-model', model)
  }, [model])

  useEffect(() => {
    if (!selection || branchTarget) return
    const dismiss = (e: PointerEvent) => {
      if (!askPopup.current?.contains(e.target as Node)) setSelection(null)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelection(null)
    }
    const scroll = () => setSelection(null)
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    window.addEventListener('scroll', scroll, true)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('scroll', scroll, true)
    }
  }, [selection, branchTarget])

  const activeSideThreadId = sideThread?.id
  useEffect(() => {
    if (activeSideThreadId) sideCompose.current?.focus()
  }, [activeSideThreadId])

  useEffect(() => {
    sideEnd.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [sideThread?.messages.length])

  useEffect(() => {
    if (!account) return
    const old = document.activeElement as HTMLElement | null
    dialog.current?.querySelector<HTMLButtonElement>('button')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccount(false)
      if (e.key === 'Tab') {
        const items = dialog.current?.querySelectorAll<HTMLElement>('button, a, input')
        if (!items?.length) return
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      old?.focus()
    }
  }, [account])

  // Refresh relative message timestamps ("just now", "3m ago") every 30 seconds
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  // Close the model picker when clicking outside or pressing Escape
  useEffect(() => {
    if (!modelOpen) return
    const dismiss = (e: PointerEvent) => {
      if (!modelPickerRef.current?.contains(e.target as Node)) setModelOpen(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModelOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [modelOpen])

  // Sync focus mode when the user exits browser fullscreen (e.g. via Escape)
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setFocusMode(false)
        setFocusComposerOpen(false)
      }
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if (!user) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f' && activeChat) {
        e.preventDefault()
        setSearchOpen(true)
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        newChat()
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        if (window.innerWidth >= 1024) setDesktopSidebar(prev => !prev)
        else setSidebar(prev => !prev)
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        if (focusMode) exitFocusMode()
        else enterFocusMode()
      }
      if (e.key === 'Escape' && !account && !selection && !branchTarget) {
        if (searchOpen) {
          setSearchOpen(false)
          setSearch('')
          return
        }
        if (sideThread && sidePanelOpen && sideMaximized) {
          setSideMaximized(false)
          return
        }
        if (focusMode) {
          if (focusComposerOpen) setFocusComposerOpen(false)
          else exitFocusMode()
        }
      }
      const tag = (document.activeElement as HTMLElement | null)?.tagName
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA'
      if (((e.metaKey || e.ctrlKey) && e.key === 'ArrowDown') || (e.key === 'End' && !isTyping)) {
        e.preventDefault()
        scrollToBottom()
      }
    }
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  })

  // Recheck scroll-to-bottom button and active prompt dot when switching chats or adding messages
  useEffect(() => {
    const id = requestAnimationFrame(updateScrollIndicators)
    return () => cancelAnimationFrame(id)
  }, [activeChat?.id, messages.length])

  function updateScrollIndicators() {
    const el = chatScrollRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    setShowScrollDown(distanceFromBottom > 120)

    const containerTop = el.getBoundingClientRect().top
    const promptNodes = el.querySelectorAll<HTMLElement>('[data-prompt-id]')
    let currentId: number | null = null
    for (const node of promptNodes) {
      const id = Number(node.dataset.promptId)
      if (!Number.isFinite(id)) continue
      if (currentId === null) currentId = id
      if (node.getBoundingClientRect().top - containerTop <= 140) {
        currentId = id
      }
    }
    setActivePromptId(currentId)
  }

  function scrollToPrompt(messageId: number) {
    const el = chatScrollRef.current
    if (!el) return
    const target = el.querySelector<HTMLElement>(`[data-prompt-id="${messageId}"]`)
    if (!target) return
    const topOffset =
      target.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 24
    el.scrollTo({ top: Math.max(0, topOffset), behavior: 'smooth' })
  }

  function scrollToBottom() {
    const el = chatScrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }

  function enterFocusMode() {
    setFocusMode(true)
    setFocusComposerOpen(false)
    setSidebar(false)
    setModelOpen(false)
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        /* Fallback cleanly to in-window focus mode if browser blocks fullscreen. */
      })
    }
  }

  function exitFocusMode() {
    setFocusMode(false)
    setFocusComposerOpen(false)
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {})
    }
  }

  function clearSideThreadState() {
    abortStreamRef(sideAbortRef, false)
    setStreamingSideMessageId(null)
    setPendingSideAttachments([])
    setSideThread(null)
    setSideInput('')
    setSidePanelOpen(true)
    setSideMaximized(false)
  }

  function updateActiveChatMessages(updater: (prev: Message[]) => Message[]) {
    if (!activeChat) return
    setChats(prev =>
      prev.map(chat =>
        chat.id === activeChat.id ? { ...chat, messages: updater(chat.messages) } : chat,
      ),
    )
  }

  type AiChatMessage = {
    role: 'system' | 'user' | 'assistant'
    content: string
    attachments?: Attachment[]
  }

  function abortStreamRef(ref: { current: AbortController | null }, discard: boolean) {
    const controller = ref.current
    if (!controller) return
    if (discard) {
      discardedStreamsRef.current.add(controller)
    }
    controller.abort()
    ref.current = null
  }

  function stopGenerating(discard = false) {
    abortStreamRef(streamAbortRef, discard)
    abortStreamRef(branchAbortRef, discard)
    setStreamingMessageId(null)
    if (discard) {
      abortStreamRef(sideAbortRef, true)
      setStreamingSideMessageId(null)
    }
    setTabStatus('idle')
  }

  function stopSideGenerating(discard = false) {
    abortStreamRef(sideAbortRef, discard)
    setStreamingSideMessageId(null)
    setTabStatus(streamAbortRef.current ? 'generating' : 'idle')
  }

  function buildNotebookSystemMessage(notebookId?: string): AiChatMessage | null {
    const nb = notebookId ? notebooks.find(n => n.id === notebookId) : null
    const notes = nb?.notes?.trim()
    if (!notes) return null
    return {
      role: 'system',
      content: `Project notebook "${nb!.name}" instructions:\n${notes}`,
    }
  }

  function withNotebookSystem(notebookId: string | undefined, items: AiChatMessage[]): AiChatMessage[] {
    const sys = buildNotebookSystemMessage(notebookId)
    return sys ? [sys, ...items] : items
  }

  function serializeChatMessages(
    items: Message[],
    options?: { keepLatestAttachments?: boolean; maxMessages?: number },
  ): AiChatMessage[] {
    const sliced =
      options?.maxMessages && items.length > options.maxMessages
        ? items.slice(-options.maxMessages)
        : items

    return sliced.map((m, idx) => {
      const isLast = idx === sliced.length - 1
      if (options?.keepLatestAttachments && isLast && m.attachments?.length) {
        return {
          role: m.role,
          content: m.text,
          attachments: m.attachments,
        }
      }
      if (m.attachments?.length) {
        const fileList = m.attachments.map(a => `[Attached earlier: ${a.name}]`).join(' ')
        return {
          role: m.role,
          content: m.text ? `${fileList}\n\n${m.text}` : fileList,
        }
      }
      return {
        role: m.role,
        content: m.text,
      }
    })
  }

  async function streamWithLifecycle(options: {
    abortRef: { current: AbortController | null }
    messages: AiChatMessage[]
    model: ModelProvider
    effort?: EffortLevel
    onStart: () => void
    onChunk: (accumulatedText: string, accumulatedReasoning: string) => void
    onPersist: (finalText: string, finalReasoning: string) => void
    onRollback: () => void
    onFinally: () => void
  }) {
    options.abortRef.current?.abort()
    const controller = new AbortController()
    options.abortRef.current = controller
    options.onStart()
    setTabStatus('generating')
    setNotice('')

    let accumulatedText = ''
    let accumulatedReasoning = ''

    try {
      await api.streamAiChat({
        messages: options.messages,
        model: options.model,
        effort: options.effort ?? effort,
        signal: controller.signal,
        onDelta: chunk => {
          if (chunk.content) accumulatedText += chunk.content
          if (chunk.reasoning) accumulatedReasoning += chunk.reasoning
          options.onChunk(accumulatedText, accumulatedReasoning)
        },
      })

      if (discardedStreamsRef.current.has(controller)) return

      if (!accumulatedText.trim()) {
        options.onRollback()
        setNotice('The model returned an empty reply.')
        setTabStatus('idle')
        return
      }

      options.onPersist(accumulatedText, accumulatedReasoning)
      const isViewingTab = document.visibilityState === 'visible' && document.hasFocus()
      setTabStatus(isViewingTab ? 'idle' : 'done')
    } catch (err) {
      if (discardedStreamsRef.current.has(controller)) return

      if (accumulatedText.trim()) {
        options.onPersist(accumulatedText, accumulatedReasoning)
      } else {
        options.onRollback()
      }
      setTabStatus('idle')
      if (!controller.signal.aborted) {
        setNotice(err instanceof Error ? err.message : 'Failed to get a response from OpenRouter.')
      }
    } finally {
      if (options.abortRef.current === controller) {
        options.abortRef.current = null
        options.onFinally()
      }
    }
  }

  async function runMainChatStream(options: {
    chatId: string
    assistantMessageId: number
    conversation: AiChatMessage[]
    onPersist: (finalText: string, finalReasoning: string) => void
    onRollback: () => void
  }) {
    await streamWithLifecycle({
      abortRef: streamAbortRef,
      messages: options.conversation,
      model,
      onStart: () => setStreamingMessageId(options.assistantMessageId),
      onChunk: (accumulatedText, accumulatedReasoning) => {
        setChats(prev =>
          prev.map(chat =>
            chat.id === options.chatId
              ? {
                  ...chat,
                  messages: chat.messages.map(msg =>
                    msg.id === options.assistantMessageId
                      ? {
                          ...msg,
                          text: accumulatedText,
                          reasoning: accumulatedReasoning || undefined,
                        }
                      : msg,
                  ),
                }
              : chat,
          ),
        )
      },
      onPersist: options.onPersist,
      onRollback: options.onRollback,
      onFinally: () => setStreamingMessageId(null),
    })
  }

  async function attachFilesTo(
    files: FileList | File[],
    current: Attachment[],
    setList: (updater: (prev: Attachment[]) => Attachment[]) => void,
  ) {
    try {
      const { added, errors } = await readAttachmentFiles(files, current)
      if (added.length > 0) {
        setList(prev => [...prev, ...added])
      }
      if (errors.length > 0) {
        setNotice(errors[0])
      } else {
        setNotice('')
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not attach selected file.')
    }
  }

  function handleAddFiles(files: FileList | File[]) {
    return attachFilesTo(files, pendingAttachments, setPendingAttachments)
  }

  function handleAddSideFiles(files: FileList | File[]) {
    return attachFilesTo(files, pendingSideAttachments, setPendingSideAttachments)
  }

  function handleRemoveAttachment(id: string) {
    setPendingAttachments(prev => prev.filter(att => att.id !== id))
  }

  function handleRemoveSideAttachment(id: string) {
    setPendingSideAttachments(prev => prev.filter(att => att.id !== id))
  }

  function downloadChat(chatId: string) {
    const target = chats.find(c => c.id === chatId)
    if (!target) return
    const notebook = target.notebookId
      ? notebooks.find(n => n.id === target.notebookId) ?? null
      : null
    const chatThreads = savedThreads.filter(thread =>
      thread.chatId ? thread.chatId === target.id : thread.chat === target.title,
    )
    downloadChatMarkdown(target, { notebook, sideThreads: chatThreads })
  }

  function send() {
    if ((!input.trim() && pendingAttachments.length === 0) || streamingMessageId !== null) return
    const text = input.trim()
    const attachmentsToSend = pendingAttachments
    const timestamp = createTimestamp()
    const userMsg: Message = {
      id: timestamp,
      role: 'user',
      text,
      attachments: attachmentsToSend.length > 0 ? attachmentsToSend : undefined,
      createdAt: timestamp,
    }
    const assistantMsg: Message = {
      id: timestamp + 1,
      role: 'assistant',
      text: '',
      createdAt: timestamp,
    }
    const newMessages = [userMsg, assistantMsg]
    const conversation = withNotebookSystem(
      activeChat ? activeChat.notebookId : activeNotebook?.id,
      serializeChatMessages([...messages, userMsg], { keepLatestAttachments: true }),
    )

    setInput('')
    setPendingAttachments([])
    if (compose.current) compose.current.style.height = 'auto'
    setTimeout(scrollToBottom, 50)

    const titleSource = text || attachmentsToSend[0]?.name || 'New conversation'
    const autoTitle = titleSource.length > 36 ? `${titleSource.slice(0, 36)}…` : titleSource

    if (!activeChat) {
      const created: Chat = {
        id: `chat-${timestamp}`,
        title: autoTitle,
        pinned: false,
        notebookId: activeNotebook?.id,
        messages: newMessages,
      }
      setChats(prev => [created, ...prev])
      setActiveChatId(created.id)

      void runMainChatStream({
        chatId: created.id,
        assistantMessageId: assistantMsg.id,
        conversation,
        onPersist: (finalText, finalReasoning) => {
          const finalAssistant: Message = {
            ...assistantMsg,
            text: finalText,
            reasoning: finalReasoning || undefined,
          }
          syncDb(api.createChat({ ...created, messages: [userMsg, finalAssistant] }))
        },
        onRollback: () => {
          setChats(prev => prev.filter(c => c.id !== created.id))
          setActiveChatId(prev => (prev === created.id ? null : prev))
          setInput(text)
          setPendingAttachments(attachmentsToSend)
        },
      })
    } else {
      const targetChatId = activeChat.id
      const previousTitle = activeChat.title
      const previousMessages = activeChat.messages
      const shouldAutoTitle =
        activeChat.messages.length === 0 && activeChat.title.startsWith('Untitled conversation')
      const nextTitle = shouldAutoTitle ? autoTitle : undefined

      setChats(prev =>
        prev.map(chat =>
          chat.id === targetChatId
            ? {
                ...chat,
                title: nextTitle ?? chat.title,
                messages: [...chat.messages, ...newMessages],
              }
            : chat,
        ),
      )

      void runMainChatStream({
        chatId: targetChatId,
        assistantMessageId: assistantMsg.id,
        conversation,
        onPersist: (finalText, finalReasoning) => {
          const finalAssistant: Message = {
            ...assistantMsg,
            text: finalText,
            reasoning: finalReasoning || undefined,
          }
          syncDb(api.appendChatMessages(targetChatId, [userMsg, finalAssistant], nextTitle))
        },
        onRollback: () => {
          setChats(prev =>
            prev.map(chat =>
              chat.id === targetChatId
                ? { ...chat, title: previousTitle, messages: previousMessages }
                : chat,
            ),
          )
          setInput(text)
          setPendingAttachments(attachmentsToSend)
        },
      })
    }
  }

  function goHome() {
    stopGenerating()
    clearSideThreadState()
    setPendingAttachments([])
    setBranchTarget(null)
    setSelection(null)
    setBranchInput('')
    setActiveChatId(null)
    setActiveNotebookId(null)
    setSidebar(false)
    setSearch('')
    setSearchOpen(false)
    setTimeout(() => compose.current?.focus(), 0)
  }

  function newChat() {
    goHome()
  }

  function openChat(chatId: string, highlightQuery?: string) {
    if (activeChatId && activeChatId !== chatId) {
      stopGenerating()
    }
    clearSideThreadState()
    setPendingAttachments([])
    setBranchTarget(null)
    setSelection(null)
    setBranchInput('')
    setActiveChatId(chatId)
    setActiveNotebookId(null)
    setSidebar(false)
    if (highlightQuery) {
      setSearch(highlightQuery)
      setSearchOpen(true)
    } else {
      setSearch('')
      setSearchOpen(false)
    }
  }

  function togglePinChat(chatId: string) {
    const target = chats.find(c => c.id === chatId)
    if (!target) return
    const nextPinned = !target.pinned
    setChats(prev =>
      prev.map(chat => (chat.id === chatId ? { ...chat, pinned: nextPinned } : chat)),
    )
    syncDb(api.updateChat(chatId, { pinned: nextPinned }))
  }

  function renameChat(chatId: string, newTitle: string) {
    const target = chats.find(c => c.id === chatId)
    setChats(prev => prev.map(chat => (chat.id === chatId ? { ...chat, title: newTitle } : chat)))
    setSavedThreads(prev =>
      prev.map(thread =>
        thread.chatId === chatId || (!thread.chatId && target && thread.chat === target.title)
          ? { ...thread, chatId, chat: newTitle }
          : thread,
      ),
    )
    setSideThread(prev =>
      prev && (prev.chatId === chatId || (!prev.chatId && target && prev.chat === target.title))
        ? { ...prev, chatId, chat: newTitle }
        : prev,
    )
    syncDb(api.updateChat(chatId, { title: newTitle }))
  }

  function deleteChat(chatId: string) {
    if (activeChat?.id === chatId && streamingMessageId !== null) {
      stopGenerating(true)
    }

    const target = chats.find(c => c.id === chatId)
    const remaining = chats.filter(c => c.id !== chatId)

    setSavedThreads(prev =>
      prev.filter(
        thread =>
          !(thread.chatId === chatId || (!thread.chatId && target && thread.chat === target.title)),
      ),
    )

    if (
      sideThread &&
      (sideThread.chatId === chatId ||
        (!sideThread.chatId && target && sideThread.chat === target.title))
    ) {
      clearSideThreadState()
    }

    setChats(remaining)
    if (activeChat?.id === chatId) {
      setActiveChatId(null)
      setBranchTarget(null)
      setSelection(null)
      setBranchInput('')
    }
    syncDb(api.deleteChat(chatId))
  }

  function assignChatNotebook(chatId: string, notebookId?: string) {
    setChats(prev =>
      prev.map(chat => (chat.id === chatId ? { ...chat, notebookId } : chat)),
    )
    syncDb(api.updateChat(chatId, { notebookId: notebookId ?? null }))
  }

  function openNotebook(notebookId: string) {
    stopGenerating()
    clearSideThreadState()
    setPendingAttachments([])
    setBranchTarget(null)
    setSelection(null)
    setBranchInput('')
    setActiveChatId(null)
    setActiveNotebookId(notebookId)
    setSidebar(false)
    setTimeout(() => compose.current?.focus(), 0)
  }

  function createNotebook(name: string) {
    const created: Notebook = {
      id: `nb-${createTimestamp()}`,
      name,
      notes: '',
    }
    setNotebooks(prev => [...prev, created])
    openNotebook(created.id)
    syncDb(api.createNotebook(created))
  }

  function renameNotebook(notebookId: string, name: string) {
    setNotebooks(prev => prev.map(nb => (nb.id === notebookId ? { ...nb, name } : nb)))
    syncDb(api.updateNotebook(notebookId, { name }))
  }

  function updateNotebookNotes(notebookId: string, notes: string) {
    setNotebooks(prev => prev.map(nb => (nb.id === notebookId ? { ...nb, notes } : nb)))
    const existingTimer = notesSaveTimers.current.get(notebookId)
    if (existingTimer) window.clearTimeout(existingTimer)
    const timer = window.setTimeout(() => {
      notesSaveTimers.current.delete(notebookId)
      syncDb(api.updateNotebook(notebookId, { notes }))
    }, 400)
    notesSaveTimers.current.set(notebookId, timer)
  }

  function deleteNotebook(notebookId: string) {
    const pendingTimer = notesSaveTimers.current.get(notebookId)
    if (pendingTimer) {
      window.clearTimeout(pendingTimer)
      notesSaveTimers.current.delete(notebookId)
    }
    setNotebooks(prev => prev.filter(nb => nb.id !== notebookId))
    setChats(prev =>
      prev.map(chat =>
        chat.notebookId === notebookId ? { ...chat, notebookId: undefined } : chat,
      ),
    )
    if (activeNotebookId === notebookId) {
      setActiveNotebookId(null)
    }
    syncDb(api.deleteNotebook(notebookId))
  }

  function addBranch() {
    if (!activeChat || !branchTarget || !branchInput.trim()) return
    const targetChatId = activeChat.id
    const targetMessageId = branchTarget.id
    const question = branchInput.trim()
    const quote = branchTarget.quote
    const branchId = createTimestamp()
    const branchModel = model
    const branch: Branch = {
      id: branchId,
      quote,
      question,
      answer: '',
      open: true,
      paragraph: selection?.id === targetMessageId ? selection.paragraph : undefined,
      model: branchModel,
    }

    const msgIdx = messages.findIndex(m => m.id === targetMessageId)
    const contextMessages = serializeChatMessages(
      msgIdx === -1 ? messages : messages.slice(0, msgIdx + 1),
      { maxMessages: 4 },
    )

    const apiMessages = withNotebookSystem(activeChat.notebookId, [
      {
        role: 'system',
        content: `The user highlighted this specific passage from the assistant response and is asking a quick follow-up question about it. Answer concisely and directly in context (2–5 short sentences unless detail or code is requested).\n\nHighlighted passage:\n"${quote}"`,
      },
      ...contextMessages,
      { role: 'user', content: question },
    ])

    updateActiveChatMessages(prev =>
      prev.map(m =>
        m.id === targetMessageId ? { ...m, branches: [...(m.branches || []), branch] } : m,
      ),
    )
    setBranchTarget(null)
    setBranchInput('')
    setSelection(null)

    void streamWithLifecycle({
      abortRef: branchAbortRef,
      messages: apiMessages,
      model: branchModel,
      effort: 'auto',
      onStart: () => {},
      onChunk: accumulatedText => {
        setChats(prev =>
          prev.map(chat =>
            chat.id === targetChatId
              ? {
                  ...chat,
                  messages: chat.messages.map(m =>
                    m.id === targetMessageId
                      ? {
                          ...m,
                          branches: m.branches?.map(b =>
                            b.id === branchId ? { ...b, answer: accumulatedText } : b,
                          ),
                        }
                      : m,
                  ),
                }
              : chat,
          ),
        )
      },
      onPersist: finalAnswer => {
        syncDb(api.addBranch(targetMessageId, { ...branch, answer: finalAnswer }))
      },
      onRollback: () => {
        setChats(prev =>
          prev.map(chat =>
            chat.id === targetChatId
              ? {
                  ...chat,
                  messages: chat.messages.map(m =>
                    m.id === targetMessageId
                      ? { ...m, branches: m.branches?.filter(b => b.id !== branchId) }
                      : m,
                  ),
                }
              : chat,
          ),
        )
        setBranchTarget({ id: targetMessageId, quote })
        setBranchInput(question)
      },
      onFinally: () => {},
    })
  }

  function toggleBranch(branchId: number) {
    const current = messages.flatMap(m => m.branches ?? []).find(b => b.id === branchId)
    if (!current) return
    const nextOpen = !current.open
    updateActiveChatMessages(prev =>
      prev.map(m => ({
        ...m,
        branches: m.branches?.map(b => (b.id === branchId ? { ...b, open: nextOpen } : b)),
      })),
    )
    syncDb(api.toggleBranch(branchId, nextOpen))
  }

  function deleteBranch(branchId: number) {
    const targetBranch = messages.flatMap(m => m.branches ?? []).find(b => b.id === branchId)
    if (targetBranch && !targetBranch.answer) {
      abortStreamRef(branchAbortRef, true)
    }
    updateActiveChatMessages(prev =>
      prev.map(m => ({
        ...m,
        branches: m.branches?.filter(b => b.id !== branchId),
      })),
    )
    syncDb(api.deleteBranch(branchId))
  }

  function editAndResendMessage(messageId: number, newText: string) {
    if (!activeChat || streamingMessageId !== null) return
    const targetChatId = activeChat.id
    const idx = messages.findIndex(m => m.id === messageId)
    if (idx === -1) return
    const previousMessages = messages
    const timestamp = createTimestamp()
    const before = messages.slice(0, idx)
    const editedUser: Message = { ...messages[idx], text: newText, createdAt: timestamp }
    const newReply: Message = {
      id: timestamp + 1,
      role: 'assistant',
      text: '',
      createdAt: timestamp,
    }
    const conversation = withNotebookSystem(
      activeChat.notebookId,
      serializeChatMessages([...before, editedUser], { keepLatestAttachments: true }),
    )

    updateActiveChatMessages(() => [...before, editedUser, newReply])

    void runMainChatStream({
      chatId: targetChatId,
      assistantMessageId: newReply.id,
      conversation,
      onPersist: (finalText, finalReasoning) => {
        const finalReply: Message = {
          ...newReply,
          text: finalText,
          reasoning: finalReasoning || undefined,
        }
        syncDb(
          api.editChatMessage(targetChatId, messageId, {
            newText,
            editedAt: timestamp,
            newReply: finalReply,
          }),
        )
      },
      onRollback: () => {
        setChats(prev =>
          prev.map(chat =>
            chat.id === targetChatId ? { ...chat, messages: previousMessages } : chat,
          ),
        )
      },
    })
  }

  function regenerateMessage(messageId: number) {
    if (!activeChat || streamingMessageId !== null) return
    const targetChatId = activeChat.id
    const idx = messages.findIndex(m => m.id === messageId)
    if (idx === -1) return
    const historyMessages = messages.slice(0, idx)
    if (historyMessages.length === 0) return

    const previousMessages = messages
    const timestamp = createTimestamp()
    const conversation = withNotebookSystem(
      activeChat.notebookId,
      serializeChatMessages(historyMessages, { keepLatestAttachments: true }),
    )

    updateActiveChatMessages(prev =>
      prev.map(m =>
        m.id === messageId ? { ...m, text: '', reasoning: undefined, createdAt: timestamp } : m,
      ),
    )

    void runMainChatStream({
      chatId: targetChatId,
      assistantMessageId: messageId,
      conversation,
      onPersist: finalText => {
        syncDb(api.regenerateMessage(messageId, finalText, timestamp))
      },
      onRollback: () => {
        setChats(prev =>
          prev.map(chat =>
            chat.id === targetChatId ? { ...chat, messages: previousMessages } : chat,
          ),
        )
      },
    })
  }

  function captureSelection(id: number, paragraph: number, element: HTMLElement) {
    const selected = window.getSelection()
    const quote = selected?.toString().trim()
    if (
      !quote ||
      !selected?.anchorNode ||
      !element.contains(selected.anchorNode) ||
      !selected.rangeCount
    ) {
      return
    }
    const rect = selected.getRangeAt(0).getBoundingClientRect()
    setSelection({
      id,
      quote,
      paragraph,
      x: Math.max(12, Math.min(rect.left + rect.width / 2 - 80, window.innerWidth - 200)),
      y: rect.bottom + 56 < window.innerHeight ? rect.bottom + 6 : Math.max(12, rect.top - 50),
    })
    setBranchTarget(null)
    setBranchInput('')
  }

  function openSideThread(
    message: Message,
    options?: { quote?: string; paragraph?: number },
  ) {
    if (!activeChat) return
    branchTrigger.current = document.activeElement as HTMLElement
    setSelection(null)
    setBranchTarget(null)
    setBranchInput('')
    setSideThread({
      id: Date.now(),
      chatId: activeChat.id,
      chat: activeChat.title,
      sourceId: message.id,
      paragraph: options?.paragraph,
      quote: options?.quote ?? message.text,
      includeMainContext: true,
      messages: [],
    })
    setSidePanelOpen(true)
    setSideMaximized(false)
    setSideInput('')
    setPendingSideAttachments([])
  }

  function toggleSideThreadContext() {
    if (!sideThread) return
    const nextValue = !(sideThread.includeMainContext ?? true)
    const updatedThread: SideThread = { ...sideThread, includeMainContext: nextValue }
    setSideThread(updatedThread)
    setSavedThreads(prev =>
      prev.map(thread => (thread.id === updatedThread.id ? updatedThread : thread)),
    )
    if (savedThreads.some(thread => thread.id === updatedThread.id)) {
      syncDb(api.updateSideThread(updatedThread.id, { includeMainContext: nextValue }))
    }
  }

  function changeSideThreadModel(nextModel: ModelProvider) {
    if (!sideThread) return
    const updatedThread: SideThread = { ...sideThread, model: nextModel }
    setSideThread(updatedThread)
    setSavedThreads(prev =>
      prev.map(thread => (thread.id === updatedThread.id ? updatedThread : thread)),
    )
    if (savedThreads.some(thread => thread.id === updatedThread.id)) {
      syncDb(api.updateSideThread(updatedThread.id, { model: nextModel }))
    }
  }

  function deleteSideThread(threadId: number) {
    if (sideThread?.id === threadId && streamingSideMessageId !== null) {
      stopSideGenerating(true)
    }
    const wasSaved = savedThreads.some(thread => thread.id === threadId)
    setSavedThreads(prev => prev.filter(thread => thread.id !== threadId))
    if (sideThread?.id === threadId) {
      clearSideThreadState()
    }
    if (wasSaved) {
      syncDb(api.deleteSideThread(threadId))
    }
  }

  function reopenSideThread(thread: SideThread) {
    branchTrigger.current = document.activeElement as HTMLElement
    setSelection(null)
    setBranchTarget(null)
    setSidebar(false)
    setSideThread(thread)
    setSidePanelOpen(true)
    setSideMaximized(false)
    setSideInput('')
    setPendingSideAttachments([])
  }

  function closeSideThread() {
    clearSideThreadState()
    requestAnimationFrame(() => branchTrigger.current?.focus())
  }

  function sendSideMessage() {
    if (
      !sideThread ||
      (!sideInput.trim() && pendingSideAttachments.length === 0) ||
      streamingSideMessageId !== null
    ) {
      return
    }
    const targetThread = sideThread
    const text = sideInput.trim()
    const sideAttachmentsToSend = pendingSideAttachments
    const timestamp = createTimestamp()
    const threadModel = targetThread.model ?? model
    const includeMainContext = targetThread.includeMainContext ?? true
    const alreadySaved = savedThreads.some(thread => thread.id === targetThread.id)

    const userMsg: Message = {
      id: timestamp,
      role: 'user',
      text,
      attachments: sideAttachmentsToSend.length > 0 ? sideAttachmentsToSend : undefined,
      createdAt: timestamp,
    }
    const assistantMsg: Message = {
      id: timestamp + 1,
      role: 'assistant',
      text: '',
      createdAt: timestamp,
    }
    const newMessages = [userMsg, assistantMsg]
    const updatedThread: SideThread = {
      ...targetThread,
      messages: [...targetThread.messages, ...newMessages],
    }

    const parentChat = targetThread.chatId
      ? chats.find(c => c.id === targetThread.chatId)
      : activeChat
    const mainHistory: AiChatMessage[] =
      includeMainContext && parentChat
        ? (() => {
            const sourceIdx = parentChat.messages.findIndex(m => m.id === targetThread.sourceId)
            const slice =
              sourceIdx === -1 ? parentChat.messages : parentChat.messages.slice(0, sourceIdx + 1)
            return serializeChatMessages(slice, { maxMessages: 8 })
          })()
        : []

    const sideHistory = serializeChatMessages([...targetThread.messages, userMsg], {
      keepLatestAttachments: true,
    })

    const apiMessages = withNotebookSystem(parentChat?.notebookId, [
      {
        role: 'system',
        content: `This is a branched side conversation exploring the following excerpt from the main discussion:\n\n"${targetThread.quote}"`,
      },
      ...mainHistory,
      ...sideHistory,
    ])

    setSideThread(updatedThread)
    setSavedThreads(prev => [
      updatedThread,
      ...prev.filter(thread => thread.id !== updatedThread.id),
    ])
    setSideInput('')
    setPendingSideAttachments([])

    const updateThreadReply = (nextText: string, nextReasoning: string) => {
      const nextAssistant: Message = {
        ...assistantMsg,
        text: nextText,
        reasoning: nextReasoning || undefined,
      }
      const nextMessages = [...targetThread.messages, userMsg, nextAssistant]
      setSideThread(prev =>
        prev?.id === targetThread.id ? { ...prev, messages: nextMessages } : prev,
      )
      setSavedThreads(prev =>
        prev.map(thread =>
          thread.id === targetThread.id ? { ...thread, messages: nextMessages } : thread,
        ),
      )
    }

    void streamWithLifecycle({
      abortRef: sideAbortRef,
      messages: apiMessages,
      model: threadModel,
      onStart: () => setStreamingSideMessageId(assistantMsg.id),
      onChunk: updateThreadReply,
      onPersist: (finalText, finalReasoning) => {
        const finalAssistant: Message = {
          ...assistantMsg,
          text: finalText,
          reasoning: finalReasoning || undefined,
        }
        const persistedMessages = [userMsg, finalAssistant]
        if (alreadySaved) {
          syncDb(api.appendSideThreadMessages(targetThread.id, persistedMessages))
        } else {
          syncDb(
            api.createSideThread({
              ...targetThread,
              messages: [...targetThread.messages, ...persistedMessages],
            }),
          )
        }
      },
      onRollback: () => {
        setSideThread(prev => (prev?.id === targetThread.id ? targetThread : prev))
        setSavedThreads(prev =>
          alreadySaved
            ? prev.map(thread => (thread.id === targetThread.id ? targetThread : thread))
            : prev.filter(thread => thread.id !== targetThread.id),
        )
        setSideInput(text)
        setPendingSideAttachments(sideAttachmentsToSend)
      },
      onFinally: () => setStreamingSideMessageId(null),
    })
  }

  async function handleLogout() {
    stopGenerating(true)
    try {
      await api.logout()
    } finally {
      for (const timer of notesSaveTimers.current.values()) {
        window.clearTimeout(timer)
      }
      notesSaveTimers.current.clear()
      setUser(null)
      setWorkspaceLoadedUserId(null)
      setOpenRouterModels([])
      setAccount(false)
      setChats([])
      setNotebooks([])
      setSavedThreads([])
      setActiveChatId(null)
      setActiveNotebookId(null)
      setPendingAttachments([])
      clearSideThreadState()
      setFocusMode(false)
      setFocusComposerOpen(false)
      setSearch('')
      setSearchOpen(false)
      setNotice('')
    }
  }

  function copyMessage(message: Message) {
    navigator.clipboard
      ?.writeText(message.text)
      .then(() => {
        setCopiedId(message.id)
        setTimeout(() => setCopiedId(null), 2000)
      })
      .catch(() => setNotice('Clipboard is unavailable in this browser.'))
  }

  const normalizedThreadSearch = search.trim().toLowerCase()
  const matchCount = normalizedThreadSearch
    ? messages.filter(
        m =>
          m.text.toLowerCase().includes(normalizedThreadSearch) ||
          m.branches?.some(
            b =>
              b.question.toLowerCase().includes(normalizedThreadSearch) ||
              b.answer.toLowerCase().includes(normalizedThreadSearch),
          ) ||
          m.attachments?.some(a => a.name.toLowerCase().includes(normalizedThreadSearch)),
      ).length
    : 0

  const themeToggle = (
    <button
      type="button"
      onClick={() => setDarkMode(value => !value)}
      aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={darkMode}
      title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
    >
      <Icon name={darkMode ? 'sun' : 'moon'} />
    </button>
  )

  return (
    <div
      style={{ colorScheme: darkMode ? 'dark' : 'light' }}
      className={`flex h-dvh min-h-[600px] overflow-hidden font-sans ${
        darkMode ? `dark ${DARK_THEME_CLASSES}` : LIGHT_THEME_CLASSES
      }`}
    >
      {authChecking ? (
        <div className="flex flex-1 items-center justify-center text-sm text-zinc-500 dark:text-zinc-400">
          Loading Arbor…
        </div>
      ) : !user ? (
        <AuthScreen darkMode={darkMode} themeToggle={themeToggle} onAuthenticated={setUser} />
      ) : workspaceLoading ? (
        <div className="flex flex-1 items-center justify-center text-sm text-zinc-500 dark:text-zinc-400">
          Loading your workspace…
        </div>
      ) : (
        <>
          {!focusMode && (
            <Sidebar
              open={sidebar}
              desktopOpen={desktopSidebar}
              user={user}
              chats={chats}
          notebooks={notebooks}
          activeChatId={activeChat?.id ?? null}
          activeNotebookId={activeNotebook?.id ?? null}
          savedThreads={savedThreads}
          activeSideThreadId={sideThread?.id ?? null}
          branchStorageError={branchStorageError}
          accountButtonRef={accountButton}
          themeToggle={themeToggle}
          onClose={() => setSidebar(false)}
          onHideDesktop={() => setDesktopSidebar(false)}
          onGoHome={goHome}
          onNewChat={newChat}
          onOpenInThreadSearch={() => {
            setSearchOpen(true)
            setSidebar(false)
          }}
          onEnterFocusMode={enterFocusMode}
          onOpenChat={openChat}
          onTogglePinChat={togglePinChat}
          onRenameChat={renameChat}
          onDownloadChat={downloadChat}
          onDeleteChat={deleteChat}
          onAssignChatNotebook={assignChatNotebook}
          onOpenNotebook={openNotebook}
          onCreateNotebook={createNotebook}
          onRenameNotebook={renameNotebook}
          onDeleteNotebook={deleteNotebook}
          onReopenSideThread={reopenSideThread}
          onDeleteSideThread={deleteSideThread}
          onOpenAccount={() => setAccount(true)}
        />
      )}

      <main
        className={`relative min-w-0 flex-1 flex-col ${
          sideThread && sidePanelOpen ? (sideMaximized ? 'hidden' : 'hidden md:flex') : 'flex'
        }`}
      >
        {!focusMode && (
          <button
            type="button"
            aria-label="Expand sidebar"
            title="Show sidebar (Ctrl+B)"
            onClick={() => {
              if (window.innerWidth >= 1024) setDesktopSidebar(true)
              else setSidebar(true)
            }}
            className={`${BUTTON_CLASS} ${
              desktopSidebar ? 'lg:hidden' : 'lg:flex'
            } absolute left-4 top-4 z-10 flex items-center justify-center px-2.5`}
          >
            <Icon name="panel" />
          </button>
        )}

        {!focusMode && (activeChat || (sideThread && !sidePanelOpen)) && (
          <div
            className={`absolute right-4 ${
              searchOpen && activeChat ? 'top-14' : 'top-4'
            } z-10 flex items-center gap-1`}
          >
            {activeChat && (
              <button
                type="button"
                aria-label="Download chat as Markdown"
                title="Download chat (.md)"
                onClick={() => downloadChat(activeChat.id)}
                className={`${BUTTON_CLASS} flex items-center justify-center px-2.5 text-zinc-600 dark:text-zinc-300`}
              >
                <Icon name="download" />
              </button>
            )}
            {sideThread && !sidePanelOpen && (
              <button
                type="button"
                aria-label="Show branch panel"
                title="Show branch panel"
                onClick={() => setSidePanelOpen(true)}
                className={`${BUTTON_CLASS} flex items-center justify-center px-2.5`}
              >
                <Icon name="panel" className="rotate-180" />
              </button>
            )}
          </div>
        )}

        {searchOpen && activeChat && (
          <div className="flex items-center gap-3 border-b border-black/10 px-6 py-2 dark:border-white/10">
            <Icon name="search" />
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Escape') {
                  setSearchOpen(false)
                  setSearch('')
                }
              }}
              placeholder="Find something in this conversation..."
              aria-label="Search conversation"
              className="min-h-11 min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {search
                ? `${matchCount} ${matchCount === 1 ? 'message' : 'messages'}`
                : 'Search this thread'}
            </span>
            <button
              type="button"
              aria-label="Close search"
              className={`${BUTTON_CLASS} px-3`}
              onClick={() => {
                setSearchOpen(false)
                setSearch('')
              }}
            >
              <Icon name="close" />
            </button>
          </div>
        )}

        {!activeChat ? (
          <div
            ref={startPageRef}
            className="relative flex flex-1 flex-col items-center justify-center overflow-y-auto px-5 pb-14"
          >
            <InteractiveDots containerRef={startPageRef} darkMode={darkMode} />

            <div className="relative z-10 w-full max-w-[680px]">
              {activeNotebook && (
                <div className="mb-2.5 flex items-center justify-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  <Icon name="book" className="h-3.5 w-3.5" />
                  <span>{activeNotebook.name}</span>
                </div>
              )}
              <h1 className="mb-6 text-center text-2xl font-medium tracking-tight sm:text-3xl">
                A small thought.
                <span className="block font-serif font-normal italic text-[rgb(51,72,172)] dark:text-[rgb(166,183,255)]">
                  Endless directions.
                </span>
              </h1>

              <ChatComposer
                input={input}
                model={model}
                availableModels={openRouterModels}
                effort={effort}
                attachments={pendingAttachments}
                modelOpen={modelOpen}
                isGenerating={streamingMessageId !== null}
                placeholder={
                  activeNotebook
                    ? `Ask inside ${activeNotebook.name}...`
                    : 'An idea, a question, a what if...'
                }
                composeRef={compose}
                modelPickerRef={modelPickerRef}
                leftIcon={focusMode ? 'collapse' : 'expand'}
                leftLabel={focusMode ? 'Exit focus mode' : 'Enter focus mode'}
                leftTitle={
                  focusMode ? 'Exit focus mode (Esc)' : 'Focus mode (Ctrl+Shift+F)'
                }
                onLeftClick={focusMode ? exitFocusMode : enterFocusMode}
                onInputChange={setInput}
                onAddFiles={files => void handleAddFiles(files)}
                onRemoveAttachment={handleRemoveAttachment}
                onSend={send}
                onStop={() => stopGenerating()}
                onToggleModelOpen={() => setModelOpen(prev => !prev)}
                onSelectModel={m => {
                  setModel(m)
                  setModelOpen(false)
                }}
                onSelectEffort={setEffort}
              />

              <p className="mt-3 text-center text-[10px] font-medium tracking-[0.22em] text-zinc-400 dark:text-zinc-500">
                ONE THOUGHT CAN GO ANYWHERE
              </p>

              {!user.hasOpenRouterKey && (
                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setAccount(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-indigo-700/20 bg-indigo-600/10 px-3.5 py-1.5 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-600/15 dark:border-[rgba(166,183,255,0.28)] dark:bg-[rgba(166,183,255,0.12)] dark:text-[rgb(166,183,255)]"
                  >
                    <Icon name="settings" className="h-3.5 w-3.5" />
                    Add your OpenRouter API key in Workspace settings to chat
                  </button>
                </div>
              )}

              {notebooks.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveNotebookId(null)}
                    aria-pressed={!activeNotebook}
                    className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      !activeNotebook
                        ? 'text-zinc-900 dark:text-zinc-100'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    Chat
                  </button>
                  {notebooks.map(nb => (
                    <button
                      key={nb.id}
                      type="button"
                      onClick={() => setActiveNotebookId(nb.id)}
                      aria-pressed={activeNotebook?.id === nb.id}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                        activeNotebook?.id === nb.id
                          ? 'text-zinc-900 dark:text-zinc-100'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      <Icon name="book" className="h-3 w-3" />
                      {nb.name}
                    </button>
                  ))}
                </div>
              )}

              {activeNotebook && (
                <div className="mt-8 space-y-4">
                  <details className="rounded-xl border border-black/10 p-3 dark:border-white/10">
                    <summary className="cursor-pointer text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Notebook instructions & notes
                    </summary>
                    <textarea
                      value={activeNotebook.notes ?? ''}
                      onChange={e => updateNotebookNotes(activeNotebook.id, e.target.value)}
                      placeholder="Add project context, goals, or rules for chats in this notebook..."
                      rows={3}
                      className="mt-2 w-full resize-none bg-transparent text-sm leading-5 outline-none"
                    />
                  </details>

                  {chats.some(c => c.notebookId === activeNotebook.id) && (
                    <div>
                      <p className="mb-2 px-1 text-[11px] font-medium tracking-wider text-zinc-400 dark:text-zinc-500">
                        CHATS IN THIS NOTEBOOK
                      </p>
                      <div className="space-y-1">
                        {chats
                          .filter(c => c.notebookId === activeNotebook.id)
                          .map(chat => (
                            <button
                              key={chat.id}
                              type="button"
                              onClick={() => openChat(chat.id)}
                              className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-zinc-700 transition-colors dark:text-zinc-300"
                            >
                              <span className="truncate font-medium">{chat.title}</span>
                              <span className="ml-3 shrink-0 text-xs text-zinc-400 dark:text-zinc-500">
                                {chat.messages.length} msgs
                              </span>
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            <div
              ref={chatScrollRef}
              onScroll={updateScrollIndicators}
              className="flex-1 overflow-y-auto px-5 md:px-10"
            >
              <div className="mx-auto max-w-[760px] pb-20 pt-8">
                {activeChat.notebookId &&
                  (() => {
                    const chatNotebook = notebooks.find(n => n.id === activeChat.notebookId)
                    if (!chatNotebook) return null
                    return (
                      <div className="mb-5">
                        <button
                          type="button"
                          onClick={() => openNotebook(chatNotebook.id)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-indigo-700/20 px-3 py-1 text-xs font-medium text-indigo-700 transition-colors dark:border-[rgba(166,183,255,0.25)] dark:text-[rgb(166,183,255)]"
                        >
                          <Icon name="book" className="h-3.5 w-3.5" />
                          <span>{chatNotebook.name}</span>
                        </button>
                      </div>
                    )
                  })()}
                {messages.map(message => (
                  <MessageItem
                    key={message.id}
                    message={message}
                    model={model}
                    availableModels={openRouterModels}
                    search={search}
                    now={now}
                    copiedId={copiedId}
                    isStreaming={streamingMessageId === message.id}
                    selection={selection}
                    branchTarget={branchTarget}
                    branchInput={branchInput}
                    sideThreadsForMessage={savedThreads.filter(
                      thread =>
                        (thread.chatId
                          ? thread.chatId === activeChat.id
                          : thread.chat === activeChat.title) && thread.sourceId === message.id,
                    )}
                    onCaptureSelection={captureSelection}
                    onToggleBranch={toggleBranch}
                    onDeleteBranch={deleteBranch}
                    onBranchInputChange={setBranchInput}
                    onAddBranch={addBranch}
                    onCancelBranch={() => {
                      setBranchTarget(null)
                      setSelection(null)
                      setBranchInput('')
                    }}
                    onCopyMessage={copyMessage}
                    onEditUserMessage={editAndResendMessage}
                    onRegenerateMessage={regenerateMessage}
                    onOpenSideThread={openSideThread}
                    onReopenSideThread={reopenSideThread}
                  />
                ))}
                <div id="conversation-end" />
              </div>
            </div>

            {(() => {
              const userPrompts = messages.filter(m => m.role === 'user')
              if (userPrompts.length < 2 && !showScrollDown) return null
              return (
                <PromptNavRail
                  prompts={userPrompts}
                  activePromptId={activePromptId}
                  onJump={scrollToPrompt}
                />
              )
            })()}

            {showScrollDown && (
              <button
                type="button"
                onClick={scrollToBottom}
                aria-label="Scroll to latest message"
                title="Jump to bottom (Ctrl+Down)"
                className="absolute bottom-20 left-1/2 z-20 flex h-9 w-9 -translate-x-1/2 cursor-pointer items-center justify-center rounded-full border border-[#d9dfd1] bg-white shadow-md transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <Icon name="arrow" className="h-4 w-4 rotate-180" />
              </button>
            )}

            {(!focusMode || focusComposerOpen) && (
              <footer className="shrink-0 bg-[#fbfcfa] px-5 pb-4 pt-2 md:px-10">
                <div className="mx-auto max-w-[760px]">
                  <ChatComposer
                    input={input}
                    model={model}
                    availableModels={openRouterModels}
                    effort={effort}
                    attachments={pendingAttachments}
                    modelOpen={modelOpen}
                    isGenerating={streamingMessageId !== null}
                    composeRef={compose}
                    modelPickerRef={modelPickerRef}
                    leftIcon={focusMode ? 'close' : 'expand'}
                    leftLabel={focusMode ? 'Hide chat bar' : 'Enter focus mode'}
                    leftTitle={focusMode ? 'Hide chat bar (Esc)' : 'Focus mode (Ctrl+Shift+F)'}
                    onLeftClick={focusMode ? () => setFocusComposerOpen(false) : enterFocusMode}
                    onInputChange={setInput}
                    onAddFiles={files => void handleAddFiles(files)}
                    onRemoveAttachment={handleRemoveAttachment}
                    onSend={send}
                    onStop={() => stopGenerating()}
                    onToggleModelOpen={() => setModelOpen(prev => !prev)}
                    onSelectModel={m => {
                      setModel(m)
                      setModelOpen(false)
                    }}
                    onSelectEffort={setEffort}
                  />
                </div>
              </footer>
            )}
          </>
        )}

        {activeChat && focusMode && !focusComposerOpen && (
          <div className="fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border border-[#d4dfd0] bg-white/95 p-1 shadow-lg backdrop-blur-sm">
            <button
              type="button"
              onClick={() => {
                setFocusComposerOpen(true)
                setTimeout(() => compose.current?.focus(), 0)
              }}
              className="flex h-9 cursor-pointer items-center gap-2 rounded-full px-3.5 text-xs font-medium hover:bg-[#f1f4ed] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <Icon name="chat" className="h-3.5 w-3.5" />
              Ask Arbor
            </button>
            <button
              type="button"
              onClick={exitFocusMode}
              aria-label="Exit focus mode"
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[#5c6854] hover:bg-[#f1f4ed] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <Icon name="collapse" className="h-3.5 w-3.5" />
              Exit focus
            </button>
          </div>
        )}

        {notice && (
          <div
            role="alert"
            className="absolute left-5 right-5 top-20 z-40 mx-auto flex max-w-xl items-center gap-3 rounded-xl border border-black/10 bg-white px-4 py-3 text-sm text-zinc-800 shadow-lg dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <span className="min-w-0 flex-1">{notice}</span>
            {(!user.hasOpenRouterKey || notice.toLowerCase().includes('api key')) && (
              <button
                type="button"
                onClick={() => {
                  setNotice('')
                  setAccount(true)
                }}
                className="shrink-0 cursor-pointer rounded-lg bg-indigo-600/10 px-3 py-1.5 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-600/15 dark:bg-[rgba(166,183,255,0.16)] dark:text-[rgb(166,183,255)]"
              >
                Workspace settings
              </button>
            )}
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={() => setNotice('')}
              className={`${BUTTON_CLASS} shrink-0 px-2`}
            >
              <Icon name="close" />
            </button>
          </div>
        )}
      </main>

      {sideThread && sidePanelOpen && (
        <SideThreadPanel
          sideThread={sideThread}
          model={model}
          availableModels={openRouterModels}
          sideInput={sideInput}
          attachments={pendingSideAttachments}
          now={now}
          branchStorageError={branchStorageError}
          maximized={sideMaximized}
          streamingMessageId={streamingSideMessageId}
          composeRef={sideCompose}
          endRef={sideEnd}
          themeToggle={themeToggle}
          onInputChange={setSideInput}
          onAddFiles={files => void handleAddSideFiles(files)}
          onRemoveAttachment={handleRemoveSideAttachment}
          onSend={sendSideMessage}
          onStop={() => stopSideGenerating()}
          onChangeModel={changeSideThreadModel}
          onToggleContext={toggleSideThreadContext}
          onToggleMaximize={() => setSideMaximized(prev => !prev)}
          onHide={() => {
            setSidePanelOpen(false)
            setSideMaximized(false)
          }}
          onDeleteThread={deleteSideThread}
          onClose={closeSideThread}
        />
      )}

      {selection && !branchTarget && (
        <div
          ref={askPopup}
          style={{ left: selection.x, top: selection.y }}
          className="fixed z-40 flex items-center gap-1 rounded-xl border border-indigo-700/20 bg-white p-1 shadow-lg dark:border-[rgba(166,183,255,0.25)]"
          onKeyDown={e => {
            if (e.key === 'Escape') setSelection(null)
          }}
        >
          <button
            type="button"
            onPointerDown={e => e.preventDefault()}
            onClick={() => setBranchTarget({ id: selection.id, quote: selection.quote })}
            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg bg-indigo-600/10 px-3.5 text-sm font-medium text-indigo-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:bg-[rgba(166,183,255,0.14)] dark:text-[rgb(166,183,255)]"
          >
            <Icon name="chat" className="h-3.5 w-3.5" />
            Ask
          </button>
          <button
            type="button"
            onPointerDown={e => e.preventDefault()}
            onClick={() => {
              const sourceMessage = messages.find(m => m.id === selection.id)
              if (sourceMessage) {
                openSideThread(sourceMessage, {
                  quote: selection.quote,
                  paragraph: selection.paragraph,
                })
              }
            }}
            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium text-zinc-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-zinc-200"
          >
            <Icon name="branch" className="h-3.5 w-3.5" />
            Branch
          </button>
        </div>
      )}

          {account && (
            <WorkspaceModal
              dialogRef={dialog}
              darkMode={darkMode}
              user={user}
              onUserUpdate={setUser}
              onLogout={handleLogout}
              onToggleTheme={() => setDarkMode(value => !value)}
              onClose={() => setAccount(false)}
            />
          )}
        </>
      )}
    </div>
  )
}
