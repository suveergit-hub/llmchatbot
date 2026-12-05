import express from 'express'
import { db, dbPath } from './db.ts'
import {
  appendChatMessagesInDb,
  appendSideThreadMessagesInDb,
  createChatInDb,
  createSideThreadInDb,
  editMessageAndResendInDb,
  readWorkspace,
  seedWorkspaceIfEmpty,
  withTransaction,
} from './workspace.ts'

const app = express()
const PORT = Number(process.env.PORT ?? 3001)

// Middleware: automatically parses incoming JSON bodies (req.body)
app.use(express.json({ limit: '5mb' }))

app.get('/api/health', (_req, res) => {
  const row = db.prepare('SELECT 1 AS ok').get() as { ok: number }
  res.json({
    ok: row.ok === 1,
    database: 'sqlite',
    dbPath,
  })
})

app.get('/api/workspace', (_req, res) => {
  res.json(readWorkspace())
})

app.post('/api/workspace/seed', (req, res) => {
  res.json(seedWorkspaceIfEmpty(req.body ?? {}))
})

app.post('/api/notebooks', (req, res) => {
  const { id, name, notes = '' } = req.body ?? {}
  if (!id || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'id and name are required' })
    return
  }
  db.prepare('INSERT INTO notebooks (id, name, notes, created_at) VALUES (?, ?, ?, ?)').run(
    id,
    name.trim(),
    notes,
    Date.now(),
  )
  res.status(201).json({ id, name: name.trim(), notes })
})

app.patch('/api/notebooks/:id', (req, res) => {
  const id = String(req.params.id)
  const existing = db.prepare('SELECT id, name, notes FROM notebooks WHERE id = ?').get(id) as
    | { id: string; name: string; notes: string }
    | undefined

  if (!existing) {
    res.status(404).json({ error: 'Notebook not found' })
    return
  }

  const nextName = typeof req.body?.name === 'string' ? req.body.name : existing.name
  const nextNotes = typeof req.body?.notes === 'string' ? req.body.notes : existing.notes

  db.prepare('UPDATE notebooks SET name = ?, notes = ? WHERE id = ?').run(nextName, nextNotes, id)
  res.json({ id, name: nextName, notes: nextNotes })
})

app.delete('/api/notebooks/:id', (req, res) => {
  const id = String(req.params.id)
  db.prepare('DELETE FROM notebooks WHERE id = ?').run(id)
  res.json({ ok: true })
})

app.post('/api/chats', (req, res) => {
  const { id, title, pinned = false, notebookId, messages = [] } = req.body ?? {}
  if (!id || typeof title !== 'string') {
    res.status(400).json({ error: 'id and title are required' })
    return
  }
  createChatInDb({ id, title, pinned: Boolean(pinned), notebookId, messages })
  res.status(201).json({ id, title, pinned: Boolean(pinned), notebookId, messages })
})

app.patch('/api/chats/:id', (req, res) => {
  const id = String(req.params.id)
  const existing = db
    .prepare('SELECT id, title, pinned, notebook_id FROM chats WHERE id = ?')
    .get(id) as
    | { id: string; title: string; pinned: number; notebook_id: string | null }
    | undefined

  if (!existing) {
    res.status(404).json({ error: 'Chat not found' })
    return
  }

  const nextTitle = typeof req.body?.title === 'string' ? req.body.title : existing.title
  const nextPinned =
    typeof req.body?.pinned === 'boolean' ? (req.body.pinned ? 1 : 0) : existing.pinned
  const nextNotebookId =
    'notebookId' in (req.body ?? {}) ? (req.body.notebookId ?? null) : existing.notebook_id

  withTransaction(() => {
    db.prepare('UPDATE chats SET title = ?, pinned = ?, notebook_id = ?, updated_at = ? WHERE id = ?').run(
      nextTitle,
      nextPinned,
      nextNotebookId,
      Date.now(),
      id,
    )
    if (nextTitle !== existing.title) {
      db.prepare('UPDATE side_threads SET chat_title = ? WHERE chat_id = ?').run(nextTitle, id)
    }
  })

  res.json({
    id,
    title: nextTitle,
    pinned: nextPinned === 1,
    notebookId: nextNotebookId ?? undefined,
  })
})

app.delete('/api/chats/:id', (req, res) => {
  const id = String(req.params.id)
  db.prepare('DELETE FROM chats WHERE id = ?').run(id)
  res.json({ ok: true })
})

app.post('/api/chats/:id/messages', (req, res) => {
  const chatId = String(req.params.id)
  const exists=db.prepare('SELECT 1 FROM chats WHERE id = ?').get(chatId)
  if (!exists) {
    res.status(404).json({ error: 'Chat not found' })
    return
  }
  const { messages,title}=req.body ?? {}
  if(!Array.isArray(messages) || messages.length === 0){
    res.status(400).json({ error: 'messages array is required and cannot be empty' })
    return
  }
  appendChatMessagesInDb(chatId, messages, typeof title === 'string' ? title : undefined)
  res.status(201).json({ ok: true })
})

app.post('/api/chats/:id/messages/:messageId/edit', (req, res) => {
  const chatId = String(req.params.id)
  const messageId = Number(req.params.messageId)
  const { newText, editedAt, newReply } = req.body ?? {}
   if (
    !Number.isFinite(messageId) ||
    typeof newText !== 'string' ||
    typeof editedAt !== 'number' ||
    !newReply?.id
  ) {
    res.status(400).json({ error: 'Invalid edit payload' })
    return
  }
  
  const ok = editMessageAndResendInDb(chatId, messageId, newText, editedAt, newReply)
  if (!ok) {
    res.status(404).json({ error: 'Message not found' })
    return
  }
  res.json({ ok: true })
})

