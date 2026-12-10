export type ModelPreset = 'ChatGPT' | 'Claude' | 'Gemini' | 'Free'
export type ModelProvider = ModelPreset | (string & {})
export type EffortLevel = 'auto' | 'low' | 'medium' | 'high'

export const MODELS: ModelPreset[] = ['Free', 'ChatGPT', 'Claude', 'Gemini']
export const EFFORT_LEVELS: EffortLevel[] = ['auto', 'low', 'medium', 'high']

export interface OpenRouterModelOption {
  id: string
  name: string
  contextLength: number
  promptPerMillion: number
  completionPerMillion: number
  isFree: boolean
  supportsImages: boolean
  supportsReasoning: boolean
}

export const BUTTON_CLASS =
  'min-h-11 cursor-pointer rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700'

export interface Attachment {
  id: string
  name: string
  mimeType: string
  size: number
  kind: 'image' | 'pdf' | 'text'
  data: string
}

export interface Branch {
  id: number
  quote: string
  question: string
  answer: string
  open: boolean
  paragraph?: number
  model?: ModelProvider
}

export interface Message {
  id: number
  role: 'user' | 'assistant'
  text: string
  reasoning?: string
  attachments?: Attachment[]
  createdAt?: number
  branches?: Branch[]
}

export interface Notebook {
  id: string
  name: string
  notes?: string
}

export interface Chat {
  id: string
  title: string
  pinned: boolean
  notebookId?: string
  messages: Message[]
}

export interface SideThread {
  id: number
  chatId?: string
  chat: string
  sourceId: number
  paragraph?: number
  quote: string
  model?: ModelProvider
  includeMainContext?: boolean
  messages: Message[]
}

export interface SelectionPopup {
  id: number
  quote: string
  paragraph: number
  x: number
  y: number
}
