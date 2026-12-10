import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { api, type AuthUser } from '../utils/api'
import { BUTTON_CLASS } from '../types/chat'
import { Icon } from './Icon'
import { InteractiveDots } from './InteractiveDots'

interface AuthScreenProps {
  darkMode: boolean
  themeToggle: ReactNode
  onAuthenticated: (user: AuthUser) => void
}

export function AuthScreen({ darkMode, themeToggle, onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (submitting) return
    setError('')
    setSubmitting(true)

    try {
      const res =
        mode === 'register'
          ? await api.register({ name: name.trim(), email: email.trim(), password })
          : await api.login({ email: email.trim(), password })
      onAuthenticated(res.user)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      ref={containerRef}
      className="relative flex min-h-dvh flex-1 items-center justify-center overflow-hidden px-5 py-10"
    >
      <InteractiveDots darkMode={darkMode} containerRef={containerRef} />

      <div className="absolute right-5 top-5 z-20 text-zinc-600 dark:text-zinc-400">
        {themeToggle}
      </div>

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-black/10 bg-white/90 p-7 shadow-xl backdrop-blur-md dark:border-white/10 dark:bg-zinc-900/90">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-white">
            <Icon name="branch" className="h-4 w-4" />
          </span>
          <span className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            arbor
          </span>
          <span className="mt-1 h-1.5 w-1.5 rounded-full bg-indigo-400" />
        </div>

        <h1 className="text-2xl font-medium tracking-tight text-zinc-900 dark:text-zinc-50">
          {mode === 'login' ? 'Welcome back' : 'Create your workspace'}
        </h1>
        <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
          {mode === 'login'
            ? 'Sign in to access your notebooks, chats, and encrypted API key.'
            : 'Your conversations stay private in SQLite on this machine.'}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-black/10 bg-black/[0.03] p-1 dark:border-white/10 dark:bg-white/[0.04]">
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError('')
            }}
            className={`cursor-pointer rounded-lg py-2 text-xs font-medium transition-colors ${
              mode === 'login'
                ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register')
              setError('')
            }}
            className={`cursor-pointer rounded-lg py-2 text-xs font-medium transition-colors ${
              mode === 'register'
                ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-300"
              >
                Your name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                autoComplete="name"
                placeholder="Alex Kim"
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full rounded-xl border border-black/15 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-white/15 dark:text-zinc-100"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-300"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full rounded-xl border border-black/15 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-white/15 dark:text-zinc-100"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-300"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              maxLength={128}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="At least 6 characters"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full rounded-xl border border-black/15 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-white/15 dark:text-zinc-100"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-300"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={`${BUTTON_CLASS} flex w-full items-center justify-center bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {submitting
              ? mode === 'login'
                ? 'Signing in…'
                : 'Creating account…'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>
      </div>
    </div>
  )
}
