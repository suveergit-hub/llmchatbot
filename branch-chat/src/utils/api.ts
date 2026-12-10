import type {
  Attachment,
  Branch,
  Chat,
  EffortLevel,
  Message,
  ModelProvider,
  Notebook,
  OpenRouterModelOption,
  SideThread,
} from '../types/chat'

export interface AuthUser {
  id: string
  name: string
  email: string
  hasOpenRouterKey: boolean
  openRouterKeyHint: string | null
}

export function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}
export interface WorkspacePayload {
  notebooks: Notebook[]
  chats: Chat[]
  savedThreads: SideThread[]
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })

  if (!res.ok) {
    const data = await res.json().catch(() => null)
    throw new Error(data?.error || `Request failed (${res.status})`)
  }

  return (await res.json()) as T
}

export const api = {
  getMe: () => request<{ user: AuthUser | null }>('/api/auth/me'),

  register: (payload: { name: string; email: string; password: string }) =>
    request<{ user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  saveOpenRouterKey: (apiKey: string) =>
    request<{ hasOpenRouterKey: boolean; openRouterKeyHint: string | null }>(
      '/api/account/openrouter-key',
      {
        method: 'PUT',
        body: JSON.stringify({ apiKey }),
      },
    ),

    logout: () => request<{ok: boolean}>('/api/auth/logout', { method : 'POST'}),

    deleteOpenRouterKey: () => request<{ hasOpenRouterKey: boolean; openRouterKeyHint: string | null }>('/api/account/openrouter-key' , {method : 'DELETE'}),

  getWorkspace: () => request<WorkspacePayload>('/api/workspace'),

  seedWorkspace: (data: Partial<WorkspacePayload>) =>
    request<{ seeded: boolean; workspace: WorkspacePayload }>('/api/workspace/seed', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  createNotebook: (notebook: Notebook) =>
    request<Notebook>('/api/notebooks', {
      method: 'POST',
      body: JSON.stringify(notebook),
    }),

  updateNotebook: (id: string, patch: { name?: string; notes?: string }) =>
    request<Notebook>(`/api/notebooks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteNotebook: (id: string) =>
    request<{ ok: boolean }>(`/api/notebooks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createChat: (chat: Chat) =>
    request<Chat>('/api/chats', {
      method: 'POST',
      body: JSON.stringify(chat),
    }),

  updateChat: (
    id: string,
    patch: { title?: string; pinned?: boolean; notebookId?: string | null },
  ) =>
    request<Partial<Chat>>(`/api/chats/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteChat: (id: string) =>
    request<{ ok: boolean }>(`/api/chats/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  appendChatMessages: (chatId: string, messages: Message[], title?: string) =>
    request<{ ok: boolean }>(`/api/chats/${encodeURIComponent(chatId)}/messages`, {
      method: 'POST',
      body: JSON.stringify({ messages, title }),
    }),

  editChatMessage: (
    chatId: string,
    messageId: number,
    payload: { newText: string; editedAt: number; newReply: Message },
  ) =>
    request<{ ok: boolean }>(
      `/api/chats/${encodeURIComponent(chatId)}/messages/${messageId}/edit`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  regenerateMessage: (messageId: number, text: string, createdAt: number) =>
    request<{ ok: boolean }>(`/api/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify({ text, createdAt }),
    }),

  addBranch: (messageId: number, branch: Branch) =>
    request<Branch>(`/api/messages/${messageId}/branches`, {
      method: 'POST',
      body: JSON.stringify(branch),
    }),

  toggleBranch: (branchId: number, open: boolean) =>
    request<{ id: number; open: boolean }>(`/api/branches/${branchId}`, {
      method: 'PATCH',
      body: JSON.stringify({ open }),
    }),

  deleteBranch: (branchId: number) =>
    request<{ ok: boolean }>(`/api/branches/${branchId}`, {
      method: 'DELETE',
    }),

  createSideThread: (thread: SideThread) =>
    request<{ ok: boolean }>('/api/side-threads', {
      method: 'POST',
      body: JSON.stringify(thread),
    }),

  appendSideThreadMessages: (threadId: number, messages: Message[]) =>
    request<{ ok: boolean }>(`/api/side-threads/${threadId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ messages }),
    }),

  updateSideThread: (
    threadId: number,
    patch: { model?: ModelProvider | null; includeMainContext?: boolean },
  ) =>
    request<{ ok: boolean }>(`/api/side-threads/${threadId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteSideThread: (threadId: number) =>
    request<{ ok: boolean }>(`/api/side-threads/${threadId}`, {
      method: 'DELETE',
    }),

  getAiModels: () => request<{ models: OpenRouterModelOption[] }>('/api/ai/models'),

  streamAiChat: async (options: {
    messages: Array<{
      role: 'system' | 'user' | 'assistant'
      content: string
      attachments?: Attachment[]
    }>
    model: ModelProvider
    effort: EffortLevel
    signal?: AbortSignal
    onDelta: (chunk: { content?: string; reasoning?: string }) => void
  }): Promise<void> => {
    const res = await fetch('/api/ai/stream', {
      method: 'POST',
      credentials: 'same-origin',
      signal: options.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: options.messages,
        model: options.model,
        effort: options.effort,
      }),
    })

    if (!res.ok) {
      const data = await res.json().catch(() => null)
      throw new Error(data?.error || `Request failed (${res.status})`)
    }
    if (!res.body) {
      throw new Error('Streaming response body unavailable')
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { value, done } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''

      for (const rawLine of lines) {
        const line = rawLine.trim()
        if (!line.startsWith('data: ')) continue
        const payload = line.slice(6).trim()
        if (!payload) continue

        let event: {
          content?: string
          reasoning?: string
          done?: boolean
          error?: string
        }
        try {
          event = JSON.parse(payload)
        } catch {
          continue
        }

        if (event.error) throw new Error(event.error)
        if (event.done) return
        if (event.content || event.reasoning) {
          options.onDelta({ content: event.content, reasoning: event.reasoning })
        }
      }
    }
  },
}