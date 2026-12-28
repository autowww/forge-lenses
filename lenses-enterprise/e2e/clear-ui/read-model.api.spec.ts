/**
 * P1 read model. API project only: the `request` fixture, so no browser starts.
 * The oracle table is the fixture contract. Expectations are not read from the server.
 */
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import type { APIRequestContext } from '@playwright/test'

import { ORIGIN, apiGet, expect, fixtureInfo, keySegment, test } from './helpers'

type NextAction = {
  id: string
  label: string
  enabled: boolean
  blocked_reason: string
  section: string
}

type RequirementItem = {
  key: string
  title: string
  column: string
  phase: string
  state: string
  overlays: string[]
  next_action: NextAction
  needs_you: boolean
  requirement_revision: string
  plan_revision: string
}

type RawResponse = {
  status: number
  contentType: string
  text: string
  body: Record<string, unknown>
}

/** Same rows as EXPECTED in the clear-UI fixture builder, in list order. */
const ORACLE = [
  { key: 'alpha:M1E1', column: 'intent', phase: 'define', state: 'draft', nextActionId: 'plan.request', enabled: true },
  { key: 'alpha:M1E2', column: 'specify', phase: 'plan', state: 'planning', nextActionId: 'plan.wait', enabled: false },
  { key: 'alpha:M1E3', column: 'ready', phase: 'plan', state: 'awaiting_approval', nextActionId: 'plan.approve', enabled: true },
  { key: 'alpha:M1E4', column: 'charged', phase: 'build', state: 'ready', nextActionId: 'assign', enabled: true },
  { key: 'alpha:M1E5', column: 'apply', phase: 'build', state: 'running', nextActionId: 'run.follow', enabled: false },
  { key: 'alpha:M1E6', column: 'apply', phase: 'build', state: 'blocked', nextActionId: 'fix', enabled: true },
  { key: 'alpha:M1E7', column: 'verify', phase: 'review', state: 'in_review', nextActionId: 'evidence.approve', enabled: true },
  { key: 'alpha:M1E8', column: 'archived', phase: 'release', state: 'closed', nextActionId: 'none', enabled: false },
  { key: 'beta:M1E1', column: 'charged', phase: 'build', state: 'ready', nextActionId: 'assign', enabled: false },
  { key: 'beta:M1E2', column: 'apply', phase: 'build', state: 'blocked', nextActionId: 'fix', enabled: false },
  { key: 'beta:M1E3', column: 'verify', phase: 'review', state: 'docs_stale', nextActionId: 'docs.refresh', enabled: true },
] as const

type OracleRow = (typeof ORACLE)[number]

const PHASES = [
  { id: 'define', label: 'Define' },
  { id: 'plan', label: 'Plan' },
  { id: 'build', label: 'Build' },
  { id: 'review', label: 'Review' },
  { id: 'release', label: 'Release' },
] as const

const SECTION_IDS = ['overview', 'plan', 'agent', 'evidence', 'release'] as const

const SECTION_FOR_PHASE: Record<string, (typeof SECTION_IDS)[number]> = {
  define: 'overview',
  plan: 'plan',
  build: 'agent',
  review: 'evidence',
  release: 'release',
}

const NEXT_ACTION_FIELDS = ['blocked_reason', 'enabled', 'id', 'label', 'section']

const EMPTY_PLAN_REVISION = new Set(['alpha:M1E1', 'alpha:M1E2'])

const DIRTY_REASON = 'The repository has uncommitted changes.'

const HEX16 = /^[0-9a-f]{16}$/

const GENERATED_AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

const ESCAPE_SEGMENTS = ['..%2Falpha%3AM1E3', '%2Fetc%3AM1E1', '.git%3AM1E1']

function oracleRow(key: string): OracleRow {
  const row = ORACLE.find((item) => item.key === key)
  if (!row) throw new Error(`oracle has no ${key}`)
  return row
}

