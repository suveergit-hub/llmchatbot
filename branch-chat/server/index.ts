import crypto from 'node:crypto'
import express from 'express'
import {
  clearSessionCookie,
  getAuthenticatedUser,
  maskApiKey,
  parseCookies,
  requireAuth,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  setSessionCookie,
  type AuthenticatedRequest,
} from './auth.ts'
import {
  createSessionToken,
  encryptSecret,
  hashPassword,
  hashToken,
  verifyPassword,
} from './crypto.ts'
import { db, dbPath } from './db.ts'
import {
  buildOpenRouterContent,
  fetchOpenRouterModels,
  getUserOpenRouterKey,
  resolveOpenRouterModel,
  streamOpenRouterChat,
  type EffortLevel,
  type IncomingAttachment,
  type OpenRouterMessage,
} from './openrouter.ts'
import {
  appendChatMessagesInDb,
  appendSideThreadMessagesInDb,
  claimLegacyWorkspace,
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
app.use(express.json({ limit: '20mb' }))

app.get('/api/health', (_req, res) => {
  const row = db.prepare('SELECT 1 AS ok').get() as { ok: number }
  res.json({
    ok: row.ok === 1,
    database: 'sqlite',
    dbPath,
  })
})

// --- Auth & Account ---
app.get('/api/auth/me', (req, res) => {
  res.json({ user: getAuthenticatedUser(req) })
})

app.post('/api/auth/register', async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''

  if (!name || !email.includes('@') || password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Name, valid email, and a 6–128 char password are required' })
    return
  }

  const existing = db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)
  if (existing) {
    res.status(409).json({ error: 'An account with that email already exists' })
    return
  }

  const passwordHash = await hashPassword(password)
  const userId = `user-${crypto.randomUUID()}`
  const token = createSessionToken()

  withTransaction(() => {
    db.prepare(
      'INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
    ).run(userId, name, email, passwordHash, Date.now())

    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
      hashToken(token),
      userId,
      Date.now() + SESSION_TTL_MS,
    )
  })

  claimLegacyWorkspace(userId)
  setSessionCookie(res, token)

  res.status(201).json({
    user: { id: userId, name, email, hasOpenRouterKey: false, openRouterKeyHint: null },
  })
})

