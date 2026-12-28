import { describe, expect, it } from 'vitest'
import { essentialRedirectTarget } from '../../../nav/destUxRoutes'
import { RECORD_SECTIONS, SHIP_PANELS, clearRedirectTarget } from './clearRoutes'

type RedirectCase = {
  pathname: string
  search: string
  hash?: string
  expected: string
}

function fromEssential(pathname: string, search: string): string {
  const target = essentialRedirectTarget(pathname, search)
  if (target === null) {
    throw new Error(`essentialRedirectTarget(${pathname}, ${search}) returned null`)
  }
  return target
}

const REDIRECT_ROWS: RedirectCase[] = [
  { pathname: '/', search: '', expected: '/requirements' },
  { pathname: '/ship', search: '?panel=pipeline', expected: '/ship/pipeline' },
  { pathname: '/ship', search: '?panel=nonsense', expected: '/ship/environments' },
  { pathname: '/ship', search: '', expected: '/ship/environments' },
  { pathname: '/ship/nonsense', search: '', expected: '/ship/environments' },
  { pathname: '/environments', search: '', expected: '/ship/environments' },
  { pathname: '/deploy', search: '', expected: '/ship/pipeline' },
  { pathname: '/flows', search: '', expected: '/ship/flows' },
  { pathname: '/settings', search: '', expected: '/settings/models' },
  { pathname: '/settings/llm', search: '', expected: '/settings/models' },
  { pathname: '/settings/agent-runtime', search: '', expected: '/agents' },
  { pathname: '/projects', search: '', expected: '/repos' },
  { pathname: '/projects/my%20repo', search: '', expected: '/repos/my%20repo' },
  { pathname: '/today', search: '', expected: '/requirements' },
  {
    pathname: '/plan',
    search: '?tab=today&repo=alpha',
    expected: '/requirements?repo=alpha',
  },
  { pathname: '/plan', search: '', expected: fromEssential('/plan', '') },
  {
    pathname: '/plan',
    search: '?tab=spec-board',
    expected: fromEssential('/plan', '?tab=spec-board'),
  },
  {
    pathname: '/requirements/alpha%3AM1E3/nonsense',
    search: '',
    expected: '/requirements/alpha%3AM1E3',
  },
  { pathname: '/wizards', search: '', expected: '/settings/setup' },
  { pathname: '/wizards/anything', search: '', expected: '/settings/setup' },
]

function splitTarget(target: string): { pathname: string; search: string; hash: string } {
  const hashAt = target.indexOf('#')
  const hash = hashAt === -1 ? '' : target.slice(hashAt)
  const beforeHash = hashAt === -1 ? target : target.slice(0, hashAt)
  const queryAt = beforeHash.indexOf('?')
  const pathname = queryAt === -1 ? beforeHash : beforeHash.slice(0, queryAt)
  const search = queryAt === -1 ? '' : beforeHash.slice(queryAt)
  return { pathname, search, hash }
}

const RECORD_SECTION_NAMES = ['overview', 'plan', 'agent', 'evidence', 'release'] as const
const SHIP_PANEL_NAMES = ['environments', 'pipeline', 'flows'] as const

describe('clearRedirectTarget', () => {
  it('every row of the redirect table', () => {
    for (const row of REDIRECT_ROWS) {
      const label = `${row.pathname}${row.search}${row.hash ?? ''}`
      expect(clearRedirectTarget(row.pathname, row.search, row.hash), label).toBe(row.expected)
    }
  })

  it('other query parameters and the hash survive', () => {
    expect(clearRedirectTarget('/ship', '?panel=flows&project=alpha', '#x')).toBe(
      '/ship/flows?project=alpha#x',
    )
  })

  it('paths that must not redirect', () => {
    expect([...SHIP_PANELS]).toEqual([...SHIP_PANEL_NAMES])
    expect([...RECORD_SECTIONS]).toEqual([...RECORD_SECTION_NAMES])

    const stable: Array<[string, string]> = [
      ['/requirements', ''],
      ['/requirements/alpha%3AM1E3', ''],
      ['/agents', ''],
      ['/repos', ''],
      ['/repos/alpha', ''],
      ['/settings/models', ''],
      ['/settings/fleet', ''],
      ['/settings/features', ''],
      ['/settings/setup', ''],
      ['/flows/abc', ''],
      ['/projects/alpha/charts', ''],
      ['/plan', '?tab=story'],
      ['/wiki', ''],
      ['/board/1', ''],
    ]
    for (const section of RECORD_SECTION_NAMES) {
      stable.push([`/requirements/alpha%3AM1E3/${section}`, ''])
    }
    for (const panel of SHIP_PANEL_NAMES) {
      stable.push([`/ship/${panel}`, ''])
    }
    for (const [pathname, search] of stable) {
      expect(clearRedirectTarget(pathname, search), `${pathname}${search}`).toBeNull()
    }
  })

  it('a target never redirects again', () => {
    for (const row of REDIRECT_ROWS) {
      const target = clearRedirectTarget(row.pathname, row.search, row.hash)
      const label = `${row.pathname}${row.search}${row.hash ?? ''}`
      expect(target, label).not.toBeNull()
      const parts = splitTarget(target as string)
      expect(clearRedirectTarget(parts.pathname, parts.search, parts.hash), `${label} -> ${target}`).toBeNull()
    }
  })

  it('trailing slashes are ignored', () => {
    expect(clearRedirectTarget('/ship/', '')).toBe(clearRedirectTarget('/ship', ''))
    expect(clearRedirectTarget('/deploy/', '')).toBe(clearRedirectTarget('/deploy', ''))
    expect(clearRedirectTarget('/ship/', '')).toBe('/ship/environments')
    expect(clearRedirectTarget('/deploy/', '')).toBe('/ship/pipeline')
  })

  it('plan with an id keeps the existing behaviour', () => {
    const search = '?id=M1E2&repo=alpha'
    expect(clearRedirectTarget('/plan', search)).toBe(essentialRedirectTarget('/plan', search))
  })
})
