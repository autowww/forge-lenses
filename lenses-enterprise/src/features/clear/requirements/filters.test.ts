import { describe, expect, it } from 'vitest'
import type { RequirementItem } from '../api/requirements'
import {
  FILTER_IDS,
  FILTER_LABELS,
  filterCounts,
  matchesFilter,
  requirementsInRepo,
  visibleRequirements,
} from './filters'
import { sampleList } from './testing/sampleList'

function itemByKey(key: string): RequirementItem {
  const found = sampleList().requirements.find((item) => item.key === key)
  if (!found) throw new Error(`missing sample requirement ${key}`)
  return found
}

const SPECIFIC_FILTERS = ['needs_you', 'in_progress', 'shipped'] as const

function specificMatches(item: RequirementItem): string[] {
  return SPECIFIC_FILTERS.filter((filter) => matchesFilter(filter, item))
}

describe('filters', () => {
  it('the four filters are All, Needs you, In progress and Shipped, in that order', () => {
    expect(FILTER_IDS).toEqual(['all', 'needs_you', 'in_progress', 'shipped'])
    expect(FILTER_IDS.map((id) => FILTER_LABELS[id])).toEqual([
      'All',
      'Needs you',
      'In progress',
      'Shipped',
    ])
  })

  it("needs_you follows the server's needs_you field", () => {
    const waiting = itemByKey('alpha:M1E3')
    const working = itemByKey('alpha:M1E5')
    expect(matchesFilter('needs_you', waiting)).toBe(true)
    expect(matchesFilter('needs_you', working)).toBe(false)

    expect(matchesFilter('needs_you', { ...working, needs_you: true })).toBe(true)
    expect(matchesFilter('needs_you', { ...waiting, needs_you: false })).toBe(false)

    expect(matchesFilter('needs_you', { ...waiting, title: 'Renamed requirement' })).toBe(true)
    expect(matchesFilter('needs_you', { ...working, title: 'Needs you' })).toBe(false)
    expect(matchesFilter('needs_you', { ...waiting, state_label: 'Renamed state' })).toBe(true)
    expect(matchesFilter('needs_you', { ...working, state_label: 'Needs you' })).toBe(false)
  })

  it('shipped holds the shipped and the closed requirements', () => {
    expect(matchesFilter('shipped', itemByKey('alpha:M1E8'))).toBe(true)
    expect(matchesFilter('shipped', itemByKey('alpha:M1E3'))).toBe(false)
    expect(matchesFilter('shipped', { ...itemByKey('alpha:M1E3'), state: 'shipped' })).toBe(true)
  })

  it('a shipped requirement is never in needs_you, even if the server flags it', () => {
    const flagged = { ...itemByKey('alpha:M1E3'), state: 'closed', needs_you: true }
    expect(matchesFilter('all', flagged)).toBe(true)
    expect(matchesFilter('shipped', flagged)).toBe(true)
    expect(matchesFilter('needs_you', flagged)).toBe(false)
    expect(matchesFilter('in_progress', flagged)).toBe(false)
  })

  it('in_progress holds what is neither waiting for the person nor shipped', () => {
    const keys = sampleList()
      .requirements.filter((item) => matchesFilter('in_progress', item))
      .map((item) => item.key)
    expect(keys).toEqual(['alpha:M1E2', 'alpha:M1E5', 'beta:M1E1', 'beta:M1E2'])
  })

  it('every requirement is in exactly one of needs_you, in_progress and shipped', () => {
    const copies = [
      { ...itemByKey('alpha:M1E5'), needs_you: true },
      { ...itemByKey('alpha:M1E3'), needs_you: false },
      { ...itemByKey('alpha:M1E3'), title: 'Renamed requirement' },
      { ...itemByKey('alpha:M1E5'), title: 'Needs you' },
      { ...itemByKey('alpha:M1E3'), state_label: 'Renamed state' },
      { ...itemByKey('alpha:M1E5'), state_label: 'Needs you' },
      { ...itemByKey('alpha:M1E3'), state: 'shipped' },
      { ...itemByKey('alpha:M1E3'), state: 'closed', needs_you: true },
    ]
    const subjects = [...sampleList().requirements, ...copies]
    for (const item of subjects) {
      expect(specificMatches(item)).toHaveLength(1)
    }
  })

  it('filterCounts counts the sample as 11, 6, 4 and 1', () => {
    expect(filterCounts(sampleList().requirements)).toEqual({
      all: 11,
      needs_you: 6,
      in_progress: 4,
      shipped: 1,
    })
  })

  it('requirementsInRepo keeps the order and treats the empty name as every repository', () => {
    const items = sampleList().requirements
    expect(requirementsInRepo(items, 'beta').map((item) => item.key)).toEqual([
      'beta:M1E1',
      'beta:M1E2',
      'beta:M1E3',
    ])
    expect(requirementsInRepo(items, '').map((item) => item.key)).toEqual(
      items.map((item) => item.key),
    )
    expect(requirementsInRepo(items, 'gamma')).toEqual([])
  })

  it('filterCounts of one repository counts only that repository', () => {
    const beta = requirementsInRepo(sampleList().requirements, 'beta')
    expect(filterCounts(beta)).toEqual({
      all: 3,
      needs_you: 1,
      in_progress: 2,
      shipped: 0,
    })
  })

  it('visibleRequirements applies the repository, then the filter, and keeps list order', () => {
    const items = sampleList().requirements
    expect(visibleRequirements(items, { filter: 'needs_you', repo: 'beta' }).map((item) => item.key)).toEqual([
      'beta:M1E3',
    ])
    expect(visibleRequirements(items, { filter: 'needs_you', repo: '' }).map((item) => item.key)).toEqual([
      'alpha:M1E1',
      'alpha:M1E3',
      'alpha:M1E4',
      'alpha:M1E6',
      'alpha:M1E7',
      'beta:M1E3',
    ])
    expect(visibleRequirements(items, { filter: 'all', repo: '' }).map((item) => item.key)).toEqual(
      items.map((item) => item.key),
    )
  })
})
