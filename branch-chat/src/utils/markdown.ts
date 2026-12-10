export type MarkdownBlock =
  | { kind: 'code'; lang: string; code: string; raw: string }
  | { kind: 'heading'; level: 1 | 2 | 3; text: string; raw: string }
  | { kind: 'list'; ordered: boolean; items: string[]; raw: string }
  | { kind: 'blockquote'; text: string; raw: string }
  | { kind: 'table'; headers: string[]; rows: string[][]; raw: string }
  | { kind: 'paragraph'; text: string; raw: string }

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map(cell => cell.trim())
}

function isTableSeparator(line: string): boolean {
  const cells = splitTableRow(line)
  return cells.length > 0 && cells.every(cell => /^:?-{3,}:?$/.test(cell))
}

function isBlockStart(lines: string[], index: number): boolean {
  const line = lines[index]
  return (
    /^```/.test(line) ||
    /^#{1,6}\s+/.test(line) ||
    /^>\s?/.test(line) ||
    /^\s*[-*]\s+/.test(line) ||
    /^\s*\d+\.\s+/.test(line) ||
    (line.includes('|') && index + 1 < lines.length && isTableSeparator(lines[index + 1]))
  )
}

/**
 * Splits Markdown into logical blocks while keeping fenced code blocks intact
 * even if they contain blank lines or are still streaming mid-block.
 */
export function splitMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const blocks: MarkdownBlock[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }

    // 1. Fenced code block (```lang ... ```) — accept any language info string
    const fenceMatch = line.match(/^```(.*)$/)
    if (fenceMatch) {
      const lang = fenceMatch[1].trim().split(/\s+/)[0] || ''
      const start = i
      const codeLines: string[] = []
      i++
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i])
        i++
      }
      if (i < lines.length) i++ // consume closing ```
      blocks.push({
        kind: 'code',
        lang,
        code: codeLines.join('\n'),
        raw: lines.slice(start, i).join('\n'),
      })
      continue
    }

    // 2. Headings (# through ######, including mid-stream "# " before text arrives)
    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/)
    if (headingMatch) {
      const level = Math.min(3, headingMatch[1].length) as 1 | 2 | 3
      const text = headingMatch[2]
      if (text.trim()) {
        blocks.push({
          kind: 'heading',
          level,
          text,
          raw: line,
        })
      }
      i++
      continue
    }

    // 3. Markdown Table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const start = i
      const headers = splitTableRow(line)
      i += 2
      const rows: string[][] = []
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        rows.push(splitTableRow(lines[i]))
        i++
      }
      blocks.push({
        kind: 'table',
        headers,
        rows,
        raw: lines.slice(start, i).join('\n'),
      })
      continue
    }

    // 4. Blockquote (> ...)
    if (/^>\s?/.test(line)) {
      const start = i
      const quoteLines: string[] = []
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''))
        i++
      }
      blocks.push({
        kind: 'blockquote',
        text: quoteLines.join('\n'),
        raw: lines.slice(start, i).join('\n'),
      })
      continue
    }

    // 5. Ordered or Unordered List
    const isUnordered = /^\s*[-*]\s+/.test(line)
    const isOrdered = /^\s*\d+\.\s+/.test(line)
    if (isUnordered || isOrdered) {
      const start = i
      const pattern = isOrdered ? /^\s*\d+\.\s+/ : /^\s*[-*]\s+/
      const items: string[] = []
      while (i < lines.length && pattern.test(lines[i])) {
        items.push(lines[i].replace(pattern, ''))
        i++
      }
      blocks.push({
        kind: 'list',
        ordered: isOrdered,
        items,
        raw: lines.slice(start, i).join('\n'),
      })
      continue
    }

    // 6. Normal paragraph (guaranteed to consume at least 1 line)
    const start = i
    const paraLines: string[] = [lines[i]]
    i++
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines, i)) {
      paraLines.push(lines[i])
      i++
    }
    const joined = paraLines.join('\n')
    blocks.push({ kind: 'paragraph', text: joined, raw: lines.slice(start, i).join('\n') })
  }

  return blocks
}
