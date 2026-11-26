import { useState } from 'react'

export const CLEAR_THEME_STORAGE_KEY = 'lenses_clear_theme'

export type ClearTheme = 'light' | 'dark'

function systemPrefersDark(): boolean {
  if (typeof window.matchMedia !== 'function') return false
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    return false
  }
}

export function readClearTheme(): ClearTheme {
  try {
    const stored = window.localStorage.getItem(CLEAR_THEME_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    return 'light'
  }
  return systemPrefersDark() ? 'dark' : 'light'
}

export function useClearTheme(): { theme: ClearTheme; toggleTheme: () => void } {
  const [theme, setTheme] = useState(readClearTheme)

  function toggleTheme() {
    const next: ClearTheme = theme === 'dark' ? 'light' : 'dark'
    try {
      window.localStorage.setItem(CLEAR_THEME_STORAGE_KEY, next)
    } catch {
      // A blocked write is ignored; the theme still flips for this visit.
    }
    setTheme(next)
  }

  return { theme, toggleTheme }
}