function parseJsonObject(text: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(text) as unknown
    if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    /* error bodies that are not JSON still fail the status and error assertions */
  }
  return { _raw: text.slice(0, 500) }
}

function requirementItems(body: Record<string, unknown>): RequirementItem[] {
  expect(Array.isArray(body.requirements)).toBe(true)
  return body.requirements as RequirementItem[]
}

function requireItem(items: RequirementItem[], key: string): RequirementItem {
  const item = items.find((entry) => entry.key === key)
  expect(item, key).toBeDefined()
  return item as RequirementItem
}

/** Literal URL. Callers that pass an already encoded segment must not use keySegment. */
async function getExact(request: APIRequestContext, url: string): Promise<RawResponse> {
  const res = await request.get(url)
  const text = await res.text()
  return {
    status: res.status(),
    contentType: res.headers()['content-type'] ?? '',
    text,
    body: parseJsonObject(text),
  }
}

/** helpers.ts has no POST helper. The URL is built from ORIGIN and sent as written. */
async function postExact(request: APIRequestContext, url: string): Promise<number> {
  const res = await request.post(url)
  await res.text()
  return res.status()
}

async function loadList(
  request: APIRequestContext,
  query = '',
): Promise<{ status: number; body: Record<string, unknown>; items: RequirementItem[] }> {
  const apiPath = query.length > 0 ? `/api/requirements?${query}` : '/api/requirements'
  const { status, body } = await apiGet(request, apiPath)
  return { status, body, items: requirementItems(body) }
}

async function loadRecord(
  request: APIRequestContext,
  key: string,
): Promise<{ status: number; body: Record<string, unknown> }> {
  return apiGet(request, `/api/requirements/${keySegment(key)}`)
}

function stateSnapshot(items: RequirementItem[]): Array<{
  key: string
  column: string
  phase: string
  state: string
  nextActionId: string
  enabled: boolean
}> {
  return ORACLE.map((row) => {
    const item = requireItem(items, row.key)
    return {
      key: row.key,
      column: item.column,
      phase: item.phase,
      state: item.state,
      nextActionId: item.next_action.id,
      enabled: item.next_action.enabled,
    }
  })
}

function oracleSnapshot(): ReturnType<typeof stateSnapshot> {
  return ORACLE.map((row) => ({
    key: row.key,
    column: row.column,
    phase: row.phase,
    state: row.state,
    nextActionId: row.nextActionId,
    enabled: row.enabled,
  }))
}

function repoDirty(body: Record<string, unknown>, name: string): boolean | undefined {
  expect(Array.isArray(body.repos)).toBe(true)
  const repos = body.repos as Array<{ name: string; dirty: boolean }>
  return repos.find((row) => row.name === name)?.dirty
}

function porcelain(dir: string): string {
  return execFileSync('git', ['-C', dir, 'status', '--porcelain'], { encoding: 'utf8' })
}

