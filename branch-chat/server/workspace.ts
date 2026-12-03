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

export function withTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try{
    const result= fn()
    db.exec('COMMIT')
    return result
  }
  catch(err){
    db.exec('ROLLBACK')
    throw err
  }
}

export interface InputBranch {
  id: number
  quote: string
  question: string
  answer: string
  open: boolean
  paragraph?: number
  model?: string
}

export interface InputMessage {
  id: number
  role: 'user' | 'assistant'
  text: string
  createdAt?: number
  branches?: InputBranch[]
} 

function insertMessagesForChat(chatId: string, messages: InputMessage[], startPos = 0) {
  const insertMessage = db.prepare('INSERT INTO messages (id,chat_id, role, text, created_at, position) VALUES (?, ?, ?, ?, ?, ?)')
  const insertBranch = db.prepare('INSERT INTO branches (id, message_id, quote, question, answer, open, paragraph, model) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')

  for(let i=0;i < messages.length; i++)
  {
    const m=messages[i]
    insertMessage.run(m.id, chatId, m.role, m.text, m.createdAt ?? null,startPos+ i)

     for(const b of m.branches ?? [])
     {
      insertBranch.run(b.id, m.id, b.quote, b.question, b.answer, b.open ? 1 : 0, b.paragraph ?? null, b.model ?? null)
     }
  }
}

export interface InputChat {
  id: string
  title: string
  pinned: boolean
  notebookId?: string
  messages: InputMessage[]
}

export function createChatInDb(chat: InputChat) {
  const now=Date.now()
  withTransaction(()=>{
    db.prepare('INSERT INTO chats (id, title, pinned, notebook_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(chat.id, chat.title, chat.pinned ? 1 : 0, chat.notebookId ?? null, now, now)
    insertMessagesForChat(chat.id, chat.messages)
  })
}

export function appendChatMessagesInDb(chatId: string, messages: InputMessage[], newTitle?: string) {
  withTransaction(() => {
    const row = db
      .prepare('SELECT COALESCE(MAX(position), -1) AS maxPos FROM messages WHERE chat_id = ?')
      .get(chatId) as { maxPos: number }

    insertMessagesForChat(chatId, messages, row.maxPos + 1)

    if (newTitle) {
      db.prepare('UPDATE chats SET title = ?, updated_at = ? WHERE id = ?').run(
        newTitle,
        Date.now(),
        chatId,
      )
    } else {
      db.prepare('UPDATE chats SET updated_at = ? WHERE id = ?').run(Date.now(), chatId)
    }
  })
}

export function editMessageAndResendInDb(
  chatId: string,
  messageId: number,
  newText: string,
  editedAt: number,
  newReply: InputMessage,
): boolean {
  return withTransaction(() => {
    const row = db
      .prepare('SELECT position FROM messages WHERE id = ? AND chat_id = ?')
      .get(messageId, chatId) as { position: number } | undefined

    if (!row) return false

    db.prepare('DELETE FROM messages WHERE chat_id = ? AND position > ?').run(chatId, row.position)
    db.prepare('UPDATE messages SET text = ?, created_at = ? WHERE id = ?').run(
      newText,
      editedAt,
      messageId,
    )
    insertMessagesForChat(chatId, [newReply], row.position + 1)
    db.prepare('UPDATE chats SET updated_at = ? WHERE id = ?').run(Date.now(), chatId)
    return true
  })
}

export interface InputSideThread {
  id: number
  chatId?: string
  chat: string
  sourceId: number
  paragraph?: number
  quote: string
  model?: string
  includeMainContext?: boolean
  messages: InputMessage[]
}

function insertSideThreadMessages(threadId: number, messages: InputMessage[], startPos = 0) {
  const insertSideMsg = db.prepare(
    'INSERT INTO side_thread_messages (id, side_thread_id, role, text, created_at, position) VALUES (?, ?, ?, ?, ?, ?)',
  )
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i]
    insertSideMsg.run(m.id, threadId, m.role, m.text, m.createdAt ?? null, startPos + i)
  }
}

export function createSideThreadInDb(thread: InputSideThread) {
  withTransaction(() => {
    db.prepare(
      `INSERT INTO side_threads (id, chat_id, chat_title, source_id, paragraph, quote, model, include_main_context)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      thread.id,
      thread.chatId ?? null,
      thread.chat,
      thread.sourceId,
      thread.paragraph ?? null,
      thread.quote,
      thread.model ?? null,
      (thread.includeMainContext ?? true) ? 1 : 0,
    )

    insertSideThreadMessages(thread.id, thread.messages)
  })
}

export function appendSideThreadMessagesInDb(threadId: number, messages: InputMessage[]): boolean {
  return withTransaction(() => {
    const exists = db.prepare('SELECT 1 FROM side_threads WHERE id = ?').get(threadId)
    if (!exists) return false

    const row = db
      .prepare('SELECT COALESCE(MAX(position), -1) AS maxPos FROM side_thread_messages WHERE side_thread_id = ?')
      .get(threadId) as { maxPos: number }

    
    insertSideThreadMessages(threadId, messages, row.maxPos + 1)
    return true
  })
}

export interface InputNotebook {
  id: string
  name: string
  notes?: string
}

export function seedWorkspaceIfEmpty(data: {
  notebooks?: InputNotebook[]
  chats?: InputChat[]
  savedThreads?: InputSideThread[]
}) {
  return withTransaction(() => {
    const existingChats = (
      db.prepare('SELECT COUNT(*) AS count FROM chats').get() as { count: number }
    ).count
    const existingNotebooks = (
      db.prepare('SELECT COUNT(*) AS count FROM notebooks').get() as { count: number }
    ).count

    if (existingChats > 0 || existingNotebooks > 0) {
      return { seeded: false, workspace: readWorkspace() }
    }

    const now = Date.now()
    const insertNotebook = db.prepare(
      'INSERT INTO notebooks (id, name, notes, created_at) VALUES (?, ?, ?, ?)',
    )
    for (const nb of data.notebooks ?? []) {
      insertNotebook.run(nb.id, nb.name, nb.notes ?? '', now)
    }

    const insertChat = db.prepare(
      'INSERT INTO chats (id, title, pinned, notebook_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
    for (const chat of data.chats ?? []) {
      insertChat.run(chat.id, chat.title, chat.pinned ? 1 : 0, chat.notebookId ?? null, now, now)
      insertMessagesForChat(chat.id, chat.messages)
    }

    const insertSideThread = db.prepare(
      `INSERT INTO side_threads (id, chat_id, chat_title, source_id, paragraph, quote, model, include_main_context)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const thread of data.savedThreads ?? []) {
      insertSideThread.run(
        thread.id,
        thread.chatId ?? null,
        thread.chat,
        thread.sourceId,
        thread.paragraph ?? null,
        thread.quote,
        thread.model ?? null,
        (thread.includeMainContext ?? true) ? 1 : 0,
      )
      insertSideThreadMessages(thread.id, thread.messages)
    }

    return { seeded: true, workspace: readWorkspace() }
  })
}