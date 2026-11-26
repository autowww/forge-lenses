import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { clearRedirectTarget } from './clearRoutes'
import {
  LEGACY_ROUTES,
  TARGET_EXCEPTIONS,
  type LegacyOutcome,
  type LegacyRoute,
} from './legacyRouteOutcomes'

const testDir = dirname(fileURLToPath(import.meta.url))
const contractPath = join(
  testDir,
  '../../../../../docs/design/ux-interface/clear-ui/legacy-route-map.json',
)

type ContractRoute = {
  legacy_id: string
  legacy_route: string
  source_disposition: string
  proposed_route: string | null
}

type LeafRow =
  | { kind: 'redirect'; to: string }
  | { kind: 'same' }
  | { kind: 'fold'; lands: 'P6' | 'P8' | 'P9' }

const LEAF_TABLE: Readonly<Record<string, LeafRow>> = {
  home: { kind: 'redirect', to: '/requirements' },
  'spec-board': { kind: 'redirect', to: '/requirements' },
  plan: { kind: 'redirect', to: '/requirements' },
  'plan-today': { kind: 'redirect', to: '/requirements' },
  today: { kind: 'redirect', to: '/requirements' },
  projects: { kind: 'redirect', to: '/repos' },
  'project-detail': { kind: 'redirect', to: '/repos/alpha' },
  environments: { kind: 'redirect', to: '/ship/environments' },
  deploy: { kind: 'redirect', to: '/ship/pipeline' },
  flows: { kind: 'redirect', to: '/ship/flows' },
  'agent-runtime': { kind: 'redirect', to: '/agents' },
  'settings-llm': { kind: 'redirect', to: '/settings/models' },
  wizards: { kind: 'redirect', to: '/settings/setup' },
  'settings-fleet': { kind: 'same' },
  'settings-features': { kind: 'same' },
  'plan-story': { kind: 'fold', lands: 'P6' },
  'plan-source': { kind: 'fold', lands: 'P6' },
  wbs: { kind: 'fold', lands: 'P6' },
  'wbs-view': { kind: 'fold', lands: 'P6' },
  'docs-health': { kind: 'fold', lands: 'P6' },
  'workspace-md': { kind: 'fold', lands: 'P6' },
  'methodology-evidence': { kind: 'fold', lands: 'P6' },
  rollout: { kind: 'fold', lands: 'P6' },
  'foundry-run': { kind: 'fold', lands: 'P6' },
  'project-forge-run': { kind: 'fold', lands: 'P8' },
  'docs-health-session': { kind: 'fold', lands: 'P8' },
  'agentic-bridge': { kind: 'fold', lands: 'P8' },
  foundry: { kind: 'fold', lands: 'P8' },
  'project-branching': { kind: 'fold', lands: 'P9' },
}

const DOCUMENTED_EXCEPTIONS: Readonly<Record<string, string>> = {
  'settings-fleet': '/settings/fleet',
  'settings-features': '/settings/features',
  wizards: '/settings/setup',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readContractRoute(value: unknown): ContractRoute {
  if (!isRecord(value)) throw new Error('contract route is not an object')
  const legacyId = value.legacy_id
  const legacyRoute = value.legacy_route
  const disposition = value.source_disposition
  const proposed = value.proposed_route
  if (
    typeof legacyId !== 'string' ||
    typeof legacyRoute !== 'string' ||
    typeof disposition !== 'string'
  ) {
    throw new Error('contract route is missing string fields')
  }
  if (proposed !== null && typeof proposed !== 'string') {
    throw new Error(`contract route ${legacyId} has a bad proposed_route`)
  }
  return {
    legacy_id: legacyId,
    legacy_route: legacyRoute,
    source_disposition: disposition,
    proposed_route: proposed,
  }
}

function readContract(): ContractRoute[] {
  const parsed: unknown = JSON.parse(readFileSync(contractPath, 'utf-8'))
  if (!isRecord(parsed) || !Array.isArray(parsed.routes)) {
    throw new Error('legacy route contract is missing routes')
  }
  return parsed.routes.map(readContractRoute)
}

function splitLocation(value: string): { path: string; search: string } {
  const queryAt = value.indexOf('?')
  if (queryAt === -1) return { path: value, search: '' }
  return { path: value.slice(0, queryAt), search: value.slice(queryAt) }
}

function routePathToRegExp(routePath: string): RegExp {
  const body = routePath
    .split(/(:[A-Za-z][A-Za-z0-9]*|\*)/g)
    .map((part) => {
      if (part.startsWith(':')) return '[^/]+'
      if (part === '*') return '.*'
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    })
    .join('')
  return new RegExp(`^${body}$`)
}

function sampleMatchesRoute(route: string, sample: string): boolean {
  const routeLoc = splitLocation(route)
  const sampleLoc = splitLocation(sample)
  if (routeLoc.search !== '' && !sample.includes(routeLoc.search.slice(1))) return false
  return routePathToRegExp(routeLoc.path).test(sampleLoc.path)
}

function targetOf(outcome: LegacyOutcome): string | undefined {
  switch (outcome.kind) {
    case 'redirect':
    case 'same':
    case 'fold':
      return outcome.target
    case 'optional':
    case 'leave':
      return undefined
  }
}

function landingPath(route: LegacyRoute): string {
  if (route.outcome.kind === 'redirect') return route.outcome.to
  return splitLocation(route.sample).path
}

function matchesPattern(pathname: string, pattern: string): boolean {
  const path = pathname.replace(/^\/+/, '')
  const normalized = pattern.replace(/^\/+/, '')
  return routePathToRegExp(normalized).test(path)
}

function collectAppPatterns(source: string): string[] {
  const patterns: string[] = []
  const re = /path="([^"]*)"/g
  let match: RegExpExecArray | null
  while ((match = re.exec(source)) !== null) {
    const value = match[1]
    if (value === '*' || value === '/') continue
    patterns.push(value)
  }
  // The Blueprints wizard routes are nested: the session child is the relative
  // path `session/:sessionId`, so a full URL only matches the joined patterns.
  patterns.push('blueprints/wizard', 'blueprints/wizard/session/:sessionId')
  return patterns
}

