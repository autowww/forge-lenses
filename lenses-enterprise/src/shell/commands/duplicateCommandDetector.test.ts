import { describe, expect, it } from 'vitest'
import { findDuplicateRibbonCommandIds, scanRibbonRoutesForDuplicates } from './duplicateCommandDetector'

const CANONICAL_RIBBON_ROUTES: Array<{ pathname: string; search?: string; mode?: 'flow' | 'artifacts' }> = [
  { pathname: '/' },
  { pathname: '/projects' },
  { pathname: '/plan' },
  { pathname: '/plan', search: '?tab=today' },
  { pathname: '/plan', search: '?tab=spec-board' },
  { pathname: '/board' },
  { pathname: '/board/demo-board' },
  { pathname: '/timeline' },
  { pathname: '/plan/matrix' },
  { pathname: '/wbs' },
  { pathname: '/wbs/view' },
  { pathname: '/roadmap-section' },
  { pathname: '/websites' },
  { pathname: '/doc-management' },
  { pathname: '/deploy' },
  { pathname: '/environments' },
  { pathname: '/tutorials' },
  { pathname: '/settings/llm' },
  { pathname: '/', mode: 'artifacts' },
  { pathname: '/projects', mode: 'artifacts' },
  { pathname: '/websites', mode: 'artifacts' },
]

describe('duplicateCommandDetector', () => {
  it('finds no duplicate command ids on canonical ribbon routes (flow + artifacts)', () => {
    for (const c of CANONICAL_RIBBON_ROUTES) {
      const mode = c.mode ?? 'flow'
      const search = c.search ?? ''
      const dupes = findDuplicateRibbonCommandIds(c.pathname, search, mode)
      expect(dupes, `${c.pathname}${search} (${mode})`).toEqual([])
    }
  })

  it('scanRibbonRoutesForDuplicates returns empty when all routes are clean', () => {
    expect(scanRibbonRoutesForDuplicates(CANONICAL_RIBBON_ROUTES)).toEqual([])
  })
})
