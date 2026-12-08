export type Theme = 'light' | 'dark'

let transitionTimer: number | undefined

export function getTheme(): Theme {
  try {
    const t = localStorage.getItem('theme')
    if (t === 'light' || t === 'dark') return t
  } catch {}
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function applyTheme(t: Theme) {
  document.documentElement.classList.toggle('light', t === 'light')
  document.documentElement.classList.toggle('dark', t === 'dark')
  try { localStorage.setItem('theme', t) } catch {}
}

/**
 * Switches theme with a short colour cross-fade. The class is only present for
 * the duration of the fade, so hover and layout transitions stay snappy.
 */
export function toggleTheme(): Theme {
  const next = getTheme() === 'light' ? 'dark' : 'light'
  const root = document.documentElement
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('theme-fade')
    if (transitionTimer) window.clearTimeout(transitionTimer)
    transitionTimer = window.setTimeout(() => root.classList.remove('theme-fade'), 480)
  }
  applyTheme(next)
  return next
}
