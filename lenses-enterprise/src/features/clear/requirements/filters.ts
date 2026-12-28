import type { RequirementItem } from '../api/requirements'

export const FILTER_IDS = ['all', 'needs_you', 'in_progress', 'shipped'] as const

export type FilterId = (typeof FILTER_IDS)[number]

export const FILTER_LABELS: Record<FilterId, string> = {
  all: 'All',
  needs_you: 'Needs you',
  in_progress: 'In progress',
  shipped: 'Shipped',
}

function isShipped(item: RequirementItem): boolean {
  return item.state === 'shipped' || item.state === 'closed'
}

export function matchesFilter(filter: FilterId, item: RequirementItem): boolean {
  if (filter === 'all') return true
  const shipped = isShipped(item)
  if (filter === 'shipped') return shipped
  if (filter === 'needs_you') return !shipped && item.needs_you === true
  return !shipped && item.needs_you !== true
}

export function requirementsInRepo(items: RequirementItem[], repo: string): RequirementItem[] {
  if (repo === '') return items
  return items.filter((item) => item.repo === repo)
}

export function filterCounts(items: RequirementItem[]): Record<FilterId, number> {
  const counts: Record<FilterId, number> = {
    all: 0,
    needs_you: 0,
    in_progress: 0,
    shipped: 0,
  }
  for (const item of items) {
    for (const filter of FILTER_IDS) {
      if (matchesFilter(filter, item)) {
        counts[filter] += 1
      }
    }
  }
  return counts
}

export function visibleRequirements(
  items: RequirementItem[],
  view: { filter: FilterId; repo: string },
): RequirementItem[] {
  return requirementsInRepo(items, view.repo).filter((item) => matchesFilter(view.filter, item))
}
