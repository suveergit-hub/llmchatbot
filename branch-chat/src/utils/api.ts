import type { Branch, Chat, Message, ModelProvider, Notebook, SideThread } from '../types/chat'

export interface WorkspacePayload {
  notebooks: Notebook[]
  chats: Chat[]
  savedThreads: SideThread[]
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, {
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
}