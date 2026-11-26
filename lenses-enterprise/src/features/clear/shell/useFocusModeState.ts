import { useEffect, useState } from 'react'
import type { FocusMode } from './focusModeContext'

/**
 * The mode belongs to the page that turned it on. `focused` is that comparison,
 * made during render, so navigation ends the mode and returning to the page
 * restores it. Nothing is stored, and no effect resets the mode on navigation.
 */
export function useFocusModeState(pathname: string): FocusMode {
  const [ownerPath, setOwnerPath] = useState<string | null>(null)
  const focused = ownerPath === pathname

  function setFocused(next: boolean) {
    setOwnerPath(next ? pathname : null)
  }

  useEffect(() => {
    if (!focused) return

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (document.querySelector('dialog[open]')) return
      setOwnerPath(null)
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [focused])

  return { focused, setFocused }
}
