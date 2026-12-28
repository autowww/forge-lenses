import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'lenses_square_rail_expanded'

export function useSquareRailExpanded(): [boolean, () => void] {
  const [expanded, setExpanded] = useState(() => {
    if (typeof window === 'undefined') return false
    try {
      return window.localStorage.getItem(STORAGE_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, expanded ? '1' : '0')
    } catch {
      /* ignore */
    }
  }, [expanded])

  const toggle = useCallback(() => setExpanded((v) => !v), [])

  return [expanded, toggle]
}
