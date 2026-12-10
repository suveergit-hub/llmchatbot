import type { Attachment } from '../types/chat'

export const MAX_ATTACHMENTS = 4
const MAX_IMAGE_BYTES = 4 * 1024 * 1024
const MAX_PDF_BYTES = 5 * 1024 * 1024
const MAX_TEXT_BYTES = 512 * 1024
const MAX_TEXT_CHARS = 150_000

const TEXT_EXTENSIONS = new Set([
  '.txt',
  '.md',
  '.markdown',
  '.csv',
  '.tsv',
  '.json',
  '.xml',
  '.yaml',
  '.yml',
  '.log',
  '.html',
  '.css',
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.py',
  '.java',
  '.c',
  '.cpp',
  '.h',
  '.go',
  '.rs',
  '.sql',
  '.sh',
  '.env',
])

const IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])

export const ACCEPTED_FILE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  '.pdf',
  ...TEXT_EXTENSIONS,
].join(',')

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error(`Could not read ${file.name}`))
      }
    }
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`))
    reader.readAsDataURL(file)
  })
}

function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.')
  return idx === -1 ? '' : filename.slice(idx).toLowerCase()
}

function isTextFile(file: File): boolean {
  if (file.type.startsWith('text/')) return true
  if (file.type === 'application/json' || file.type === 'application/xml') return true
  return TEXT_EXTENSIONS.has(getFileExtension(file.name))
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export async function readAttachmentFiles(
  fileList: FileList | File[],
  existing: Attachment[],
): Promise<{ added: Attachment[]; errors: string[] }> {
  const files = Array.from(fileList)
  const added: Attachment[] = []
  const errors: string[] = []
  let remainingSlots = Math.max(0, MAX_ATTACHMENTS - existing.length)

  for (const file of files) {
    if (remainingSlots <= 0) {
      errors.push(`You can attach up to ${MAX_ATTACHMENTS} files per message.`)
      break
    }

    if (IMAGE_MIME_TYPES.has(file.type)) {
      if (file.size > MAX_IMAGE_BYTES) {
        errors.push(`${file.name} is too large (max ${formatFileSize(MAX_IMAGE_BYTES)} for images).`)
        continue
      }
      const dataUrl = await readAsDataUrl(file)
      added.push({
        id: crypto.randomUUID(),
        name: file.name || 'image.png',
        mimeType: file.type,
        size: file.size,
        kind: 'image',
        data: dataUrl,
      })
      remainingSlots--
      continue
    }

    if (file.type === 'application/pdf' || getFileExtension(file.name) === '.pdf') {
      if (file.size > MAX_PDF_BYTES) {
        errors.push(`${file.name} is too large (max ${formatFileSize(MAX_PDF_BYTES)} for PDFs).`)
        continue
      }
      let dataUrl = await readAsDataUrl(file)
      if (!dataUrl.startsWith('data:application/pdf')) {
        const commaIdx = dataUrl.indexOf(',')
        const base64Part = commaIdx === -1 ? dataUrl : dataUrl.slice(commaIdx + 1)
        dataUrl = `data:application/pdf;base64,${base64Part}`
      }
      added.push({
        id: crypto.randomUUID(),
        name: file.name,
        mimeType: 'application/pdf',
        size: file.size,
        kind: 'pdf',
        data: dataUrl,
      })
      remainingSlots--
      continue
    }

    if (isTextFile(file)) {
      if (file.size > MAX_TEXT_BYTES) {
        errors.push(
          `${file.name} is too large (max ${formatFileSize(MAX_TEXT_BYTES)} for text documents).`,
        )
        continue
      }
      let content = await file.text()
      if (content.length > MAX_TEXT_CHARS) {
        content = `${content.slice(0, MAX_TEXT_CHARS)}\n\n[Truncated after ${MAX_TEXT_CHARS} characters]`
      }
      added.push({
        id: crypto.randomUUID(),
        name: file.name,
        mimeType: file.type || 'text/plain',
        size: file.size,
        kind: 'text',
        data: content,
      })
      remainingSlots--
      continue
    }

    errors.push(
      `${file.name} is not supported yet. Try PNG/JPG/WebP/GIF images, PDFs, or text/code files.`,
    )
  }

  return { added, errors }
}