app.post('/api/auth/login', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''

  const row = db
    .prepare('SELECT id, name, email, password_hash FROM users WHERE email = ?')
    .get(email) as { id: string; name: string; email: string; password_hash: string } | undefined

  const valid = row ? await verifyPassword(password, row.password_hash) : false
  if (!row || !valid) {
    res.status(401).json({ error: 'Invalid email or password' })
    return
  }

  const token = createSessionToken()
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    hashToken(token),
    row.id,
    Date.now() + SESSION_TTL_MS,
  )

  setSessionCookie(res, token)
  const user = getAuthenticatedUser({
    headers: { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` },
  } as express.Request)
  res.json({ user })
})

app.put('/api/account/openrouter-key', requireAuth, (req: AuthenticatedRequest, res) => {
  const apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : ''
  if (apiKey.length < 12) {
    res.status(400).json({ error: 'Please enter a valid OpenRouter API key' })
    return
  }

  const encrypted = encryptSecret(apiKey)
  db.prepare('UPDATE users SET openrouter_key_enc = ? WHERE id = ?').run(encrypted, req.user!.id)
  res.json({ hasOpenRouterKey: true, openRouterKeyHint: maskApiKey(apiKey) })
})

app.post('/api/auth/logout',(req , res) => {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME]
  if(token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token))
  clearSessionCookie(res)
res.json({ok : true})
})

app.delete('/api/account/openrouter-key', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('UPDATE users SET openrouter_key_enc = NULL WHERE id = ?').run(req.user!.id)
  res.json({ hasOpenRouterKey: false, openRouterKeyHint: null })
})

app.get('/api/workspace', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json(readWorkspace(req.user!.id))
})

app.post('/api/workspace/seed', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json(seedWorkspaceIfEmpty(req.user!.id, req.body ?? {}))
})

app.post('/api/notebooks', requireAuth, (req: AuthenticatedRequest, res) => {
  const { id, name, notes = '' } = req.body ?? {}
  if (!id || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'id and name are required' })
    return
  }
  db.prepare('INSERT INTO notebooks (id, user_id, name, notes, created_at) VALUES (?, ?, ?, ?, ?)').run(
    id,
    req.user!.id,
    name.trim(),
    notes,
    Date.now(),
  )
  res.status(201).json({ id, name: name.trim(), notes })
})

app.patch('/api/notebooks/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id)
  const userId = req.user!.id
  const existing = db
    .prepare('SELECT id, name, notes FROM notebooks WHERE id = ? AND user_id = ?')
    .get(id, userId) as { id: string; name: string; notes: string } | undefined

  if (!existing) {
    res.status(404).json({ error: 'Notebook not found' })
    return
  }

  const nextName = typeof req.body?.name === 'string' ? req.body.name : existing.name
  const nextNotes = typeof req.body?.notes === 'string' ? req.body.notes : existing.notes

  db.prepare('UPDATE notebooks SET name = ?, notes = ? WHERE id = ? AND user_id = ?').run(
    nextName,
    nextNotes,
    id,
    userId,
  )
  res.json({ id, name: nextName, notes: nextNotes })
})

app.delete('/api/notebooks/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id)
  db.prepare('DELETE FROM notebooks WHERE id = ? AND user_id = ?').run(id, req.user!.id)
  res.json({ ok: true })
})

app.post('/api/chats', requireAuth, (req: AuthenticatedRequest, res) => {
  const { id, title, pinned = false, notebookId, messages = [] } = req.body ?? {}
  if (!id || typeof title !== 'string') {
    res.status(400).json({ error: 'id and title are required' })
    return
  }
  createChatInDb(req.user!.id, { id, title, pinned: Boolean(pinned), notebookId, messages })
  res.status(201).json({ id, title, pinned: Boolean(pinned), notebookId, messages })
})

app.patch('/api/chats/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id)
  const userId = req.user!.id
  const existing = db
    .prepare('SELECT id, title, pinned, notebook_id FROM chats WHERE id = ? AND user_id = ?')
    .get(id, userId) as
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
    db.prepare(
      'UPDATE chats SET title = ?, pinned = ?, notebook_id = ?, updated_at = ? WHERE id = ? AND user_id = ?',
    ).run(nextTitle, nextPinned, nextNotebookId, Date.now(), id, userId)
    if (nextTitle !== existing.title) {
      db.prepare('UPDATE side_threads SET chat_title = ? WHERE chat_id = ? AND user_id = ?').run(
        nextTitle,
        id,
        userId,
      )
    }
  })

  res.json({
    id,
    title: nextTitle,
    pinned: nextPinned === 1,
    notebookId: nextNotebookId ?? undefined,
  })
})

app.delete('/api/chats/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id)
  db.prepare('DELETE FROM chats WHERE id = ? AND user_id = ?').run(id, req.user!.id)
  res.json({ ok: true })
})

app.post('/api/chats/:id/messages', requireAuth, (req: AuthenticatedRequest, res) => {
  const chatId = String(req.params.id)
  const { messages, title } = req.body ?? {}
  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'messages array is required and cannot be empty' })
    return
  }
  const ok = appendChatMessagesInDb(
    req.user!.id,
    chatId,
    messages,
    typeof title === 'string' ? title : undefined,
  )
  if (!ok) {
    res.status(404).json({ error: 'Chat not found' })
    return
  }
  res.status(201).json({ ok: true })
})

app.post('/api/chats/:id/messages/:messageId/edit', requireAuth, (req: AuthenticatedRequest, res) => {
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

  const ok = editMessageAndResendInDb(req.user!.id, chatId, messageId, newText, editedAt, newReply)
  if (!ok) {
    res.status(404).json({ error: 'Message not found' })
    return
  }
  res.json({ ok: true })
})

app.patch('/api/messages/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const messageId = Number(req.params.id)
  const { text, createdAt } = req.body ?? {}
  if (!Number.isFinite(messageId) || typeof text !== 'string') {
    res.status(400).json({ error: 'Valid message id and text are required' })
    return
  }
  const updated = withTransaction(() => {
    const existing = db
      .prepare(
        `SELECT m.chat_id
         FROM messages m
         JOIN chats c ON c.id = m.chat_id
         WHERE m.id = ? AND c.user_id = ?`,
      )
      .get(messageId, req.user!.id) as { chat_id: string } | undefined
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

app.post('/api/messages/:id/branches', requireAuth, (req: AuthenticatedRequest, res) => {
  const messageId = Number(req.params.id)
  const { id, quote, question, answer, open = true, paragraph, model } = req.body ?? {}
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
  const exists = db
    .prepare(
      `SELECT 1
       FROM messages m
       JOIN chats c ON c.id = m.chat_id
       WHERE m.id = ? AND c.user_id = ?`,
    )
    .get(messageId, req.user!.id)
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

app.patch('/api/branches/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const branchId = Number(req.params.id)
  if (!Number.isFinite(branchId) || typeof req.body?.open !== 'boolean') {
    res.status(400).json({ error: 'Valid branch id and boolean open are required' })
    return
  }
  const result = db
    .prepare(
      `UPDATE branches
       SET open = ?
       WHERE id = ?
         AND message_id IN (
           SELECT m.id FROM messages m JOIN chats c ON c.id = m.chat_id WHERE c.user_id = ?
         )`,
    )
    .run(req.body.open ? 1 : 0, branchId, req.user!.id)
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Branch not found' })
    return
  }
  res.json({ id: branchId, open: req.body.open })
})

app.delete('/api/branches/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const branchId = Number(req.params.id)
  if (!Number.isFinite(branchId)) {
    res.status(400).json({ error: 'Valid branch id is required' })
    return
  }
  db.prepare(
    `DELETE FROM branches
     WHERE id = ?
       AND message_id IN (
         SELECT m.id FROM messages m JOIN chats c ON c.id = m.chat_id WHERE c.user_id = ?
       )`,
  ).run(branchId, req.user!.id)
  res.json({ ok: true })
})

app.post('/api/side-threads', requireAuth, (req: AuthenticatedRequest, res) => {
  const {
    id,
    chatId,
    chat,
    sourceId,
    paragraph,
    quote,
    model,
    includeMainContext = true,
    messages = [],
  } = req.body ?? {}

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
  createSideThreadInDb(req.user!.id, {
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
  res.status(201).json({ ok: true })
})

app.post('/api/side-threads/:id/messages', requireAuth, (req: AuthenticatedRequest, res) => {
  const threadId = Number(req.params.id)
  const { messages } = req.body ?? {}
  if (!Number.isFinite(threadId) || !Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'Valid thread id and messages are required' })
    return
  }
  const ok = appendSideThreadMessagesInDb(req.user!.id, threadId, messages)
  if (!ok) {
    res.status(404).json({ error: 'Side thread not found' })
    return
  }
  res.status(201).json({ ok: true })
})

app.patch('/api/side-threads/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const threadId = Number(req.params.id)
  if (!Number.isFinite(threadId)) {
    res.status(400).json({ error: 'Valid thread id is required' })
    return
  }
  const userId = req.user!.id
  const existing = db
    .prepare('SELECT model, include_main_context FROM side_threads WHERE id = ? AND user_id = ?')
    .get(threadId, userId) as { model: string | null; include_main_context: number } | undefined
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
  db.prepare(
    'UPDATE side_threads SET model = ?, include_main_context = ? WHERE id = ? AND user_id = ?',
  ).run(nextModel, nextContext, threadId, userId)
  res.json({ ok: true })
})

app.delete('/api/side-threads/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const threadId = Number(req.params.id)
  if (!Number.isFinite(threadId)) {
    res.status(400).json({ error: 'Valid thread id is required' })
    return
  }
  db.prepare('DELETE FROM side_threads WHERE id = ? AND user_id = ?').run(threadId, req.user!.id)
  res.json({ ok: true })
})

// --- AI Models & Streaming (OpenRouter SSE) ---
const VALID_EFFORTS = new Set<EffortLevel>(['auto', 'low', 'medium', 'high'])

app.get('/api/ai/models', requireAuth, async (_req: AuthenticatedRequest, res) => {
  try {
    const models = await fetchOpenRouterModels()
    res.json({ models })
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Could not load OpenRouter models',
    })
  }
})

function sanitizeAttachments(raw: unknown): IncomingAttachment[] {
  if (!Array.isArray(raw)) return []
  return raw.filter((item): item is IncomingAttachment => {
    if (!item || typeof item !== 'object') return false
    const att = item as IncomingAttachment
    if (typeof att.name !== 'string' || typeof att.mimeType !== 'string' || typeof att.data !== 'string') {
      return false
    }
    if (att.kind === 'image') return att.data.startsWith('data:image/')
    if (att.kind === 'pdf') return att.data.startsWith('data:application/pdf')
    return att.kind === 'text'
  })
}

app.post('/api/ai/stream', requireAuth, async (req: AuthenticatedRequest, res) => {
  const apiKey = getUserOpenRouterKey(req.user!.id)
  if (!apiKey) {
    res.status(400).json({ error: 'Please add your OpenRouter API key in Workspace settings first.' })
    return
  }

  const rawMessages: unknown[] = Array.isArray(req.body?.messages) ? req.body.messages : []
  const cleanMessages: OpenRouterMessage[] = rawMessages
    .filter(
      (
        m: unknown,
      ): m is {
        role: 'system' | 'user' | 'assistant'
        content: string
        attachments?: unknown
      } =>
        Boolean(m) &&
        typeof (m as { content?: unknown }).content === 'string' &&
        ((m as { role?: unknown }).role === 'system' ||
          (m as { role?: unknown }).role === 'user' ||
          (m as { role?: unknown }).role === 'assistant'),
    )
    .map(m => ({
      role: m.role,
      content:
        m.role === 'user'
          ? buildOpenRouterContent(m.content, sanitizeAttachments(m.attachments))
          : m.content,
    }))
    .filter(m => (typeof m.content === 'string' ? m.content.trim().length > 0 : m.content.length > 0))

  if (cleanMessages.length === 0) {
    res.status(400).json({ error: 'At least one message is required' })
    return
  }

  const rawEffort = req.body?.effort
  const effort: EffortLevel = VALID_EFFORTS.has(rawEffort) ? rawEffort : 'auto'
  const model = resolveOpenRouterModel(
    typeof req.body?.model === 'string' ? req.body.model : undefined,
    effort,
  )

  const controller = new AbortController()
  res.on('close', () => {
    if (!res.writableEnded) controller.abort()
  })

  function ensureSseHeaders() {
    if (res.headersSent) return
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')
    res.flushHeaders()
  }

  try {
    await streamOpenRouterChat({
      apiKey,
      model,
      messages: cleanMessages,
      effort,
      signal: controller.signal,
      onDelta: chunk => {
        ensureSseHeaders()
        res.write(`data: ${JSON.stringify(chunk)}\n\n`)
      },
    })

    ensureSseHeaders()
    res.write('data: {"done":true}\n\n')
    res.end()
  } catch (err) {
    if (controller.signal.aborted) {
      res.end()
      return
    }
    const message = err instanceof Error ? err.message : 'Streaming failed'
    if (!res.headersSent) {
      res.status(502).json({ error: message })
      return
    }
    res.write(`data: ${JSON.stringify({ error: message })}\n\n`)
    res.end()
  }
})

app.listen(PORT, () => {
  console.log(`Arbor API listening at http://localhost:${PORT}`)
})