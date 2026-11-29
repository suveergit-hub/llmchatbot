import type { RefObject } from 'react'
import { BUTTON_CLASS, MODELS } from '../types/chat'
import { Icon } from './Icon'

interface WorkspaceModalProps {
  dialogRef: RefObject<HTMLDivElement | null>
  darkMode: boolean
  onToggleTheme: () => void
  onClose: () => void
}

export function WorkspaceModal({
  dialogRef,
  darkMode,
  onToggleTheme,
  onClose,
}: WorkspaceModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1d3026]/35 p-5"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-title"
        onClick={e => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#fbfcf8] p-7 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 id="account-title" className="text-xl font-semibold">
            Your workspace
          </h2>
          <button
            type="button"
            aria-label="Close account settings"
            className={`${BUTTON_CLASS} px-3`}
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="my-5 flex items-center gap-3 rounded-xl bg-[#ecf1e5] p-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#d7e3cb]">
            AK
          </span>
          <div>
            <p className="font-medium">Alex Kim</p>
            <p className="text-sm text-[#65735b]">Demo account · This device only</p>
          </div>
        </div>
        <div className="mb-4 flex items-center justify-between border-b border-[#e2e8da] pb-4 text-sm">
          <span>Appearance</span>
          <button
            type="button"
            onClick={onToggleTheme}
            className={`${BUTTON_CLASS} flex items-center gap-2 px-3 text-xs font-medium`}
          >
            <Icon name={darkMode ? 'sun' : 'moon'} className="h-3.5 w-3.5" />
            {darkMode ? 'Dark mode' : 'Light mode'}
          </button>
        </div>
        <h3 className="mb-3 text-sm font-semibold">AI connections</h3>
        {MODELS.map(m => (
          <div
            key={m}
            className="flex items-center justify-between border-b border-[#e2e8da] py-4 text-sm"
          >
            <span>{m}</span>
            <span className="rounded-md bg-[#edf0e8] px-2 py-1 text-xs text-[#627156]">
              Not connected
            </span>
          </div>
        ))}
        <p className="mt-5 text-sm leading-6 text-[#66725d]">
          This UI is running in local demo mode. In the next milestones, we’ll wire user login and
          encrypted BYOK keys for ChatGPT, Claude, and Gemini.
        </p>
        <button
          type="button"
          onClick={onClose}
          className={`${BUTTON_CLASS} mt-6 w-full bg-[#34583d] px-4 text-sm text-white`}
        >
          Back to my thoughts
        </button>
      </div>
    </div>
  )
}
