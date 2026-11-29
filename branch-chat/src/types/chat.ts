export type ModelProvider = 'ChatGPT' | 'Claude' | 'Gemini'

export const MODELS: ModelProvider[] = ['ChatGPT', 'Claude', 'Gemini']

export const BUTTON_CLASS =
  'min-h-11 cursor-pointer rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700'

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
  branches?: Branch[]
}

export interface SideThread {
  id: number
  chat: string
  sourceId: number
  paragraph?: number
  quote: string
  messages: Message[]
}

export interface SelectionPopup {
  id: number
  quote: string
  paragraph: number
  x: number
  y: number
}