app.patch('/api/messages/:id', (req, res) => {
  const messageId = Number(req.params.id)
  const { text, createdAt } = req.body ?? {}
  if (!Number.isFinite(messageId) || typeof text !== 'string') {
    res.status(400).json({ error: 'Valid message id and text are required' })
    return
  }
  const updated = withTransaction(() => {
    const existing = db
      .prepare('SELECT chat_id FROM messages WHERE id = ?')
      .get(messageId) as { chat_id: string } | undefined
    if (!existing) return false
    db.prepare('UPDATE messages SET text = ?, created_at = ? WHERE id = ?').run(
      text,
      typeof createdAt === 'number' ? createdAt : Date.now(),
      messageId,
    )
    db.prepare('UPDATE chats SET updated_at = ? WHERE id = ?').run(Date.now(), existing.chat_id)
    return true
  })
  if (!updated) {
    res.status(404).json({ error: 'Message not found' })
    return
  }
  res.json({ ok: true })
})

app.post('/api/messages/:id/branches', (req, res) => {
  const messageId = Number(req.params.id)
  const { id ,quote , question, answer, open = true, paragraph, model } = req.body ?? {}
    if (
    !Number.isFinite(messageId) ||
    typeof id !== 'number' ||
    typeof quote !== 'string' ||
    typeof question !== 'string' ||
    typeof answer !== 'string'
  ) {
    res.status(400).json({ error: 'Invalid branch payload' })
    return
  }
   const exists = db.prepare('SELECT 1 FROM messages WHERE id = ?').get(messageId)
  if (!exists) {
    res.status(404).json({ error: 'Message not found' })
    return
  }
   db.prepare(
    'INSERT INTO branches (id, message_id, quote, question, answer, open, paragraph, model) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(
    id,
    messageId,
    quote,
    question,
    answer,
    open ? 1 : 0,
    typeof paragraph === 'number' ? paragraph : null,
    typeof model === 'string' ? model : null,
  )
   res.status(201).json({ id, quote, question, answer, open: Boolean(open), paragraph, model })
})

app.patch('/api/branches/:id', (req, res) => {
  const branchId = Number(req.params.id)
  if (!Number.isFinite(branchId) || typeof req.body?.open !== 'boolean') {
    res.status(400).json({ error: 'Valid branch id and boolean open are required' })
    return
  }
  const result = db
    .prepare('UPDATE branches SET open = ? WHERE id = ?')
    .run(req.body.open ? 1 : 0, branchId)
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Branch not found' })
    return
  }
  res.json({ id: branchId, open: req.body.open })
})

app.delete('/api/branches/:id', (req, res) => {
  const branchId = Number(req.params.id)
  if (!Number.isFinite(branchId)) {
    res.status(400).json({ error: 'Valid branch id is required' })
    return
  }
  db.prepare('DELETE FROM branches WHERE id = ?').run(branchId)
  res.json({ ok: true })
})

app.post('/api/side-threads', (req, res) => {
  const { id, chatId, chat, sourceId, paragraph, quote, model, includeMainContext = true, messages = [] } = req.body ?? {} 
  
   if (
    typeof id !== 'number' ||
    typeof chat !== 'string' ||
    typeof sourceId !== 'number' ||
    typeof quote !== 'string' ||
    !Array.isArray(messages)
  ) {
    res.status(400).json({ error: 'Invalid side thread payload' })
    return
  }
   createSideThreadInDb({
    id,
    chatId,
    chat,
    sourceId,
    paragraph,
    quote,
    model,
    includeMainContext,
    messages,
  })
  res.status(201).json({ok : true})
})

app.post('/api/side-threads/:id/messages', (req, res) => {
  const threadId = Number(req.params.id)
  const { messages } = req.body ?? {}
  if (!Number.isFinite(threadId) || !Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'Valid thread id and messages are required' })
    return
  }
  const ok = appendSideThreadMessagesInDb(threadId, messages)
  if (!ok) {
    res.status(404).json({ error: 'Side thread not found' })
    return
  }
  res.status(201).json({ ok: true })
})

app.patch('/api/side-threads/:id', (req, res) => {
  const threadId = Number(req.params.id)
  if (!Number.isFinite(threadId)) {
    res.status(400).json({ error: 'Valid thread id is required' })
    return
  }
  const existing = db
    .prepare('SELECT model, include_main_context FROM side_threads WHERE id = ?')
    .get(threadId) as { model: string | null; include_main_context: number } | undefined
  if (!existing) {
    res.status(404).json({ error: 'Side thread not found' })
    return
  }
  const nextModel = 'model' in (req.body ?? {}) ? (req.body.model ?? null) : existing.model
  const nextContext =
    typeof req.body?.includeMainContext === 'boolean'
      ? req.body.includeMainContext
        ? 1
        : 0
      : existing.include_main_context
  db.prepare('UPDATE side_threads SET model = ?, include_main_context = ? WHERE id = ?').run(
    nextModel,
    nextContext,
    threadId,
  )
  res.json({ ok: true })
})

app.delete('/api/side-threads/:id', (req, res) => {
  const threadId = Number(req.params.id)
  if (!Number.isFinite(threadId)) {
    res.status(400).json({ error: 'Valid thread id is required' })
    return
  }
  db.prepare('DELETE FROM side_threads WHERE id = ?').run(threadId)
  res.json({ ok: true })
})

app.listen(PORT, () => {
  console.log(`Arbor API listening at http://localhost:${PORT}`)
})