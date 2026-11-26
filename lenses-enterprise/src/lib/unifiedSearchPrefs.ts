/** Shared search query memory between command bar and /search (pack D03). */

const RECENT_KEY = 'lenses.unified_search.recent'
const MAX_RECENT = 8

function readJson(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(RECENT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
  } catch {
    return []
  }
}

export function readRecentSearches(): string[] {
  return readJson()
}

export function pushRecentSearch(query: string) {
  const q = query.trim()
  if (!q || typeof window === 'undefined') return
  const prev = readJson().filter((x) => x !== q)
  const next = [q, ...prev].slice(0, MAX_RECENT)
  window.localStorage.setItem(RECENT_KEY, JSON.stringify(next))
}

export const UNIFIED_SEARCH_SUGGESTIONS = [
  'charge',
  'roadmap',
  'README',
  'forge-fleet',
  'docs-health',
] as const
