import { describe, expect, it, beforeEach } from 'vitest'
import { pushRecentSearch, readRecentSearches } from './unifiedSearchPrefs'

describe('unifiedSearchPrefs', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('stores recent queries newest-first without duplicates', () => {
    pushRecentSearch('alpha')
    pushRecentSearch('beta')
    pushRecentSearch('alpha')
    expect(readRecentSearches()).toEqual(['alpha', 'beta'])
  })
})
