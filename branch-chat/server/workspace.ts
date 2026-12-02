import { db } from './db.ts'

// Shapes matching what SQLite stores in each table
interface NotebookRow {
  id: string
  name: string
  notes: string
}

interface ChatRow {
  id: string
  title: string
  pinned: number // 0 or 1 in SQLite
  notebook_id: string | null
}

interface MessageRow {
  id: number
  chat_id: string
  role: 'user' | 'assistant'
  text: string
  created_at: number | null
}

interface BranchRow {
  id: number
  message_id: number
  quote: string
  question: string
  answer: string
  open: number // 0 or 1 in SQLite
  paragraph: number | null
  model: string | null
}

interface SideThreadRow {
  id: number
  chat_id: string | null
  chat_title: string
  source_id: number
  paragraph: number | null
  quote: string
  model: string | null
  include_main_context: number // 0 or 1 in SQLite
}

interface SideThreadMessageRow {
  id: number
  side_thread_id: number
  role: 'user' | 'assistant'
  text: string
  created_at: number | null
}

export function readWorkspace() {
  const notebookRows = db
    .prepare('SELECT id, name, notes FROM notebooks ORDER BY created_at ASC')
    .all() as unknown as NotebookRow[]

  const chatRows = db
    .prepare('SELECT id, title, pinned, notebook_id FROM chats ORDER BY updated_at DESC, created_at DESC')
    .all() as unknown as ChatRow[]

  const messageRows = db
    .prepare('SELECT id, chat_id, role, text, created_at FROM messages ORDER BY chat_id, position ASC, id ASC')
    .all() as unknown as MessageRow[]

  const branchRows = db
    .prepare('SELECT id, message_id, quote, question, answer, open, paragraph, model FROM branches ORDER BY message_id, id ASC')
    .all() as unknown as BranchRow[]

  const sideThreadRows = db
    .prepare('SELECT id, chat_id, chat_title, source_id, paragraph, quote, model, include_main_context FROM side_threads ORDER BY id DESC')
    .all() as unknown as SideThreadRow[]

  const sideMsgRows = db
    .prepare('SELECT id, side_thread_id, role, text, created_at FROM side_thread_messages ORDER BY side_thread_id, position ASC, id ASC')
    .all() as unknown as SideThreadMessageRow[]

  // 1. Group branches by their parent message_id
  const branchesByMessage = new Map<number, object[]>()
  for (const row of branchRows) {
    const list = branchesByMessage.get(row.message_id) ?? []
    list.push({
      id: row.id,
      quote: row.quote,
      question: row.question,
      answer: row.answer,
      open: row.open === 1,
      paragraph: row.paragraph ?? undefined,
      model: row.model ?? undefined,
    })
    branchesByMessage.set(row.message_id, list)
  }

  // 2. Group messages (with their attached branches) by chat_id
  const messagesByChat = new Map<string, object[]>()
  for (const row of messageRows) {
    const branches = branchesByMessage.get(row.id)
    const list = messagesByChat.get(row.chat_id) ?? []
    list.push({
      id: row.id,
      role: row.role,
      text: row.text,
      createdAt: row.created_at ?? undefined,
      branches: branches && branches.length > 0 ? branches : undefined,
    })
    messagesByChat.set(row.chat_id, list)
  }

  // 3. Group side-thread messages by side_thread_id
  const messagesBySideThread = new Map<number, object[]>()
  for (const row of sideMsgRows) {
    const list = messagesBySideThread.get(row.side_thread_id) ?? []
    list.push({
      id: row.id,
      role: row.role,
      text: row.text,
      createdAt: row.created_at ?? undefined,
    })
    messagesBySideThread.set(row.side_thread_id, list)
  }

  // 4. Assemble the final JSON shape React expects
  const notebooks = notebookRows.map(row => ({
    id: row.id,
    name: row.name,
    notes: row.notes,
  }))

  const chats = chatRows.map(row => ({
    id: row.id,
    title: row.title,
    pinned: row.pinned === 1,
    notebookId: row.notebook_id ?? undefined,
    messages: messagesByChat.get(row.id) ?? [],
  }))

  const savedThreads = sideThreadRows.map(row => ({
    id: row.id,
    chatId: row.chat_id ?? undefined,
    chat: row.chat_title,
    sourceId: row.source_id,
    paragraph: row.paragraph ?? undefined,
    quote: row.quote,
    model: row.model ?? undefined,
    includeMainContext: row.include_main_context === 1,
    messages: messagesBySideThread.get(row.id) ?? [],
  }))

  return { notebooks, chats, savedThreads }
}