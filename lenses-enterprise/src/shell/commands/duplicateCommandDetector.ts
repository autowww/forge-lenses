import type { NavMode } from '../../nav/workspaceLensCookie'
import { collectRibbonCommandIds, resolveStudioRibbon } from '../ribbon/resolveStudioRibbon'

export type DuplicateCommandReport = {
  pathname: string
  search: string
  mode: NavMode
  duplicates: string[]
}

/** Return command ids that appear more than once in the resolved ribbon for a route. */
export function findDuplicateRibbonCommandIds(
  pathname: string,
  search: string,
  mode: NavMode,
): string[] {
  const model = resolveStudioRibbon(pathname, search, mode, false)
  const ids = collectRibbonCommandIds(model)
  const seen = new Set<string>()
  const duplicates = new Set<string>()
  for (const id of ids) {
    if (seen.has(id)) duplicates.add(id)
    seen.add(id)
  }
  return [...duplicates]
}

/** Scan representative routes and return only those with duplicate command ids. */
export function scanRibbonRoutesForDuplicates(
  cases: Array<{ pathname: string; search?: string; mode?: NavMode }>,
): DuplicateCommandReport[] {
  const reports: DuplicateCommandReport[] = []
  for (const c of cases) {
    const mode = c.mode ?? 'flow'
    const search = c.search ?? ''
    const duplicates = findDuplicateRibbonCommandIds(c.pathname, search, mode)
    if (duplicates.length > 0) {
      reports.push({ pathname: c.pathname, search, mode, duplicates })
    }
  }
  return reports
}