test.describe('read model', () => {
  test('A-S01 list returns the eleven fixture requirements in order', async ({ request }) => {
    const { status, body, items } = await loadList(request)
    expect(status).toBe(200)
    expect(body.ok).toBe(true)
    expect(items.map((item) => item.key)).toEqual(ORACLE.map((row) => row.key))
  })

  test('A-S02 every list item matches the oracle column, phase, state and next action', async ({ request }) => {
    const { status, items } = await loadList(request)
    expect(status).toBe(200)
    for (const row of ORACLE) {
      const item = requireItem(items, row.key)
      expect(item.column, row.key).toBe(row.column)
      expect(item.phase, row.key).toBe(row.phase)
      expect(item.state, row.key).toBe(row.state)
      expect(item.next_action?.id, row.key).toBe(row.nextActionId)
      expect(item.next_action?.enabled, row.key).toBe(row.enabled)
    }
  })

  test('A-S03 phases are Define, Plan, Build, Review, Release in order', async ({ request }) => {
    const { status, body, items } = await loadList(request)
    expect(status).toBe(200)
    expect(body.phases).toEqual(PHASES.map((phase) => ({ id: phase.id, label: phase.label })))
    const ids = PHASES.map((phase) => phase.id)
    for (const item of items) expect(ids, item.key).toContain(item.phase)
  })

  test('A-S04 shared Epic id resolves per repository', async ({ request }) => {
    const { items } = await loadList(request)
    const alpha = requireItem(items, 'alpha:M1E1')
    const beta = requireItem(items, 'beta:M1E1')
    const alphaRow = oracleRow('alpha:M1E1')
    const betaRow = oracleRow('beta:M1E1')
    expect(alpha.phase).toBe(alphaRow.phase)
    expect(beta.phase).toBe(betaRow.phase)
    expect(alpha.phase).not.toBe(beta.phase)
    expect(alpha.title).not.toBe(beta.title)
    expect(alpha.requirement_revision).not.toBe(beta.requirement_revision)

    const alphaRecord = await loadRecord(request, 'alpha:M1E1')
    const betaRecord = await loadRecord(request, 'beta:M1E1')
    expect(alphaRecord.status).toBe(200)
    expect(betaRecord.status).toBe(200)
    expect(alphaRecord.body.key).toBe('alpha:M1E1')
    expect(betaRecord.body.key).toBe('beta:M1E1')
    expect(alphaRecord.body.phase).toBe(alpha.phase)
    expect(betaRecord.body.phase).toBe(beta.phase)
    expect(alphaRecord.body.title).toBe(alpha.title)
    expect(betaRecord.body.title).toBe(beta.title)
    expect(alphaRecord.body.requirement_revision).toBe(alpha.requirement_revision)
    expect(betaRecord.body.requirement_revision).toBe(beta.requirement_revision)
  })

  test('A-S05 record agrees with the list item for every key', async ({ request }) => {
    const { status, items } = await loadList(request)
    expect(status).toBe(200)
    expect(items).toHaveLength(ORACLE.length)
    for (const item of items) {
      const record = await loadRecord(request, item.key)
      expect(record.status, item.key).toBe(200)
      expect(record.body.key, item.key).toBe(item.key)
      expect(record.body.phase, item.key).toBe(item.phase)
      expect(record.body.state, item.key).toBe(item.state)
      expect(record.body.next_action, item.key).toEqual(item.next_action)
      expect(record.body.requirement_revision, item.key).toBe(item.requirement_revision)
      expect(record.body.plan_revision, item.key).toBe(item.plan_revision)
    }
  })

  test('A-S06 every record has five sections and exactly one current', async ({ request }) => {
    for (const row of ORACLE) {
      const record = await loadRecord(request, row.key)
      expect(record.status, row.key).toBe(200)
      expect(Array.isArray(record.body.sections), row.key).toBe(true)
      const sections = record.body.sections as Array<{ id: string; current: boolean }>
      expect(sections.map((section) => section.id), row.key).toEqual([...SECTION_IDS])
      const current = sections.filter((section) => section.current).map((section) => section.id)
      expect(current, row.key).toEqual([SECTION_FOR_PHASE[row.phase]])
    }
  })

  test('A-S07 next action fields, needs_you, and blocked reasons', async ({ request }) => {
    const { items } = await loadList(request)
    for (const row of ORACLE) {
      const item = requireItem(items, row.key)
      expect(item.next_action, row.key).toEqual(expect.any(Object))
      expect(Object.keys(item.next_action).sort(), row.key).toEqual(NEXT_ACTION_FIELDS)
      expect(typeof item.next_action.id, row.key).toBe('string')
      expect(typeof item.next_action.label, row.key).toBe('string')
      expect(typeof item.next_action.enabled, row.key).toBe('boolean')
      expect(typeof item.next_action.blocked_reason, row.key).toBe('string')
      expect(typeof item.next_action.section, row.key).toBe('string')
      expect(item.needs_you, row.key).toBe(item.next_action.enabled)
      if (item.next_action.enabled) expect(item.next_action.blocked_reason, row.key).toBe('')
    }
    for (const key of ['beta:M1E1', 'beta:M1E2']) {
      const item = requireItem(items, key)
      expect(item.next_action.enabled, key).toBe(false)
      expect(item.next_action.blocked_reason.length, key).toBeGreaterThan(0)
    }
  })

  test('A-S08 dirty repository blocks only assign and fix', async ({ request }) => {
    const { body, items } = await loadList(request)
    for (const key of ['beta:M1E1', 'beta:M1E2']) {
      const item = requireItem(items, key)
      expect(item.next_action.enabled, key).toBe(false)
      expect(item.next_action.blocked_reason, key).toBe(DIRTY_REASON)
    }
    const refresh = requireItem(items, 'beta:M1E3')
    expect(refresh.next_action.id).toBe(oracleRow('beta:M1E3').nextActionId)
    expect(refresh.next_action.enabled).toBe(true)
    expect(refresh.next_action.blocked_reason).not.toBe(DIRTY_REASON)
    expect(repoDirty(body, 'alpha')).toBe(false)
    expect(repoDirty(body, 'beta')).toBe(true)
  })

  test('A-S09 failed gate comes from the run, not an overlay', async ({ request }) => {
    const blocked = await loadRecord(request, 'alpha:M1E6')
    expect(blocked.status).toBe(200)
    expect(blocked.body.state).toBe(oracleRow('alpha:M1E6').state)
    expect(blocked.body.run).toEqual(expect.any(Object))
    const failedRun = blocked.body.run as { verdict: string; gate: string }
    expect(failedRun.verdict).toBe('fail')
    expect(failedRun.gate).toBe('unit-tests')
    expect(Array.isArray(blocked.body.overlays)).toBe(true)
    expect(blocked.body.overlays as string[]).not.toContain('blocked')

    const pending = await loadRecord(request, 'alpha:M1E5')
    expect(pending.status).toBe(200)
    expect(pending.body.run).toEqual(expect.any(Object))
    expect((pending.body.run as { verdict: string }).verdict).toBe('pending')

    const passed = await loadRecord(request, 'alpha:M1E7')
    expect(passed.status).toBe(200)
    expect(passed.body.run).toEqual(expect.any(Object))
    const passedRun = passed.body.run as { verdict: string; commit: string }
    expect(passedRun.verdict).toBe('pass')
    expect(passedRun.commit).toHaveLength(40)
  })

  test('A-S10 revisions are 16 lowercase hex and stable across requests', async ({ request }) => {
    const first = await loadList(request)
    const second = await loadList(request)
    expect(first.status).toBe(200)
    expect(second.status).toBe(200)
    for (const row of ORACLE) {
      const item = requireItem(first.items, row.key)
      expect(item.requirement_revision, row.key).toMatch(HEX16)
      if (EMPTY_PLAN_REVISION.has(row.key)) expect(item.plan_revision, row.key).toBe('')
      else expect(item.plan_revision, row.key).toMatch(HEX16)
    }
    const revisions = (items: RequirementItem[]) =>
      ORACLE.map((row) => {
        const item = requireItem(items, row.key)
        return { key: row.key, requirement_revision: item.requirement_revision, plan_revision: item.plan_revision }
      })
    expect(revisions(second.items)).toEqual(revisions(first.items))
  })

  test('A-S11 repository filter selects beta, both, or none', async ({ request }) => {
    const beta = await loadList(request, 'repo=beta')
    expect(beta.status).toBe(200)
    expect(beta.body.ok).toBe(true)
    expect(beta.items.map((item) => item.key)).toEqual(ORACLE.filter((row) => row.key.startsWith('beta:')).map((row) => row.key))
    expect(Array.isArray(beta.body.repos)).toBe(true)
    expect(beta.body.repos).toHaveLength(1)
    expect((beta.body.repos as Array<{ name: string }>)[0]?.name).toBe('beta')

    const both = await loadList(request, 'repo=alpha&repo=beta')
    expect(both.status).toBe(200)
    expect(both.body.ok).toBe(true)
    expect(both.items.map((item) => item.key)).toEqual(ORACLE.map((row) => row.key))

    const none = await loadList(request, 'repo=nosuch')
    expect(none.status).toBe(200)
    expect(none.body.ok).toBe(true)
    expect(none.items).toEqual([])
  })

  test('A-S12 unknown requirement is a clean 404', async ({ request }) => {
    for (const key of ['alpha:M9E9', 'nosuchrepo:M1E1']) {
      const res = await getExact(request, `${ORIGIN}/api/requirements/${keySegment(key)}`)
      expect(res.status, key).toBe(404)
      expect(res.body.ok, key).toBe(false)
      expect(res.body.error, key).toBe('requirement_not_found')
      expect(typeof res.body.detail, key).toBe('string')
      expect(String(res.body.detail).length, key).toBeGreaterThan(0)
      expect(res.contentType.toLowerCase(), key).toContain('application/json')
    }
  })

  test('A-S13 malformed key is a clean 400', async ({ request }) => {
    for (const key of ['M1E3', 'alpha:', 'alpha:M1E3S1']) {
      const res = await getExact(request, `${ORIGIN}/api/requirements/${keySegment(key)}`)
      expect(res.status, key).toBe(400)
      expect(res.body.error, key).toBe('invalid_key')
    }
  })

  test('A-S14 key cannot leave the workspace', async ({ request }) => {
    const workspace = fixtureInfo().workspace
    expect(workspace.length).toBeGreaterThan(0)
    for (const segment of ESCAPE_SEGMENTS) {
      const res = await getExact(request, `${ORIGIN}/api/requirements/${segment}`)
      expect(res.status, segment).toBe(400)
      expect(res.body.error, segment).toBe('invalid_key')
      expect(res.text, segment).not.toContain('/home')
      expect(res.text, segment).not.toContain('/tmp')
      expect(res.text, segment).not.toContain(workspace)
    }
  })

  test('A-S15 deeper path is not a read-model resource', async ({ request }) => {
    const res = await getExact(request, `${ORIGIN}/api/requirements/alpha%3AM1E3/plan`)
    expect(res.status).toBe(404)
    expect(res.body.error).toBe('not_found')
  })

  test('A-S16 encoded colon and plain colon are the same requirement', async ({ request }) => {
    const encoded = await getExact(request, `${ORIGIN}/api/requirements/alpha%3AM1E3`)
    const plain = await getExact(request, `${ORIGIN}/api/requirements/alpha:M1E3`)
    const lower = await getExact(request, `${ORIGIN}/api/requirements/alpha%3Am1e3`)
    expect(encoded.status).toBe(200)
    expect(plain.status).toBe(200)
    expect(lower.status).toBe(200)
    expect(encoded.body.key).toBe('alpha:M1E3')
    expect(plain.body.key).toBe(encoded.body.key)
    expect(plain.body.requirement_revision).toBe(encoded.body.requirement_revision)
    expect(plain.body.plan_revision).toBe(encoded.body.plan_revision)
    expect(lower.body.key).toBe('alpha:M1E3')
  })

  test('A-S17 read model leaves the fixture repositories unchanged', async ({ request }) => {
    const reads = [
      `${ORIGIN}/api/requirements`,
      `${ORIGIN}/api/requirements?repo=beta`,
      `${ORIGIN}/api/requirements?repo=alpha&repo=beta`,
      `${ORIGIN}/api/requirements?repo=nosuch`,
      ...ORACLE.map((row) => `${ORIGIN}/api/requirements/${keySegment(row.key)}`),
      ...['alpha:M9E9', 'nosuchrepo:M1E1', 'M1E3', 'alpha:', 'alpha:M1E3S1'].map(
        (key) => `${ORIGIN}/api/requirements/${keySegment(key)}`,
      ),
      ...ESCAPE_SEGMENTS.map((segment) => `${ORIGIN}/api/requirements/${segment}`),
      `${ORIGIN}/api/requirements/alpha%3AM1E3/plan`,
      `${ORIGIN}/api/requirements/alpha%3AM1E3`,
      `${ORIGIN}/api/requirements/alpha:M1E3`,
      `${ORIGIN}/api/requirements/alpha%3Am1e3`,
    ]
    for (const url of reads) await getExact(request, url)

    const { body } = await loadList(request)
    expect(repoDirty(body, 'alpha')).toBe(false)
    expect(repoDirty(body, 'beta')).toBe(true)

    const workspace = fixtureInfo().workspace
    const alphaStatus = porcelain(path.join(workspace, 'alpha'))
    const betaStatus = porcelain(path.join(workspace, 'beta'))
    expect(alphaStatus.trim()).toBe('')
    const betaPaths = betaStatus
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => line.slice(3).trim())
    expect(betaPaths).toEqual(['UNCOMMITTED.txt'])
  })

  test('A-S18 existing epic spec board still returns eight cards', async ({ request }) => {
    const { status, body } = await apiGet(
      request,
      '/api/epic-spec-board?wbs_p=alpha/docs/requirements/WBS.md&repo=alpha',
    )
    expect(status).toBe(200)
    expect(Array.isArray(body.cards)).toBe(true)
    expect(body.cards).toHaveLength(8)
  })

  test('A-S19 loopback client can mutate and generated_at is UTC', async ({ request }) => {
    const list = await loadList(request)
    expect(list.status).toBe(200)
    expect(list.body.can_mutate).toBe(true)
    expect(list.body.generated_at).toMatch(GENERATED_AT)
    const record = await loadRecord(request, 'alpha:M1E3')
    expect(record.status).toBe(200)
    expect(record.body.can_mutate).toBe(true)
  })

  test('A-S20 POST is not accepted and does not change states', async ({ request }) => {
    const before = await loadList(request)
    expect(before.status).toBe(200)
    const baseline = stateSnapshot(before.items)
    expect(baseline).toEqual(oracleSnapshot())

    const listed = await postExact(request, `${ORIGIN}/api/requirements`)
    const approved = await postExact(request, `${ORIGIN}/api/requirements/alpha%3AM1E3/plan/approve`)
    expect(listed).not.toBe(200)
    expect(approved).not.toBe(200)

    const after = await loadList(request)
    expect(after.status).toBe(200)
    expect(stateSnapshot(after.items)).toEqual(baseline)
  })

  test('A-X01 no response body contains a host path', async ({ request }) => {
    const workspace = fixtureInfo().workspace
    expect(workspace.length).toBeGreaterThan(0)

    const list = await getExact(request, `${ORIGIN}/api/requirements`)
    expect(list.status).toBe(200)
    expect(list.text).not.toContain(workspace)

    for (const row of ORACLE) {
      const record = await getExact(request, `${ORIGIN}/api/requirements/${keySegment(row.key)}`)
      expect(record.status, row.key).toBe(200)
      expect(record.text, row.key).not.toContain(workspace)
      if (record.body.run !== null) {
        expect(record.body.run, row.key).toEqual(expect.any(Object))
        const requestPath = (record.body.run as { request_path: unknown }).request_path
        expect(typeof requestPath, row.key).toBe('string')
        expect((requestPath as string).startsWith('/'), row.key).toBe(false)
      }
      if (row.key === 'alpha:M1E6') {
        expect((record.body.run as { request_path: string }).request_path).toBe(
          '.lenses-local/epic-runs/epic-m1e6/workcell-request.json',
        )
      }
    }
  })
})
