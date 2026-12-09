// Reads text out of the files people attach in the chat: images (OCR),
// PDFs (text layer), and plain-text documents.

export type FileText = {
  name: string
  kind: 'image' | 'pdf' | 'text'
  text: string
  /** Shown in the UI when the text can be imperfect. */
  warning?: string
}

/** Keep one attachment inside a small model's context window. */
export const MAX_ATTACH_CHARS = 20_000

const TEXT_EXT = new Set([
  'txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'log', 'html', 'htm', 'rtf',
  'py', 'js', 'jsx', 'ts', 'tsx', 'sh', 'bash', 'yml', 'yaml', 'xml', 'ini',
  'properties', 'css', 'sql', 'java', 'c', 'cpp', 'h', 'tex', 'srt', 'vtt',
])

export function isSupportedFile(file: File): boolean {
  const ext = extOf(file.name)
  return (
    file.type.startsWith('image/') ||
    file.type === 'application/pdf' ||
    file.type.startsWith('text/') ||
    TEXT_EXT.has(ext)
  )
}

function extOf(name: string): string {
  return (name.toLowerCase().split('.').pop() || '').trim()
}

function clean(text: string): string {
  let out = text.replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').trim()
  if (out.length > MAX_ATTACH_CHARS) {
    out = out.slice(0, MAX_ATTACH_CHARS) + '\n\n[Attachment shortened: it was longer than the limit.]'
  }
  return out
}

async function readPdf(file: File, onProgress?: (text: string) => void): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const data = new Uint8Array(await file.arrayBuffer())
  const doc = await pdfjs.getDocument({ data }).promise
  const pages: string[] = []
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      onProgress?.(`Reading PDF page ${p} of ${doc.numPages}…`)
      const page = await doc.getPage(p)
      const content = await page.getTextContent()
      const line = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
      if (line) pages.push(`[Page ${p}]\n${line}`)
    }
  } finally {
    await (doc as unknown as { destroy: () => Promise<void> }).destroy()
  }
  if (pages.length === 0) {
    throw new Error('This PDF has no text layer. It is probably a scan, so save it as an image and attach the image instead.')
  }
  return pages.join('\n\n')
}

async function readImage(file: File, onProgress?: (text: string) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js')
  onProgress?.('Starting the text reader…')
  const worker = await createWorker('eng', 1, {
    logger: (m: { status?: string; progress?: number }) => {
      if (m.status === 'recognizing text') {
        onProgress?.(`Reading the image: ${Math.round((m.progress ?? 0) * 100)}%`)
      } else if (m.status && m.progress !== undefined) {
        onProgress?.(`Getting the text reader ready: ${Math.round((m.progress ?? 0) * 100)}%`)
      }
    },
  })
  try {
    const { data } = await worker.recognize(file)
    return data.text
  } finally {
    await worker.terminate()
  }
}

/** Read any supported file and return plain text. */
export async function readFileText(file: File, onProgress?: (text: string) => void): Promise<FileText> {
  if (!isSupportedFile(file)) {
    throw new Error(`I cannot read ${file.name}. Attach an image, a PDF or a text document.`)
  }
  const ext = extOf(file.name)

  if (file.type.startsWith('image/')) {
    const text = await readImage(file, onProgress)
    if (!text.trim()) throw new Error('I found no text in this image. Use a sharp, well-lit picture and try again.')
    return {
      name: file.name,
      kind: 'image',
      text: clean(text),
      warning: 'Image text is read by OCR. Small or blurry letters can be wrong, so check the text before you trust it.',
    }
  }

  if (file.type === 'application/pdf' || ext === 'pdf') {
    const text = await readPdf(file, onProgress)
    return {
      name: file.name,
      kind: 'pdf',
      text: clean(text),
      warning: 'Text comes from the PDF layer. A scanned PDF can be incomplete.',
    }
  }

  let text = await file.text()
  if (ext === 'html' || ext === 'htm') {
    text = text
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
  }
  if (!text.trim()) throw new Error(`${file.name} looks empty.`)
  return { name: file.name, kind: 'text', text: clean(text) }
}
