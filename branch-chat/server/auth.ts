import type { NextFunction, Request, Response } from 'express'
import { db } from './db.ts'
import { decryptSecret, hashToken } from './crypto.ts'

export const SESSION_COOKIE_NAME = 'arbor_session'
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 days

export interface AuthUser {
  id: string
  name: string
  email: string
  hasOpenRouterKey: boolean
  openRouterKeyHint: string | null
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser
}

export function parseCookies(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {}
  if (!cookieHeader) return cookies

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=')
    if (eqIndex === -1) continue
    const key = part.slice(0, eqIndex).trim()
    const value = part.slice(eqIndex + 1).trim()
    if (key) {
  try {
    cookies[key] = decodeURIComponent(value)
  } catch {
    cookies[key] = value
  }
}
  }
  return cookies
}

export function maskApiKey(apiKey: string): string{
    if(apiKey.length<12) return '....'
    else
        return apiKey.slice(0,6)+'...'+apiKey.slice(-4)
}

export function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS,
  })
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  })
}

interface UserSessionRow {
  id: string
  name: string
  email: string
  openrouter_key_enc: string | null
}

export function getAuthenticatedUser(req: Request): AuthUser | null {
  const cookies = parseCookies(req.headers.cookie)
  const token = cookies[SESSION_COOKIE_NAME]
  if (!token) return null

  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.openrouter_key_enc
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(hashToken(token), Date.now()) as UserSessionRow | undefined

  if (!row) return null

  let openRouterKeyHint: string | null = null
  if (row.openrouter_key_enc) {
    try {
      openRouterKeyHint = maskApiKey(decryptSecret(row.openrouter_key_enc))
    } catch {
      openRouterKeyHint = null
    }
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    hasOpenRouterKey: openRouterKeyHint !== null,
    openRouterKeyHint,
  }
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction){
    const user = getAuthenticatedUser(req)
    if(!user) {
        res.status(401).json({ error: 'Please log in first' })
        return
    }
    req.user  = user 
    next()
}