// Offline-first note storage via IndexedDB.

export interface Note {
  id: string
  title: string
  content: string
  simplified: string
  folder: string
  tags: string[]
  createdAt: number
  updatedAt: number
}

const DB_NAME = 'focusflow-notes'
const DB_VERSION = 1
const STORE = 'notes'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' })
        store.createIndex('folder', 'folder', { unique: false })
        store.createIndex('updatedAt', 'updatedAt', { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function listNotes(): Promise<Note[]> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const store = tx.objectStore(STORE)
    const req = store.getAll()
    req.onsuccess = () => {
      const notes = (req.result as Note[]).sort((a, b) => b.updatedAt - a.updatedAt)
      resolve(notes)
    }
    req.onerror = () => reject(req.error)
  })
}

export async function getNote(id: string): Promise<Note | undefined> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(id)
    req.onsuccess = () => resolve(req.result as Note | undefined)
    req.onerror = () => reject(req.error)
  })
}

export async function saveNote(note: Note): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(note)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function deleteNote(id: string): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export function newNote(partial: Partial<Note> = {}): Note {
  const now = Date.now()
  return {
    id: crypto.randomUUID(),
    title: partial.title ?? 'Untitled note',
    content: partial.content ?? '',
    simplified: partial.simplified ?? '',
    folder: partial.folder ?? 'General',
    tags: partial.tags ?? [],
    createdAt: now,
    updatedAt: now,
  }
}

export function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0
}

export function readTime(text: string): string {
  const mins = Math.max(1, Math.ceil(wordCount(text) / 200))
  return `${mins} min read`
}