describe('legacy route outcomes', () => {
  const contract = readContract()

  it('covers exactly the 64 routes of the contract', () => {
    const contractIds = contract.map((entry) => entry.legacy_id)
    const ids = LEGACY_ROUTES.map((route) => route.id)
    expect(ids).toEqual(contractIds)
    expect(ids).toHaveLength(64)
  })

  it('route strings equal the contract', () => {
    expect(LEGACY_ROUTES.map((route) => route.route)).toEqual(
      contract.map((entry) => entry.legacy_route),
    )
  })

  it('dispositions agree', () => {
    expect(contract).toHaveLength(LEGACY_ROUTES.length)
    contract.forEach((entry, index) => {
      const kind = LEGACY_ROUTES[index].outcome.kind
      if (entry.source_disposition === 'stay-optional') {
        expect(kind, entry.legacy_id).toBe('optional')
      } else if (entry.source_disposition === 'leave') {
        expect(kind, entry.legacy_id).toBe('leave')
      } else {
        expect(['replace', 'keep', 'fold'], entry.legacy_id).toContain(entry.source_disposition)
        expect(['redirect', 'same', 'fold'], entry.legacy_id).toContain(kind)
      }
    })
    expect(LEGACY_ROUTES.filter((route) => route.outcome.kind === 'optional')).toHaveLength(30)
    expect(LEGACY_ROUTES.filter((route) => route.outcome.kind === 'leave')).toHaveLength(5)
  })

  it('targets equal the proposed routes except the documented exceptions', () => {
    expect(TARGET_EXCEPTIONS).toEqual(DOCUMENTED_EXCEPTIONS)
    expect(Object.keys(TARGET_EXCEPTIONS)).toHaveLength(3)
    contract.forEach((entry, index) => {
      const outcome = LEGACY_ROUTES[index].outcome
      const exception = DOCUMENTED_EXCEPTIONS[entry.legacy_id]
      if (exception !== undefined) {
        expect(targetOf(outcome), entry.legacy_id).toBe(exception)
        return
      }
      if (entry.proposed_route === null) {
        expect(['optional', 'leave'], entry.legacy_id).toContain(outcome.kind)
        expect(targetOf(outcome), entry.legacy_id).toBeUndefined()
        return
      }
      expect(targetOf(outcome), entry.legacy_id).toBe(entry.proposed_route)
    })
  })

  it('the outcome table matches the leaf', () => {
    const leafIds = Object.keys(LEAF_TABLE)
    expect(leafIds).toHaveLength(29)
    const declared = LEGACY_ROUTES.filter(
      (route) => route.outcome.kind !== 'optional' && route.outcome.kind !== 'leave',
    ).map((route) => route.id)
    expect([...declared].sort()).toEqual([...leafIds].sort())
    for (const id of leafIds) {
      const expected = LEAF_TABLE[id]
      const route = LEGACY_ROUTES.find((item) => item.id === id)
      expect(route, id).toBeDefined()
      if (!route) continue
      expect(route.outcome.kind, id).toBe(expected.kind)
      if (expected.kind === 'redirect' && route.outcome.kind === 'redirect') {
        expect(route.outcome.to, id).toBe(expected.to)
      }
      if (expected.kind === 'fold' && route.outcome.kind === 'fold') {
        expect(route.outcome.lands, id).toBe(expected.lands)
      }
    }
  })

  it('every sample matches its route pattern', () => {
    for (const route of LEGACY_ROUTES) {
      expect(sampleMatchesRoute(route.route, route.sample), route.id).toBe(true)
    }
  })

  it('redirect samples land where the table says', () => {
    for (const route of LEGACY_ROUTES) {
      if (route.outcome.kind !== 'redirect') continue
      const { path, search } = splitLocation(route.sample)
      expect(clearRedirectTarget(path, search), route.id).toBe(route.outcome.to)
    }
  })

  it('same, fold, optional and leave samples do not redirect', () => {
    for (const route of LEGACY_ROUTES) {
      if (route.outcome.kind === 'redirect') continue
      const { path, search } = splitLocation(route.sample)
      expect(clearRedirectTarget(path, search), route.id).toBeNull()
    }
  })

  it('every landing path is routable', () => {
    const source = readFileSync(join(testDir, '../../../App.tsx'), 'utf-8')
    const patterns = collectAppPatterns(source)
    for (const route of LEGACY_ROUTES) {
      const landing = landingPath(route)
      const matched = patterns.some((pattern) => matchesPattern(landing, pattern))
      expect(matched, `${route.id} → ${landing}`).toBe(true)
    }
  })

  it('folds name the phase that completes them', () => {
    const folds = LEGACY_ROUTES.filter((route) => route.outcome.kind === 'fold')
    expect(folds.length).toBeGreaterThan(0)
    for (const route of folds) {
      if (route.outcome.kind !== 'fold') continue
      expect(['P6', 'P8', 'P9'], route.id).toContain(route.outcome.lands)
    }
  })
})
