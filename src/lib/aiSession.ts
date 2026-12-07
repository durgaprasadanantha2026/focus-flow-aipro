import { useSyncExternalStore } from 'react'

// One AI conversation shared by the marketing site and the app: the chat you
// start on the landing page continues in the workspace tutor, and switching
// between the two (client-side routing) keeps both the messages and the model.

export type ChatMessage = { role: 'user' | 'assistant'; content: string }

const STORAGE_KEY = 'focusflow-ai-chat'

function load(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (m): m is ChatMessage =>
        !!m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string',
    )
  } catch {
    return []
  }
}

let messages: ChatMessage[] = load()
const listeners = new Set<() => void>()

function commit(next: ChatMessage[]) {
  messages = next
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Storage may be unavailable; the in-memory conversation still works.
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getChatMessages(): ChatMessage[] {
  return messages
}

export function appendChatMessage(message: ChatMessage) {
  commit([...messages, message])
}

export function clearChatMessages() {
  commit([])
}

/** Live, shared chat history (same list on the site and in the app). */
export function useChatHistory(): ChatMessage[] {
  return useSyncExternalStore(subscribe, getChatMessages, getChatMessages)
}
