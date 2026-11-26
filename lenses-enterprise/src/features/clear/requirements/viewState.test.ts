import { describe, expect, it } from 'vitest'
import { FILTER_IDS } from './filters'
import { GROUPINGS } from './flowModel'
import {
  DEFAULT_VIEW_STATE,
  parseViewState,
  VIEW_IDS,
  viewStateSearch,
  type ViewState,
} from './viewState'

const NAMES = ['alpha', 'beta']

describe('parseViewState', () => {
  it('an empty search gives the defaults', () => {
    expect(parseViewState('', NAMES)).toEqual(DEFAULT_VIEW_STATE)
    expect(parseViewState('?', NAMES)).toEqual(DEFAULT_VIEW_STATE)
  })

  it('reads view, filter, repo and lanes', () => {
    const expected: ViewState = {
      view: 'list',
      filter: 'needs_you',
      repo: 'beta',
      lanes: 'agent',
    }
    expect(parseViewState('?view=list&filter=needs_you&repo=beta&lanes=agent', NAMES)).toEqual(
      expected,
    )
    expect(parseViewState('view=list&filter=needs_you&repo=beta&lanes=agent', NAMES)).toEqual(
      expected,
    )
  })

  it('falls back to the default for a value it does not know', () => {
    expect(parseViewState('?view=board', NAMES)).toEqual(DEFAULT_VIEW_STATE)
    expect(parseViewState('?filter=mine', NAMES)).toEqual(DEFAULT_VIEW_STATE)
    expect(parseViewState('?lanes=team', NAMES)).toEqual(DEFAULT_VIEW_STATE)
    expect(parseViewState('?view=board&filter=mine&lanes=team', NAMES)).toEqual(DEFAULT_VIEW_STATE)

    expect(parseViewState('?view=board&filter=needs_you&repo=beta&lanes=agent', NAMES)).toEqual({
      view: 'flow',
      filter: 'needs_you',
      repo: 'beta',
      lanes: 'agent',
    })
    expect(parseViewState('?view=list&filter=mine&repo=alpha&lanes=repository', NAMES)).toEqual({
      view: 'list',
      filter: 'all',
      repo: 'alpha',
      lanes: 'repository',
    })
    expect(parseViewState('?view=list&filter=shipped&repo=beta&lanes=team', NAMES)).toEqual({
      view: 'list',
      filter: 'shipped',
      repo: 'beta',
      lanes: 'none',
    })
  })

  it('a repository the workspace does not have is treated as all repositories', () => {
    expect(parseViewState('?repo=gamma', NAMES)).toEqual(DEFAULT_VIEW_STATE)
    expect(parseViewState('?view=list&filter=shipped&repo=missing&lanes=agent', NAMES)).toEqual({
      view: 'list',
      filter: 'shipped',
      repo: '',
      lanes: 'agent',
    })
  })
})

describe('viewStateSearch', () => {
  it('writes nothing for the defaults', () => {
    expect(viewStateSearch(DEFAULT_VIEW_STATE)).toBe('')
  })

  it('writes only what differs from the defaults, in a fixed order', () => {
    expect(
      viewStateSearch({
        view: 'list',
        filter: 'needs_you',
        repo: 'beta',
        lanes: 'agent',
      }),
    ).toBe('?view=list&filter=needs_you&repo=beta&lanes=agent')
    expect(viewStateSearch({ ...DEFAULT_VIEW_STATE, filter: 'shipped' })).toBe('?filter=shipped')
  })

  it('keeps parameters that are not its own', () => {
    expect(viewStateSearch(DEFAULT_VIEW_STATE, '?q=x&view=list&tab=1')).toBe('?q=x&tab=1')
    expect(
      viewStateSearch({ ...DEFAULT_VIEW_STATE, lanes: 'repository' }, '?q=x&view=list&tab=1'),
    ).toBe('?q=x&tab=1&lanes=repository')
  })

  it('replaces its own parameters instead of repeating them', () => {
    expect(
      viewStateSearch({ ...DEFAULT_VIEW_STATE, filter: 'needs_you' }, '?filter=shipped&filter=all'),
    ).toBe('?filter=needs_you')
  })

  it('round-trips every combination', () => {
    for (const view of VIEW_IDS) {
      for (const filter of FILTER_IDS) {
        for (const lanes of GROUPINGS) {
          for (const repo of ['', 'beta']) {
            const state: ViewState = { view, filter, repo, lanes }
            expect(parseViewState(viewStateSearch(state), NAMES)).toEqual(state)
          }
        }
      }
    }
  })

  it('round-trips a repository name that needs encoding', () => {
    const repo = 'my repo/α&b'
    const state: ViewState = {
      view: 'list',
      filter: 'shipped',
      repo,
      lanes: 'agent',
    }
    const search = viewStateSearch(state)
    expect(search).toContain('%26')
    expect(parseViewState(search, [repo])).toEqual(state)
    const params = new URLSearchParams(search)
    expect(params.get('repo')).toBe(repo)
    expect(params.get('view')).toBe('list')
    expect(params.get('filter')).toBe('shipped')
    expect(params.get('lanes')).toBe('agent')
  })
})
