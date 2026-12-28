import { describe, expect, it } from 'vitest'
import { searchHits } from './searchHits'

const ONBOARDING = {
  requirements: [
    {
      key: 'alpha:M1E1',
      title: 'Capture the onboarding outcome',
      epic_id: 'M1E1',
      repo: 'alpha',
      wbs_rel: 'alpha/docs/requirements/WBS.md',
    },
  ],
  repos: [{ name: 'beta' }],
}

describe('searchHits', () => {
  it('test_search_hits_match_a_requirement', () => {
    const hits = searchHits('onboarding', ONBOARDING)
    const hit = hits.find((item) => item.kind === 'requirement')

    expect(hit).toEqual({
      kind: 'requirement',
      label: 'Capture the onboarding outcome',
      href: '/requirements/alpha%3AM1E1',
      key: 'alpha:M1E1',
    })
    expect(hit).not.toHaveProperty('wbs_rel')
    expect(searchHits('   ', ONBOARDING)).toEqual([])
  })

  it('test_search_hits_include_a_page', () => {
    expect(searchHits('ship', { requirements: [], repos: [] })).toEqual([
      { kind: 'page', label: 'Ship', href: '/ship/environments' },
    ])
  })
})
