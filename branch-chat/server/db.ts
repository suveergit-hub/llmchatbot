import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

// Store the database file at branch-chat/server/data/arbor.db
const dataDir = path.resolve('server/data')
fs.mkdirSync(dataDir, { recursive: true })

export const dbPath = path.join(dataDir, 'arbor.db')
export const db = new DatabaseSync(dbPath)

// Speeds up reads/writes safely when your server handles requests
db.exec('PRAGMA journal_mode = WAL;')

// SQLite turns foreign keys OFF by default; enable them so ON DELETE rules actually run
db.exec('PRAGMA foreign_keys = ON;')

// Create all 6 tables if they do not exist yet
db.exec(`
  CREATE TABLE IF NOT EXISTS notebooks (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS chats (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    pinned INTEGER NOT NULL DEFAULT 0,
    notebook_id TEXT REFERENCES notebooks(id) ON DELETE SET NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY,
    chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at INTEGER,
    position INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS branches (
    id INTEGER PRIMARY KEY,
    message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    quote TEXT NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    open INTEGER NOT NULL DEFAULT 1,
    paragraph INTEGER,
    model TEXT
  );

  CREATE TABLE IF NOT EXISTS side_threads (
    id INTEGER PRIMARY KEY,
    chat_id TEXT REFERENCES chats(id) ON DELETE CASCADE,
    chat_title TEXT NOT NULL,
    source_id INTEGER NOT NULL,
    paragraph INTEGER,
    quote TEXT NOT NULL,
    model TEXT,
    include_main_context INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS side_thread_messages (
    id INTEGER PRIMARY KEY,
    side_thread_id INTEGER NOT NULL REFERENCES side_threads(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at INTEGER,
    position INTEGER NOT NULL
  );
`)

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    openrouter_key_enc TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
`)

function ensureColumn(table: string, column: string, definition: string) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
  const exists = columns.some(col => col.name === column)
  if (!exists) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`)
  }
}

ensureColumn('notebooks', 'user_id', 'TEXT REFERENCES users(id) ON DELETE CASCADE')
ensureColumn('chats', 'user_id', 'TEXT REFERENCES users(id) ON DELETE CASCADE')
ensureColumn('side_threads', 'user_id', 'TEXT REFERENCES users(id) ON DELETE CASCADE')
ensureColumn('messages', 'attachments_json', 'TEXT')
ensureColumn('side_thread_messages', 'attachments_json', 'TEXT')