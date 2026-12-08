// The person using this device's FocusFlow. Stored locally only — the app has
// no accounts, so this name is just for greetings and a fresh start.

export interface Profile {
  name: string
  joinedAt: number
}

const STORAGE_KEY = 'focusflow-profile'

export function getProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed.name === 'string' && parsed.name.trim()) {
      return { name: parsed.name.trim(), joinedAt: Number(parsed.joinedAt) || Date.now() }
    }
  } catch {}
  return null
}

export function saveProfile(name: string): Profile {
  const profile: Profile = { name: name.trim().slice(0, 40), joinedAt: Date.now() }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile))
  } catch {}
  return profile
}
