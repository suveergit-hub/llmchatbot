import { useState, type FormEvent, type RefObject } from 'react'
import { BUTTON_CLASS, MODELS } from '../types/chat'
import { api, getUserInitials, type AuthUser } from '../utils/api'
import { Icon } from './Icon'

interface WorkspaceModalProps {
  dialogRef: RefObject<HTMLDivElement | null>
  darkMode: boolean
  user: AuthUser
  onUserUpdate: (user: AuthUser) => void
  onLogout: () => Promise<void>
  onToggleTheme: () => void
  onClose: () => void
}

export function WorkspaceModal({
  dialogRef,
  darkMode,
  user,
  onUserUpdate,
  onLogout,
  onToggleTheme,
  onClose,
}: WorkspaceModalProps) {
  const [apiKeyInput, setApiKeyInput] = useState('')
  const [savingKey, setSavingKey] = useState(false)
  const [keyStatus, setKeyStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  async function handleSaveKey(e: FormEvent) {
    e.preventDefault()
    const trimmed = apiKeyInput.trim()
    if (!trimmed || savingKey) return
    setSavingKey(true)
    setKeyStatus(null)
    try {
      const updated = await api.saveOpenRouterKey(trimmed)
      onUserUpdate({ ...user, ...updated })
      setApiKeyInput('')
    } catch (err) {
      setKeyStatus({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not save API key',
      })
    } finally {
      setSavingKey(false)
    }
  }

  async function handleRemoveKey() {
    if (savingKey) return
    setSavingKey(true)
    setKeyStatus(null)
    try {
      const updated = await api.deleteOpenRouterKey()
      onUserUpdate({ ...user, ...updated })
      setKeyStatus({ kind: 'ok', text: 'API key removed.' })
    } catch (err) {
      setKeyStatus({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not remove API key',
      })
    } finally {
      setSavingKey(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-5"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-title"
        onClick={e => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-black/10 bg-white p-7 shadow-2xl dark:border-white/10 dark:bg-zinc-900"
      >
        <div className="flex items-center justify-between">
          <h2 id="account-title" className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
            Your workspace
          </h2>
          <button
            type="button"
            aria-label="Close account settings"
            className={`${BUTTON_CLASS} px-3 text-zinc-600 dark:text-zinc-300`}
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="my-5 flex items-center gap-3 rounded-xl border border-black/5 bg-zinc-100 p-4 dark:border-white/10 dark:bg-white/[0.04]">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-600/15 text-sm font-semibold text-indigo-700 dark:bg-[rgba(166,183,255,0.16)] dark:text-[rgb(166,183,255)]">
            {getUserInitials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-zinc-900 dark:text-zinc-100">{user.name}</p>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{user.email}</p>
          </div>
          <button
            type="button"
            disabled={signingOut}
            onClick={async () => {
              setSigningOut(true)
              try {
                await onLogout()
              } finally {
                setSigningOut(false)
              }
            }}
            className={`${BUTTON_CLASS} border border-black/10 px-3 text-xs font-medium text-zinc-700 hover:bg-black/5 dark:border-white/15 dark:text-zinc-200 dark:hover:bg-white/10`}
          >
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>

        <div className="mb-4 flex items-center justify-between border-b border-black/10 pb-4 text-sm dark:border-white/10">
          <span className="text-zinc-700 dark:text-zinc-200">Appearance</span>
          <button
            type="button"
            onClick={onToggleTheme}
            className={`${BUTTON_CLASS} flex items-center gap-2 border border-black/10 px-3 text-xs font-medium text-zinc-700 dark:border-white/15 dark:text-zinc-200`}
          >
            <Icon name={darkMode ? 'sun' : 'moon'} className="h-3.5 w-3.5" />
            {darkMode ? 'Dark mode' : 'Light mode'}
          </button>
        </div>

        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            OpenRouter BYOK key
          </h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              user.hasOpenRouterKey
                ? 'bg-indigo-600/15 text-indigo-700 dark:bg-[rgba(166,183,255,0.16)] dark:text-[rgb(166,183,255)]'
                : 'bg-zinc-200/80 text-zinc-600 dark:bg-white/10 dark:text-zinc-400'
            }`}
          >
            {user.hasOpenRouterKey
              ? `Connected (${user.openRouterKeyHint ?? 'Saved'})`
              : 'Not connected'}
          </span>
        </div>

        <p className="mb-3 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
          One OpenRouter key powers {MODELS.join(', ')}. Encrypted with AES-256-GCM on your server
          and never sent back to the browser.
        </p>

        <form onSubmit={handleSaveKey} className="flex gap-2">
          <input
            type="password"
            aria-label="OpenRouter API key"
            placeholder={user.hasOpenRouterKey ? 'Enter new key to replace…' : 'sk-or-v1-...'}
            value={apiKeyInput}
            onChange={e => setApiKeyInput(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-white/15 dark:text-zinc-100"
          />
          <button
            type="submit"
            disabled={!apiKeyInput.trim() || savingKey}
            className={`${BUTTON_CLASS} shrink-0 bg-indigo-600 px-4 text-xs font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {savingKey ? 'Saving…' : 'Save key'}
          </button>
        </form>

        {user.hasOpenRouterKey && (
          <button
            type="button"
            disabled={savingKey}
            onClick={handleRemoveKey}
            className="mt-2 cursor-pointer text-xs text-zinc-500 underline-offset-2 hover:text-red-500 hover:underline dark:text-zinc-400"
          >
            Remove saved API key
          </button>
        )}

        {keyStatus && (
          <p
            role="status"
            className={`mt-2.5 text-xs font-medium ${
              keyStatus.kind === 'ok'
                ? 'text-indigo-600 dark:text-[rgb(166,183,255)]'
                : 'text-red-600 dark:text-red-300'
            }`}
          >
            {keyStatus.text}
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-1.5 border-t border-black/10 pt-4 dark:border-white/10">
          {MODELS.map(m => (
            <span
              key={m}
              className="rounded-lg border border-black/10 px-2.5 py-1 text-xs text-zinc-600 dark:border-white/10 dark:text-zinc-300"
            >
              {m} · {user.hasOpenRouterKey ? 'Ready' : 'Needs key'}
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className={`${BUTTON_CLASS} mt-5 w-full border border-black/10 px-4 text-sm font-medium text-zinc-800 hover:bg-black/5 dark:border-white/15 dark:text-zinc-100 dark:hover:bg-white/10`}
        >
          Back to my thoughts
        </button>
      </div>
    </div>
  )
}
