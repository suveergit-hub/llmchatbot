import express from 'express'
import { db, dbPath } from './db.ts'
import { readWorkspace } from './workspace.ts'
const app = express()
const PORT = Number(process.env.PORT ?? 3001)
// Middleware: automatically parses incoming JSON bodies (req.body)
app.use(express.json())

// Middleware: automatically parses incoming JSON bodies (req.body)
app.use(express.json())
// Health check route: verifies Express AND SQLite are both alive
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
app.listen(PORT, () => {
  console.log(`Arbor API listening at http://localhost:${PORT}`)
})