import { useEffect, useRef, useState } from 'react'
import { Icon } from './components/Icon'
import { MessageItem } from './components/MessageItem'
import { Sidebar } from './components/Sidebar'
import { SideThreadPanel } from './components/SideThreadPanel'
import { WorkspaceModal } from './components/WorkspaceModal'
import { demoAnswerFor, INITIAL_CHATS, STARTING_MESSAGES } from './data/demoData'
import {
  BUTTON_CLASS,
  MODELS,
  type Branch,
  type Message,
  type ModelProvider,
  type SelectionPopup,
  type SideThread,
} from './types/chat'

export default function App() {
  const [darkMode, setDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem('thread-theme')
      if (saved === 'dark' || saved === 'light') return saved === 'dark'
    } catch {
      /* Use the system preference when browser storage is unavailable. */
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('thread-messages') || 'null') || STARTING_MESSAGES
    } catch {
      return STARTING_MESSAGES
    }
  })

  const [chats, setChats] = useState(INITIAL_CHATS)
  const [activeChat, setActiveChat] = useState(INITIAL_CHATS[0])
  const [model, setModel] = useState<ModelProvider>('ChatGPT')
  const [modelOpen, setModelOpen] = useState(false)
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [sidebar, setSidebar] = useState(false)
  const [branchTarget, setBranchTarget] = useState<{ id: number; quote: string } | null>(null)
  const [branchInput, setBranchInput] = useState('')
  const [selection, setSelection] = useState<SelectionPopup | null>(null)
  const [sideThread, setSideThread] = useState<SideThread | null>(null)
  const [savedThreads, setSavedThreads] = useState<SideThread[]>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('thread-saved-branches') || '[]')
      return Array.isArray(stored)
        ? stored.filter(
            (t: SideThread) =>
              t &&
              typeof t.id === 'number' &&
              typeof t.chat === 'string' &&
              typeof t.quote === 'string' &&
              Array.isArray(t.messages),
          )
        : []
    } catch {
      return []
    }
  })
  const [branchStorageError] = useState(() => {
    try {
      localStorage.setItem('__panda_storage_test', '1')
      localStorage.removeItem('__panda_storage_test')
      return false
    } catch {
      return true
    }
  })
  const [sideInput, setSideInput] = useState('')
  const [account, setAccount] = useState(false)
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const [notice, setNotice] = useState('')

  const sideCompose = useRef<HTMLTextAreaElement>(null)
  const sideEnd = useRef<HTMLDivElement>(null)
  const branchTrigger = useRef<HTMLElement | null>(null)
  const askPopup = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDivElement>(null)
  const accountButton = useRef<HTMLButtonElement>(null)
  const compose = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    document.title = 'Panda'
    document.documentElement.style.colorScheme = darkMode ? 'dark' : 'light'
    try {
      localStorage.setItem('thread-theme', darkMode ? 'dark' : 'light')
    } catch {
      /* Ignore storage write failures in private browsing. */
    }
  }, [darkMode])

  useEffect(() => {
    try {
      localStorage.setItem('thread-messages', JSON.stringify(messages))
    } catch {
      /* Ignore storage write failures in private browsing. */
    }
  }, [messages])

  useEffect(() => {
    try {
      localStorage.setItem('thread-saved-branches', JSON.stringify(savedThreads))
    } catch {
      /* Ignore storage write failures in private browsing. */
    }
  }, [savedThreads])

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

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        newChat()
      }
    }
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  })

  function send() {
    if (!input.trim()) return
    const text = input.trim()
    setMessages(prev => [
      ...prev,
      { id: Date.now(), role: 'user', text },
      { id: Date.now() + 1, role: 'assistant', text: demoAnswerFor(text) },
    ])
    setInput('')
    setTimeout(
      () => document.getElementById('conversation-end')?.scrollIntoView({ behavior: 'smooth' }),
      50,
    )
  }

  function newChat() {
    setSideThread(null)
    setSideInput('')
    setBranchTarget(null)
    setSelection(null)
    setBranchInput('')
    const title = `Untitled conversation ${chats.filter(c => c.startsWith('Untitled')).length + 1}`
    setChats(prev => [title, ...prev])
    setActiveChat(title)
    setMessages([])
    setSidebar(false)
    compose.current?.focus()
  }

  function openChat(title: string) {
    if (title === activeChat) return
    setSideThread(null)
    setSideInput('')
    setBranchTarget(null)
    setSelection(null)
    setBranchInput('')
    setActiveChat(title)
    setMessages(
      title === INITIAL_CHATS[0]
        ? STARTING_MESSAGES
        : [
            { id: Date.now(), role: 'user', text: title },
            { id: Date.now() + 1, role: 'assistant', text: demoAnswerFor(title) },
          ],
    )
    setSidebar(false)
    setSearch('')
  }

  function addBranch() {
    if (!branchTarget || !branchInput.trim()) return
    const branch: Branch = {
      id: Date.now(),
      quote: branchTarget.quote,
      question: branchInput,
      answer: demoAnswerFor(`${branchInput}\n\nRegarding: “${branchTarget.quote}”`),
      open: true,
      paragraph: selection?.id === branchTarget.id ? selection.paragraph : undefined,
    }
    setMessages(prev =>
      prev.map(m =>
        m.id === branchTarget.id ? { ...m, branches: [...(m.branches || []), branch] } : m,
      ),
    )
    setBranchTarget(null)
    setBranchInput('')
    setSelection(null)
  }

  function toggleBranch(branchId: number) {
    setMessages(prev =>
      prev.map(m => ({
        ...m,
        branches: m.branches?.map(b => (b.id === branchId ? { ...b, open: !b.open } : b)),
      })),
    )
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
      x: Math.max(12, Math.min(rect.left + rect.width / 2 - 42, window.innerWidth - 100)),
      y: rect.bottom + 56 < window.innerHeight ? rect.bottom + 6 : Math.max(12, rect.top - 50),
    })
    setBranchTarget(null)
    setBranchInput('')
  }

  function openSideThread(message: Message) {
    branchTrigger.current = document.activeElement as HTMLElement
    setSelection(null)
    setBranchTarget(null)
    setBranchInput('')
    setSideThread({
      id: Date.now(),
      chat: activeChat,
      sourceId: message.id,
      quote: message.text,
      messages: [],
    })
    setSideInput('')
  }

  function reopenSideThread(thread: SideThread) {
    branchTrigger.current = document.activeElement as HTMLElement
    setSelection(null)
    setBranchTarget(null)
    setSidebar(false)
    setSideThread(thread)
    setSideInput('')
  }

  function closeSideThread() {
    setSideThread(null)
    setSideInput('')
    requestAnimationFrame(() => branchTrigger.current?.focus())
  }

  function sendSideMessage() {
    if (!sideThread || !sideInput.trim()) return
    const text = sideInput.trim()
    const updatedThread: SideThread = {
      ...sideThread,
      messages: [
        ...sideThread.messages,
        { id: Date.now(), role: 'user', text },
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: demoAnswerFor(`${text}\n\nRegarding: “${sideThread.quote}”`),
        },
      ],
    }
    setSideThread(updatedThread)
    setSavedThreads(prev => [
      updatedThread,
      ...prev.filter(thread => thread.id !== updatedThread.id),
    ])
    setSideInput('')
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

  const matchCount = messages.filter(m =>
    m.text.toLowerCase().includes(search.trim().toLowerCase()),
  ).length
  const branchCount =
    messages.reduce((n, m) => n + (m.branches?.length || 0), 0) +
    savedThreads.filter(t => t.chat === activeChat).length

  const themeToggle = (
    <button
      type="button"
      onClick={() => setDarkMode(value => !value)}
      aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={darkMode}
      title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`${BUTTON_CLASS} flex h-11 w-11 shrink-0 items-center justify-center text-sm hover:bg-[#e5ebdf]`}
    >
      <Icon name={darkMode ? 'sun' : 'moon'} />
    </button>
  )

  return (
    <div
      style={{ colorScheme: darkMode ? 'dark' : 'light' }}
      className={`flex h-dvh min-h-[600px] overflow-hidden font-sans ${
        darkMode
          ? `bg-[#18181b] text-[#f0f0f3] selection:bg-[#354473]
        [&_[class*='bg-[#']]:bg-[#27272c]
        [&>aside[class][class]]:bg-[#111113]
        [&>aside[aria-label][class][class]]:bg-[#202023]
        [&_footer[class][class]]:bg-[#18181b]
        [&_.bg-white]:bg-[#242427] [&_[class*='hover:bg-white']:hover]:bg-[#303036]
        [&_[class*='text-[#']]:text-[#b8b8c2] [&_.text-slate-600]:text-[#b8b8c2]
        [&_[class*='border-[#']]:border-[#39393f]
        [&_h1]:text-[#fafafa] [&_h2]:text-[#fafafa] [&_h3]:text-[#fafafa] [&_strong]:text-[#f4f4f5]
        [&_textarea]:bg-transparent [&_textarea]:text-[#f0f0f3]
        [&_input]:text-[#f0f0f3] [&_input]:placeholder:text-[#a1a1af]
        [&_textarea]:placeholder:text-[#a1a1af]
        [&_button:hover]:bg-[#34343b]
        [&_button.text-white]:bg-[#a6b7ff] [&_button.text-white]:text-[#171b32]
        [&_button.text-white:hover]:bg-[#c0ccff]
        [&_button.text-white:disabled]:bg-[#3c3c45] [&_button.text-white:disabled]:text-[#bcbcc8]
        [&_button[aria-pressed=true]]:bg-[#30364f]
        [&_button[aria-current=page]]:bg-[#30303a] [&_button[aria-current=page]]:text-[#fafafa]
        [&_button[aria-current=page]_svg]:text-[#afbdff]
        [&_mark]:bg-[#bdcbff] [&_mark]:text-[#1c2340]
        [&_:focus-visible]:ring-[#a6b7ff]
        [&_a>span[class][class]]:bg-[#a6b7ff] [&_a>span[class][class]]:text-[#171b32]`
          : `bg-[#fafafa] text-[#27272a] selection:bg-[#dce3ff]
        [&_[class*='bg-[#']]:bg-[#f0f0f3] [&_aside[class][class]]:bg-[#f4f4f5]
        [&_footer[class][class]]:bg-[#fafafa]
        [&_[class*='text-[#']]:text-[#5c5c68] [&_[class*='border-[#']]:border-[#dedee5]
        [&_h1]:text-[#202024] [&_h2]:text-[#202024] [&_h3]:text-[#202024] [&_strong]:text-[#202024]
        [&_button:hover]:bg-[#e5e5eb]
        [&_button.text-white]:bg-[#3348ac] [&_button.text-white]:text-white
        [&_button.text-white:hover]:bg-[#293b90]
        [&_button.text-white:disabled]:bg-[#e0e0e7] [&_button.text-white:disabled]:text-[#60606d]
        [&_button[aria-current=page]]:bg-[#e3e6f5] [&_button[aria-current=page]]:text-[#293b90]
        [&_button[aria-pressed=true]]:bg-[#e3e6f5]
        [&_mark]:bg-[#dce3ff] [&_mark]:text-[#202b5c]
        [&_:focus-visible]:ring-[#5266c7]
        [&_a>span[class][class]]:bg-[#3348ac] [&_a>span[class][class]]:text-white`
      }`}
    >
      <Sidebar
        open={sidebar}
        chats={chats}
        activeChat={activeChat}
        savedThreads={savedThreads}
        activeSideThreadId={sideThread?.id ?? null}
        branchStorageError={branchStorageError}
        accountButtonRef={accountButton}
        onClose={() => setSidebar(false)}
        onGoHome={() => openChat(INITIAL_CHATS[0])}
        onNewChat={newChat}
        onOpenSearch={() => {
          setSearchOpen(true)
          setSidebar(false)
        }}
        onOpenChat={openChat}
        onReopenSideThread={reopenSideThread}
        onShowHowItWorks={() =>
          setNotice(
            'Select text and click Ask for an inline question. Use Branch from here to start a separate conversation in the right panel.',
          )
        }
        onOpenAccount={() => setAccount(true)}
      />

      <main className={`relative min-w-0 flex-1 flex-col ${sideThread ? 'hidden md:flex' : 'flex'}`}>
        <header className="flex min-h-[83px] items-center justify-between gap-4 border-b border-[#e9ece5] px-5 md:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open sidebar"
              onClick={() => setSidebar(true)}
              className={`${BUTTON_CLASS} px-2 lg:hidden`}
            >
              <Icon name="panel" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-medium">{activeChat}</h1>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-[#697464]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#7b956c]" />
                Saved on this device
                <span className="mx-1">·</span>
                {branchCount} {branchCount === 1 ? 'branch' : 'branches'}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 md:gap-2">
            {themeToggle}
            <span className="hidden rounded-md bg-[#f0f3eb] px-2 py-1 text-xs text-[#617052] md:block">
              Personal
            </span>
            <button
              type="button"
              aria-label="Search this conversation"
              aria-pressed={searchOpen}
              onClick={() => setSearchOpen(!searchOpen)}
              className={`${BUTTON_CLASS} px-3 hover:bg-[#eef2e9]`}
            >
              <Icon name="search" />
            </button>
            <span className="mx-1 h-5 w-px bg-[#dfe4d9]" />
            <button
              type="button"
              aria-label="Open workspace settings"
              onClick={() => setAccount(true)}
              className={`${BUTTON_CLASS} px-3 hover:bg-[#eef2e9]`}
            >
              <Icon name="settings" />
            </button>
          </div>
        </header>

        {searchOpen && (
          <div className="flex items-center gap-3 border-b border-[#e2e7dc] bg-[#f4f6ef] px-6 py-2">
            <Icon name="search" />
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Find something in this conversation..."
              aria-label="Search conversation"
              className="min-h-11 min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
            <span className="text-xs">
              {search ? `${matchCount} messages` : 'Search this thread'}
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

        <div className="flex-1 overflow-y-auto px-5 md:px-10">
          <div className="mx-auto max-w-[760px] pb-6 pt-9">
            <div className="mb-9 flex items-center justify-center gap-3 text-xs text-[#6d7568]">
              <span className="h-px w-10 bg-[#e1e6da]" />
              Today
              <span className="h-px w-10 bg-[#e1e6da]" />
            </div>

            {messages.length === 0 && (
              <div className="py-20 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e6eddf]">
                  <Icon name="branch" className="h-7 w-7" />
                </span>
                <h2 className="mt-5 text-3xl font-medium tracking-tight">
                  A little space to think.
                </h2>
                <p className="mt-3 text-sm text-[#65705e]">
                  Start a conversation. Follow your curiosity.
                </p>
              </div>
            )}

            {messages.map(message => (
              <MessageItem
                key={message.id}
                message={message}
                model={model}
                search={search}
                copiedId={copiedId}
                selection={selection}
                branchTarget={branchTarget}
                branchInput={branchInput}
                sideThreadsForMessage={savedThreads.filter(
                  thread => thread.chat === activeChat && thread.sourceId === message.id,
                )}
                onCaptureSelection={captureSelection}
                onToggleBranch={toggleBranch}
                onBranchInputChange={setBranchInput}
                onAddBranch={addBranch}
                onCancelBranch={() => {
                  setBranchTarget(null)
                  setSelection(null)
                  setBranchInput('')
                }}
                onCopyMessage={copyMessage}
                onOpenSideThread={openSideThread}
                onReopenSideThread={reopenSideThread}
              />
            ))}
            <div id="conversation-end" />
          </div>
        </div>

        <footer className="shrink-0 bg-[#fbfcfa] px-5 pb-5 pt-3 md:px-10">
          <div className="mx-auto max-w-[760px]">
            <div className="mb-4 flex items-center justify-center gap-2 text-xs text-[#6b765f]">
              <Icon name="branch" className="h-3.5 w-3.5" />
              <span>Select text, then click Ask to explore it inline.</span>
            </div>

            <div className="rounded-2xl border border-[#d9dfd1] bg-white p-3 shadow-[0_3px_16px_0_#344b3010]">
              <textarea
                ref={compose}
                aria-label="Message"
                placeholder="Where does your curiosity take you?"
                rows={2}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    send()
                  }
                }}
                className="w-full resize-none px-2 pt-2 text-sm leading-6 outline-none placeholder:text-[#77806f]"
              />
              <div className="flex items-center justify-between">
                <div className="relative flex items-center gap-2">
                  <button
                    type="button"
                    aria-expanded={modelOpen}
                    onClick={() => setModelOpen(!modelOpen)}
                    className={`${BUTTON_CLASS} flex items-center gap-2 px-2 text-sm hover:bg-[#f1f4ed]`}
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#e7eee0]">
                      <Icon name="spark" className="h-3.5 w-3.5" />
                    </span>
                    {model}
                    <Icon name="chevron" className="h-3 w-3 rotate-90" />
                  </button>
                  <span className="border-l border-[#e1e5dc] pl-3 text-xs text-[#707a67]">
                    Demo mode
                  </span>
                  {modelOpen && (
                    <div className="absolute bottom-14 left-0 w-52 rounded-xl border border-[#dbe3d3] bg-white p-2 shadow-lg">
                      <p className="px-3 py-2 text-xs text-[#68745c]">
                        Choose your thinking partner
                      </p>
                      {MODELS.map(m => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setModel(m)
                            setModelOpen(false)
                          }}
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
                  onClick={send}
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className={`${BUTTON_CLASS} flex w-11 items-center justify-center bg-[#34583d] text-white hover:bg-[#25432d] disabled:cursor-not-allowed disabled:bg-[#dce6d3] disabled:text-[#526845]`}
                >
                  <Icon name="arrow" className="h-5 w-5" />
                </button>
              </div>
            </div>

            <p className="mt-3 text-center text-xs text-[#78816f]">
              A clearer space for your thoughts. <span className="mx-1">·</span> Local preview · AI
              responses are simulated.
            </p>
          </div>
        </footer>

        {notice && (
          <div
            role="status"
            className="absolute left-5 right-5 top-24 z-40 mx-auto flex max-w-xl items-center gap-4 rounded-xl border border-[#cbd8bd] bg-[#edf4e6] p-4 text-sm shadow-md"
          >
            {notice}
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={() => setNotice('')}
              className={`${BUTTON_CLASS} ml-auto px-2`}
            >
              <Icon name="close" />
            </button>
          </div>
        )}
      </main>

      {sideThread && (
        <SideThreadPanel
          sideThread={sideThread}
          model={model}
          sideInput={sideInput}
          branchStorageError={branchStorageError}
          composeRef={sideCompose}
          endRef={sideEnd}
          themeToggle={themeToggle}
          onInputChange={setSideInput}
          onSend={sendSideMessage}
          onClose={closeSideThread}
        />
      )}

      {selection && !branchTarget && (
        <div
          ref={askPopup}
          style={{ left: selection.x, top: selection.y }}
          className="fixed z-40 rounded-xl border border-[#cad9be] bg-[#fbfdf8] p-1 shadow-[0_4px_20px_#263d2926]"
          onKeyDown={e => {
            if (e.key === 'Escape') setSelection(null)
          }}
        >
          <button
            type="button"
            onPointerDown={e => e.preventDefault()}
            onClick={() => setBranchTarget({ id: selection.id, quote: selection.quote })}
            className={`${BUTTON_CLASS} flex items-center gap-2 bg-[#e7efdf] px-4 text-sm font-medium text-[#31543c] hover:bg-[#dbe8cf]`}
          >
            <Icon name="spark" />
            Ask
          </button>
        </div>
      )}

      {account && <WorkspaceModal dialogRef={dialog} onClose={() => setAccount(false)} />}
    </div>
  )
}
