/**
 * P4 ledger and guards. API project only: the `request` fixture, so no browser starts.
 * The oracle table is copied from the stage A read-model spec. Expectations are the scenarios.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { APIRequestContext } from '@playwright/test'

import {
  FIXTURE_POLICY,
  ORIGIN,
  apiGet,
  apiPost,
  editFixtureFile,
  expect,
  fixtureInfo,
  idempotencyStoreText,
  keySegment,
  ledgerEvents,
  ledgerFile,
  requirementsStateExists,
  resetRequirementsState,
  setAccessPolicy,
  test,
  type ApiAnswer,
  type FixtureLogin,
} from './helpers'

/** Same rows as EXPECTED in the clear-UI fixture builder, in list order. Copied from stage A. */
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

type NextAction = {
  id: string
  enabled: boolean
  blocked_reason: string
}

type RequirementItem = {
  key: string
  column: string
  phase: string
  state: string
  next_action: NextAction
}

type Approval = {
  kind: string
  actor: string
  requirement_revision: string
  plan_revision: string
  run_id: string
  commit: string
  valid: boolean
  invalid_reason: string
}

type EvidenceBody = {
  requirement_revision: string
  plan_revision: string
  run_id: string
  commit: string
}

type RawAnswer = { status: number; text: string; body: Record<string, unknown>; headers: Record<string, string> }

const M1E7 = 'alpha:M1E7'
const M1E4 = 'alpha:M1E4'
const M1E3 = 'alpha:M1E3'
const M1E5 = 'alpha:M1E5'
const LOOPBACK_ACTOR = 'local-dev@lenses.loopback'
const OLD_REVISION = '0'.repeat(16)
const M1E7_PROPOSAL = 'alpha/openspec/changes/epic-m1e7/proposal.md'
const M1E7_TASKS = 'alpha/openspec/changes/epic-m1e7/tasks.md'
const M1E7_RUN = '.lenses-local/epic-runs/epic-m1e7/workcell-result.json'
const M1E4_TASKS = 'alpha/openspec/changes/epic-m1e4/tasks.md'
const REQUIREMENT_CHANGED = 'The requirement changed after this approval.'
const PLAN_CHANGED = 'The plan changed after this approval.'
const RUN_CHANGED = 'A different run or commit is current.'
const RUN_FAILED = 'The run no longer passes.'

let keySeq = 0

function idempotencyKey(label: string): string {
  keySeq += 1
  return `${label}-${keySeq}-${Date.now()}`
}

function approvePath(key: string): string {
  return `/api/requirements/${keySegment(key)}/evidence/approve`
}

function recordPath(key: string): string {
  return `/api/requirements/${keySegment(key)}`
}

function parseObject(text: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(text)
    if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    /* a non-JSON body is still asserted by status */
  }
  return { _raw: text.slice(0, 500) }
}

function enableFixturePolicy(): void {
  setAccessPolicy(JSON.parse(JSON.stringify(FIXTURE_POLICY)) as Record<string, unknown>)
}

function itemsOf(body: Record<string, unknown>): RequirementItem[] {
  expect(Array.isArray(body.requirements)).toBe(true)
  return body.requirements as RequirementItem[]
}

function requireItem(items: RequirementItem[], key: string): RequirementItem {
  const item = items.find((entry) => entry.key === key)
  expect(item, key).toBeDefined()
  return item as RequirementItem
}

function approvalsOf(body: Record<string, unknown>): Approval[] {
  expect(Array.isArray(body.approvals)).toBe(true)
  return body.approvals as Approval[]
}

function actionOf(body: Record<string, unknown>): NextAction {
  expect(body.next_action).toEqual(expect.any(Object))
  return body.next_action as NextAction
}

function expectOracleRow(item: RequirementItem, row: OracleRow): void {
  expect(item.column, row.key).toBe(row.column)
  expect(item.phase, row.key).toBe(row.phase)
  expect(item.state, row.key).toBe(row.state)
  expect(item.next_action?.id, row.key).toBe(row.nextActionId)
  expect(item.next_action?.enabled, row.key).toBe(row.enabled)
}

function expectNoLedger(key: string): void {
  expect(existsSync(ledgerFile(key)), key).toBe(false)
}

function alphaPorcelain(): string {
  return execFileSync('git', ['-C', join(fixtureInfo().workspace, 'alpha'), 'status', '--porcelain'], {
    encoding: 'utf8',
  }).trim()
}

function otherCommit(commit: string): string {
  return commit.startsWith('0') ? 'f'.repeat(40) : '0'.repeat(40)
}

function rewriteRunId(text: string): string {
  const parsed = JSON.parse(text) as { forge_run_id?: unknown }
  if (typeof parsed.forge_run_id !== 'string' || parsed.forge_run_id.length === 0) {
    throw new Error('run result has no forge_run_id')
  }
  const next = text.split(parsed.forge_run_id).join(`${parsed.forge_run_id}-other`)
  if (next === text) throw new Error('forge_run_id was not rewritten')
  return next
}

function rewriteRunNotOk(text: string): string {
  const next = text.replace(/("ok"\s*:\s*)true\b/, '$1false')
  if (next === text) throw new Error('ok true was not rewritten')
  return next
}

function appendLine(text: string, line: string): string {
  return `${text.endsWith('\n') ? text : `${text}\n`}${line}\n`
}

async function evidenceBody(request: APIRequestContext, key: string, as?: FixtureLogin): Promise<EvidenceBody> {
  const { status, body } = await apiGet(request, recordPath(key), { as })
  expect(status, key).toBe(200)
  const run = body.run as { run_id?: unknown; commit?: unknown }
  expect(run, key).toEqual(expect.any(Object))
  expect(typeof body.requirement_revision, key).toBe('string')
  expect(typeof body.plan_revision, key).toBe('string')
  expect(typeof run.run_id, key).toBe('string')
  expect(typeof run.commit, key).toBe('string')
  const sent: EvidenceBody = {
    requirement_revision: body.requirement_revision as string,
    plan_revision: body.plan_revision as string,
    run_id: run.run_id as string,
    commit: run.commit as string,
  }
  expect(sent.requirement_revision.length, key).toBeGreaterThan(0)
  expect(sent.plan_revision.length, key).toBeGreaterThan(0)
  expect(sent.run_id.length, key).toBeGreaterThan(0)
  expect(sent.commit.length, key).toBeGreaterThan(0)
  return sent
}

async function revisionsOf(
  request: APIRequestContext,
  key: string,
): Promise<{ requirement_revision: string; plan_revision: string }> {
  const { status, body } = await apiGet(request, recordPath(key))
  expect(status, key).toBe(200)
  expect(typeof body.requirement_revision, key).toBe('string')
  expect(typeof body.plan_revision, key).toBe('string')
  return {
    requirement_revision: body.requirement_revision as string,
    plan_revision: body.plan_revision as string,
  }
}

/**
 * Same request as apiPost, plus the raw response text. D-S16 and D-S17 assert on that text;
 * apiPost keeps only the parsed body.
 */
async function postText(
  request: APIRequestContext,
  apiPath: string,
  data: unknown,
  opts: { key?: string; raw?: string; headers?: Record<string, string> } = {},
): Promise<RawAnswer> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.key === undefined ? {} : { 'Idempotency-Key': opts.key }),
    ...(opts.headers ?? {}),
  }
  const res = await request.post(`${ORIGIN}${apiPath}`, {
    headers,
    data: opts.raw === undefined ? JSON.stringify(data) : opts.raw,
  })
  const text = await res.text()
  return { status: res.status(), text, body: parseObject(text), headers: res.headers() }
}

async function getText(
  request: APIRequestContext,
  apiPath: string,
  headers: Record<string, string> = {},
): Promise<RawAnswer> {
  const res = await request.get(`${ORIGIN}${apiPath}`, { headers })
  const text = await res.text()
  return { status: res.status(), text, body: parseObject(text), headers: res.headers() }
}

function swappedRepo(body: Record<string, unknown>, from: string, to: string): string {
  return JSON.stringify(body).split(from).join(to)
}

test.describe('ledger and guards', () => {
  test.beforeEach(() => {
    resetRequirementsState()
  })

  test.afterAll(() => {
    resetRequirementsState()
  })

  test('D-S01 approving evidence answers the fresh record', async ({ request }) => {
    const sent = await evidenceBody(request, M1E7)
    const answer = await apiPost(request, approvePath(M1E7), sent, { key: idempotencyKey('d-s01') })
    expect(answer.status).toBe(200)
    expect(answer.headers['idempotent-replay']).toBeUndefined()
    expect(answer.body.ok).toBe(true)
    expect(answer.body.phase).toBe('release')
    expect(answer.body.state).toBe('release_ready')
    expect(actionOf(answer.body).id).toBe('release')
    const approvals = approvalsOf(answer.body)
    expect(approvals).toHaveLength(1)
    const approval = approvals[0]
    expect(approval.kind).toBe('evidence')
    expect(approval.valid).toBe(true)
    expect(approval.invalid_reason).toBe('')
    expect(approval.actor).toBe(LOOPBACK_ACTOR)
    expect(approval.requirement_revision).toBe(sent.requirement_revision)
    expect(approval.plan_revision).toBe(sent.plan_revision)
    expect(approval.run_id).toBe(sent.run_id)
    expect(approval.commit).toBe(sent.commit)
  })

  test('D-S02 the list and the record agree after an approval', async ({ request }) => {
    const sent = await evidenceBody(request, M1E7)
    const approved = await apiPost(request, approvePath(M1E7), sent, { key: idempotencyKey('d-s02') })
    expect(approved.status).toBe(200)
    const list = await apiGet(request, '/api/requirements')
    expect(list.status).toBe(200)
    const items = itemsOf(list.body)
    expect(items.map((item) => item.key)).toEqual(ORACLE.map((row) => row.key))
    const record = await apiGet(request, recordPath(M1E7))
    expect(record.status).toBe(200)
    const item = requireItem(items, M1E7)
    expect(item.phase).toBe(record.body.phase)
    expect(item.state).toBe(record.body.state)
    expect(item.next_action).toEqual(record.body.next_action)
    for (const row of ORACLE) {
      if (row.key === M1E7) continue
      expectOracleRow(requireItem(items, row.key), row)
    }
  })

  test('D-S03 an old revision is refused', async ({ request }) => {
    const sent = await evidenceBody(request, M1E7)
    expect(sent.plan_revision).not.toBe(OLD_REVISION)
    expect(sent.requirement_revision).not.toBe(OLD_REVISION)
    const stalePlan = await apiPost(
      request,
      approvePath(M1E7),
      { ...sent, plan_revision: OLD_REVISION },
      { key: idempotencyKey('d-s03-plan') },
    )
    expect(stalePlan.status).toBe(409)
    expect(stalePlan.body.error).toBe('stale_revision')
    expect(stalePlan.body.current).toEqual({
      requirement_revision: sent.requirement_revision,
      plan_revision: sent.plan_revision,
    })
    expectNoLedger(M1E7)
    const afterPlan = await apiGet(request, recordPath(M1E7))
    expect(afterPlan.status).toBe(200)
    expect(afterPlan.body.state).toBe('in_review')
    expect(afterPlan.body.approvals).toEqual([])

    const staleRequirement = await apiPost(
      request,
      approvePath(M1E7),
      { ...sent, requirement_revision: OLD_REVISION },
      { key: idempotencyKey('d-s03-requirement') },
    )
    expect(staleRequirement.status).toBe(409)
    expect(staleRequirement.body.error).toBe('stale_revision')
    expect(staleRequirement.body.current).toEqual({
      requirement_revision: sent.requirement_revision,
      plan_revision: sent.plan_revision,
    })
    expectNoLedger(M1E7)
    const afterRequirement = await apiGet(request, recordPath(M1E7))
    expect(afterRequirement.status).toBe(200)
    expect(afterRequirement.body.state).toBe('in_review')
    expect(afterRequirement.body.approvals).toEqual([])
  })

  test('D-S04 a repeated request is answered once', async ({ request }) => {
    const key = idempotencyKey('d-s04')
    const sent = await evidenceBody(request, M1E7)
    const first = await apiPost(request, approvePath(M1E7), sent, { key })
    const second = await apiPost(request, approvePath(M1E7), sent, { key })
    expect(first.status).toBe(200)
    expect(second.status).toBe(first.status)
    expect(second.body).toEqual(first.body)
    expect(first.headers['idempotent-replay']).toBeUndefined()
    expect(second.headers['idempotent-replay']).toBe('true')
    expect(ledgerEvents(M1E7)).toHaveLength(1)
  })

  test('D-S05 a key cannot be reused for another request', async ({ request }) => {
    const key = idempotencyKey('d-s05')
    const sent = await evidenceBody(request, M1E7)
    const first = await apiPost(request, approvePath(M1E7), sent, { key })
    expect(first.status).toBe(200)
    const otherBody = await apiPost(
      request,
      approvePath(M1E7),
      { ...sent, commit: otherCommit(sent.commit) },
      { key },
    )
    expect(otherBody.status).toBe(422)
    expect(otherBody.body.error).toBe('idempotency_key_reused')
    const otherPath = await apiPost(request, approvePath(M1E3), sent, { key })
    expect(otherPath.status).toBe(422)
    expect(otherPath.body.error).toBe('idempotency_key_reused')
    expect(ledgerEvents(M1E7)).toHaveLength(1)
  })

  test('D-S06 the idempotency key is required and checked', async ({ request }) => {
    const sent = await evidenceBody(request, M1E7)
    const missing = await apiPost(request, approvePath(M1E7), sent)
    expect(missing.status).toBe(400)
    expect(missing.body.error).toBe('idempotency_key_required')
    const short = await apiPost(request, approvePath(M1E7), sent, { key: 'short' })
    expect(short.status).toBe(400)
    expect(short.body.error).toBe('invalid_idempotency_key')
    const spaced = await apiPost(request, approvePath(M1E7), sent, { key: 'has a space' })
    expect(spaced.status).toBe(400)
    expect(spaced.body.error).toBe('invalid_idempotency_key')
    expect(requirementsStateExists()).toBe(false)
  })

  test('D-S07 a viewer reads and cannot approve', async ({ request }) => {
    enableFixturePolicy()
    const list = await apiGet(request, '/api/requirements', { as: 'vera' })
    expect(list.status).toBe(200)
    expect(Array.isArray(list.body.repos)).toBe(true)
    const repos = list.body.repos as Array<{ name: string; can_mutate: boolean }>
    expect(repos.map((repo) => repo.name).sort()).toEqual(['alpha', 'beta'])
    for (const repo of repos) expect(repo.can_mutate, repo.name).toBe(false)
    expect(list.body.can_mutate).toBe(false)
    const record = await apiGet(request, recordPath(M1E7), { as: 'vera' })
    expect(record.status).toBe(200)
    expect(record.body.can_mutate).toBe(false)
    const action = actionOf(record.body)
    expect(action.enabled).toBe(false)
    expect(typeof action.blocked_reason).toBe('string')
    expect(action.blocked_reason.length).toBeGreaterThan(0)
    const sent = await evidenceBody(request, M1E7, 'vera')
    const answer = await apiPost(request, approvePath(M1E7), sent, { key: idempotencyKey('d-s07'), as: 'vera' })
    expect(answer.status).toBe(403)
    expect(answer.body.error).toBe('read_only')
    expect(requirementsStateExists()).toBe(false)
  })

  test('D-S08 an unreadable repository looks missing', async ({ request }) => {
    enableFixturePolicy()
    const list = await apiGet(request, '/api/requirements', { as: 'mel' })
    expect(list.status).toBe(200)
    const repos = list.body.repos as Array<{ name: string }>
    expect(Array.isArray(repos)).toBe(true)
    expect(repos.map((repo) => repo.name)).toEqual(['alpha'])
    const keys = itemsOf(list.body).map((item) => item.key)
    expect(keys.every((key) => key.startsWith('alpha:'))).toBe(true)
    expect(keys.some((key) => key.startsWith('beta:'))).toBe(false)

    const beta = await apiGet(request, recordPath('beta:M1E1'), { as: 'mel' })
    const gamma = await apiGet(request, recordPath('gamma:M1E1'), { as: 'mel' })
    expect(beta.status).toBe(404)
    expect(gamma.status).toBe(404)
    expect(swappedRepo(beta.body, 'beta', 'gamma')).toBe(JSON.stringify(gamma.body))

    const payload = {
      requirement_revision: '1'.repeat(16),
      plan_revision: '2'.repeat(16),
      run_id: 'run-probe',
      commit: 'c'.repeat(40),
    }
    const betaPost = await apiPost(request, approvePath('beta:M1E1'), payload, {
      key: idempotencyKey('d-s08-beta'),
      as: 'mel',
    })
    const gammaPost = await apiPost(request, approvePath('gamma:M1E1'), payload, {
      key: idempotencyKey('d-s08-gamma'),
      as: 'mel',
    })
    expect(betaPost.status).toBe(404)
    expect(gammaPost.status).toBe(404)
    expect(swappedRepo(betaPost.body, 'beta', 'gamma')).toBe(JSON.stringify(gammaPost.body))

    const filtered = await apiGet(request, '/api/requirements?repo=beta', { as: 'mel' })
    expect(filtered.status).toBe(200)
    expect(filtered.body.repos).toEqual([])
    expect(filtered.body.requirements).toEqual([])
  })

  test('D-S09 no session on a workspace that enforces access', async ({ request }) => {
    enableFixturePolicy()
    const payload = {
      requirement_revision: '1'.repeat(16),
      plan_revision: '2'.repeat(16),
      run_id: 'run-probe',
      commit: 'c'.repeat(40),
    }
    const anonymousList = await apiGet(request, '/api/requirements')
    expect(anonymousList.status).toBe(200)
    expect(anonymousList.body.repos).toEqual([])
    expect(anonymousList.body.requirements).toEqual([])
    const anonymousPost = await apiPost(request, approvePath(M1E7), payload, { key: idempotencyKey('d-s09-anon') })
    expect(anonymousPost.status).toBe(404)
    expect(anonymousPost.body.error).toBe('requirement_not_found')

    const cookie = { Cookie: 'lenses_session=not-a-session' }
    const forgedList = await getText(request, '/api/requirements', cookie)
    expect(forgedList.status).toBe(200)
    expect(forgedList.body.repos).toEqual([])
    expect(forgedList.body.requirements).toEqual([])
    const forgedPost = await apiPost(request, approvePath(M1E7), payload, {
      key: idempotencyKey('d-s09-cookie'),
      headers: cookie,
    })
    expect(forgedPost.status).toBe(404)
    expect(forgedPost.body.error).toBe('requirement_not_found')
  })

  test('D-S10 a member approves under their own name', async ({ request }) => {
    enableFixturePolicy()
    const sent = await evidenceBody(request, M1E7, 'mel')
    const answer = await apiPost(request, approvePath(M1E7), sent, { key: idempotencyKey('d-s10'), as: 'mel' })
    expect(answer.status).toBe(200)
    const approvals = approvalsOf(answer.body)
    expect(approvals).toHaveLength(1)
    expect(approvals[0].actor).toBe('mel')
    const events = ledgerEvents(M1E7)
    expect(events).toHaveLength(1)
    expect(events[0]?.actor).toBe('mel')
  })

  test('D-S11 history is kept and never rewritten', async ({ request }) => {
    const firstSent = await evidenceBody(request, M1E7)
    const first = await apiPost(request, approvePath(M1E7), firstSent, { key: idempotencyKey('d-s11-one') })
    expect(first.status).toBe(200)
    const earlier = readFileSync(ledgerFile(M1E7))
    editFixtureFile(M1E7_PROPOSAL, (text) => appendLine(text, 'A later requirement line.'))
    const invalidated = await apiGet(request, recordPath(M1E7))
    expect(invalidated.status).toBe(200)
    expect(invalidated.body.state).toBe('in_review')
    const invalidatedRows = approvalsOf(invalidated.body)
    expect(invalidatedRows).toHaveLength(1)
    expect(invalidatedRows[0].valid).toBe(false)
    expect(invalidatedRows[0].invalid_reason).toBe(REQUIREMENT_CHANGED)

    const secondSent = await evidenceBody(request, M1E7)
    const second = await apiPost(request, approvePath(M1E7), secondSent, { key: idempotencyKey('d-s11-two') })
    expect(second.status).toBe(200)
    const after = readFileSync(ledgerFile(M1E7))
    expect(after.subarray(0, earlier.length).equals(earlier)).toBe(true)
    expect(ledgerEvents(M1E7).map((event) => event.seq)).toEqual([1, 2])
    const record = await apiGet(request, recordPath(M1E7))
    expect(record.status).toBe(200)
    const rows = approvalsOf(record.body)
    expect(rows.map((row) => row.valid)).toEqual([false, true])
    expect(rows[0].invalid_reason).toBe(REQUIREMENT_CHANGED)
  })

  test('D-S12 a changed plan invalidates the approval and a ticked task does not', async ({ request }) => {
    const sent = await evidenceBody(request, M1E7)
    const approved = await apiPost(request, approvePath(M1E7), sent, { key: idempotencyKey('d-s12') })
    expect(approved.status).toBe(200)
    editFixtureFile(M1E7_TASKS, (text) => {
      const needle = '- [ ] 1.1'
      if (!text.includes(needle)) throw new Error('tasks.md has no unchecked 1.1')
      return text.replace(needle, '- [x] 1.1')
    })
    const ticked = await apiGet(request, recordPath(M1E7))
    expect(ticked.status).toBe(200)
    expect(ticked.body.state).toBe('release_ready')
    const tickedRows = approvalsOf(ticked.body)
    expect(tickedRows).toHaveLength(1)
    expect(tickedRows[0].valid).toBe(true)

    editFixtureFile(M1E7_TASKS, (text) => appendLine(text, 'A later plan line.'))
    const changed = await apiGet(request, recordPath(M1E7))
    expect(changed.status).toBe(200)
    expect(changed.body.state).toBe('in_review')
    const changedRows = approvalsOf(changed.body)
    expect(changedRows).toHaveLength(1)
    expect(changedRows[0].valid).toBe(false)
    expect(changedRows[0].invalid_reason).toBe(PLAN_CHANGED)
  })

  test('D-S13 a new run invalidates the approval', async ({ request }) => {
    const firstSent = await evidenceBody(request, M1E7)
    const first = await apiPost(request, approvePath(M1E7), firstSent, { key: idempotencyKey('d-s13-run') })
    expect(first.status).toBe(200)
    editFixtureFile(M1E7_RUN, rewriteRunId)
    const otherRun = await apiGet(request, recordPath(M1E7))
    expect(otherRun.status).toBe(200)
    expect(otherRun.body.state).toBe('in_review')
    const otherRows = approvalsOf(otherRun.body)
    expect(otherRows).toHaveLength(1)
    expect(otherRows[0].valid).toBe(false)
    expect(otherRows[0].invalid_reason).toBe(RUN_CHANGED)

    resetRequirementsState()
    const secondSent = await evidenceBody(request, M1E7)
    const second = await apiPost(request, approvePath(M1E7), secondSent, { key: idempotencyKey('d-s13-ok') })
    expect(second.status).toBe(200)
    editFixtureFile(M1E7_RUN, rewriteRunNotOk)
    const failed = await apiGet(request, recordPath(M1E7))
    expect(failed.status).toBe(200)
    const failedRows = approvalsOf(failed.body)
    expect(failedRows).toHaveLength(1)
    expect(failedRows[0].valid).toBe(false)
    expect(failedRows[0].invalid_reason).toBe(RUN_FAILED)
  })

  test("D-S14 the action must be the requirement's next action", async ({ request }) => {
    const m1e3 = await revisionsOf(request, M1E3)
    const refusedPlan = await apiPost(
      request,
      approvePath(M1E3),
      { ...m1e3, run_id: 'run-not-current', commit: 'd'.repeat(40) },
      { key: idempotencyKey('d-s14-m1e3') },
    )
    expect(refusedPlan.status).toBe(409)
    expect(refusedPlan.body.error).toBe('action_not_available')
    expect(actionOf(refusedPlan.body).id).toBe('plan.approve')

    const m1e5 = await revisionsOf(request, M1E5)
    const refusedRun = await apiPost(
      request,
      approvePath(M1E5),
      { ...m1e5, run_id: 'run-not-current', commit: 'e'.repeat(40) },
      { key: idempotencyKey('d-s14-m1e5') },
    )
    expect(refusedRun.status).toBe(409)
    expect(refusedRun.body.error).toBe('action_not_available')
    expect(actionOf(refusedRun.body).id).toBe('run.follow')

    const sent = await evidenceBody(request, M1E7)
    const approved = await apiPost(request, approvePath(M1E7), sent, { key: idempotencyKey('d-s14-once') })
    expect(approved.status).toBe(200)
    const current = await evidenceBody(request, M1E7)
    const again = await apiPost(request, approvePath(M1E7), current, { key: idempotencyKey('d-s14-twice') })
    expect(again.status).toBe(409)
    expect(again.body.error).toBe('action_not_available')
    expect(actionOf(again.body).id).toBe('release')
    expect(ledgerEvents(M1E7)).toHaveLength(1)
  })

  test('D-S15 evidence is bound to the run and its commit', async ({ request }) => {
    const sent = await evidenceBody(request, M1E7)
    const staleCommit = await apiPost(
      request,
      approvePath(M1E7),
      { ...sent, commit: otherCommit(sent.commit) },
      { key: idempotencyKey('d-s15-commit') },
    )
    expect(staleCommit.status).toBe(409)
    expect(staleCommit.body.error).toBe('stale_evidence')
    expect((staleCommit.body.current as { commit?: unknown }).commit).toBe(sent.commit)

    const staleRun = await apiPost(
      request,
      approvePath(M1E7),
      { ...sent, run_id: `${sent.run_id}-other` },
      { key: idempotencyKey('d-s15-run') },
    )
    expect(staleRun.status).toBe(409)
    expect(staleRun.body.error).toBe('stale_evidence')
    expect((staleRun.body.current as { run_id?: unknown }).run_id).toBe(sent.run_id)

    const withoutRun = await apiPost(
      request,
      approvePath(M1E7),
      { requirement_revision: sent.requirement_revision, plan_revision: sent.plan_revision, commit: sent.commit },
      { key: idempotencyKey('d-s15-norun') },
    )
    expect(withoutRun.status).toBe(400)
    expect(withoutRun.body.error).toBe('missing_evidence')

    const empty = await apiPost(request, approvePath(M1E7), {}, { key: idempotencyKey('d-s15-empty') })
    expect(empty.status).toBe(400)
    expect(empty.body.error).toBe('missing_revision')

    const notJson = await apiPost(request, approvePath(M1E7), sent, {
      key: idempotencyKey('d-s15-raw'),
      raw: 'not json',
    })
    expect(notJson.status).toBe(400)
    expect(notJson.body.error).toBe('missing_revision')
    expectNoLedger(M1E7)
  })

  test('D-S16 routes and keys are refused', async ({ request }) => {
    const texts: string[] = []
    const create = await postText(request, '/api/requirements', {}, { key: idempotencyKey('d-s16') })
    expect(create.status).toBe(400)
    expect(create.body.error).toBe('missing_repository')
    expect(create.body._raw).toBeUndefined()
    texts.push(create.text)
    const approve = await postText(request, '/api/requirements/alpha%3AM1E7/plan/approve', {}, {
      key: idempotencyKey('d-s16'),
    })
    expect(approve.status).toBe(400)
    expect(approve.body.error).toBe('missing_revision')
    expect(approve.body._raw).toBeUndefined()
    texts.push(approve.text)
    for (const apiPath of [
      '/api/requirements/alpha%3AM1E7',
      '/api/requirements/alpha%3AM1E7/evidence/approve/x',
    ]) {
      const answer = await postText(request, apiPath, {}, { key: idempotencyKey('d-s16') })
      expect(answer.status, apiPath).toBe(404)
      expect(answer.body.error, apiPath).toBe('not_found')
      expect(answer.body._raw, apiPath).toBeUndefined()
      texts.push(answer.text)
    }
    const invalidKey = await postText(request, '/api/requirements/M1E7/evidence/approve', {}, {
      key: idempotencyKey('d-s16'),
    })
    expect(invalidKey.status).toBe(400)
    expect(invalidKey.body.error).toBe('invalid_key')
    texts.push(invalidKey.text)
    const escape = await postText(request, '/api/requirements/..%2Falpha%3AM1E7/evidence/approve', {}, {
      key: idempotencyKey('d-s16'),
    })
    expect(escape.status).toBe(400)
    texts.push(escape.text)
    const workspace = fixtureInfo().workspace
    expect(workspace.length).toBeGreaterThan(0)
    for (const text of texts) {
      expect(text).not.toContain(workspace)
      expect(text).not.toContain('/home')
    }
  })

  test('D-S17 the idempotency key stays between the client and the server', async ({ request }) => {
    const key = 'd-s17-9f3c2a7b-idem'
    const sent = await evidenceBody(request, M1E7)
    const posted = await postText(request, approvePath(M1E7), sent, { key })
    expect(posted.status).toBe(200)
    expect(posted.text).not.toContain(key)
    const record = await getText(request, recordPath(M1E7))
    expect(record.status).toBe(200)
    expect(record.text).not.toContain(key)
    const list = await getText(request, '/api/requirements')
    expect(list.status).toBe(200)
    expect(list.text).not.toContain(key)
    expect(idempotencyStoreText()).not.toContain(key)
    expect(Array.isArray(record.body.events)).toBe(true)
    const events = record.body.events as Array<Record<string, unknown>>
    expect(events).toHaveLength(1)
    expect(events[0]?.type).toBe('evidence.approved')
    expect(Object.prototype.hasOwnProperty.call(events[0], 'idempotency_key')).toBe(false)
  })

  test('D-S18 a plan that changes after its approval goes back to approval', async ({ request }) => {
    const current = await apiGet(request, recordPath(M1E4))
    expect(current.status).toBe(200)
    expect(typeof current.body.requirement_revision).toBe('string')
    expect(typeof current.body.plan_revision).toBe('string')
    const line = JSON.stringify({
      seq: 1,
      ts: '2026-11-27T00:00:00Z',
      type: 'plan.approved',
      actor: 'ada',
      key: M1E4,
      requirement_revision: current.body.requirement_revision,
      plan_revision: current.body.plan_revision,
      run_id: '',
      commit: '',
      correlation_id: '',
      idempotency_key: '',
      payload: {},
    })
    const file = ledgerFile(M1E4)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, `${line}\n`)

    const listed = await apiGet(request, '/api/requirements')
    expect(listed.status).toBe(200)
    const item = requireItem(itemsOf(listed.body), M1E4)
    expect(item.phase).toBe('build')
    expect(item.state).toBe('ready')
    const record = await apiGet(request, recordPath(M1E4))
    expect(record.status).toBe(200)
    const approvals = approvalsOf(record.body)
    expect(approvals).toHaveLength(1)
    expect(approvals[0].kind).toBe('plan')
    expect(approvals[0].valid).toBe(true)

    editFixtureFile(M1E4_TASKS, (text) => appendLine(text, 'A later plan line.'))
    const after = await apiGet(request, '/api/requirements')
    expect(after.status).toBe(200)
    const changed = requireItem(itemsOf(after.body), M1E4)
    expect(changed.phase).toBe('plan')
    expect(changed.state).toBe('awaiting_approval')
    expect(changed.next_action.id).toBe('plan.approve')
    const reread = await apiGet(request, recordPath(M1E4))
    expect(reread.status).toBe(200)
    const outdated = approvalsOf(reread.body)
    expect(outdated).toHaveLength(1)
    expect(outdated[0].valid).toBe(false)
  })

  test('D-S19 reading writes nothing', async ({ request }) => {
    resetRequirementsState()
    expect(ORACLE).toHaveLength(11)
    const list = await apiGet(request, '/api/requirements')
    expect(list.status).toBe(200)
    for (const row of ORACLE) {
      const record = await apiGet(request, recordPath(row.key))
      expect(record.status, row.key).toBe(200)
    }
    expect(requirementsStateExists()).toBe(false)
    expect(alphaPorcelain()).toBe('')
  })

  test('D-S20 a cross-site request cannot approve', async ({ request }) => {
    const sent = await evidenceBody(request, M1E7)
    const answer = await apiPost(request, approvePath(M1E7), sent, {
      raw: JSON.stringify(sent),
      headers: {
        'Content-Type': 'text/plain',
        Origin: 'http://other.invalid',
      },
    })
    expect(answer.status).toBe(400)
    expect(requirementsStateExists()).toBe(false)
  })

  test('D-S21 two requests at once with one key run once', async ({ request }) => {
    const key = idempotencyKey('d-s21')
    const sent = await evidenceBody(request, M1E7)
    const [first, second] = await Promise.all([
      apiPost(request, approvePath(M1E7), sent, { key }),
      apiPost(request, approvePath(M1E7), sent, { key }),
    ])
    expect(first.status).toBe(200)
    expect(second.status).toBe(200)
    expect(second.body).toEqual(first.body)
    const replayed = [first, second].filter((answer: ApiAnswer) => answer.headers['idempotent-replay'] !== undefined)
    expect(replayed).toHaveLength(1)
    expect(replayed[0]?.headers['idempotent-replay']).toBe('true')
    expect(ledgerEvents(M1E7)).toHaveLength(1)
  })

  test('D-S22 requests at once with different keys approve once', async ({ request }) => {
    const sent = await evidenceBody(request, M1E7)
    const keys = [1, 2, 3, 4, 5].map((n) => idempotencyKey(`d-s22-${n}`))
    const answers = await Promise.all(keys.map((key) => apiPost(request, approvePath(M1E7), sent, { key })))
    expect(answers.filter((answer) => answer.status === 200)).toHaveLength(1)
    const refused = answers.filter((answer) => answer.status !== 200)
    expect(refused).toHaveLength(4)
    for (const answer of refused) {
      expect(answer.status).toBe(409)
      expect(answer.body.error).toBe('action_not_available')
    }
    expect(ledgerEvents(M1E7)).toHaveLength(1)
  })

  test('D-S23 the reset restores the oracle', async ({ request }) => {
    resetRequirementsState()
    const list = await apiGet(request, '/api/requirements')
    expect(list.status).toBe(200)
    const items = itemsOf(list.body)
    expect(items.map((item) => item.key)).toEqual(ORACLE.map((row) => row.key))
    for (const row of ORACLE) expectOracleRow(requireItem(items, row.key), row)
    expect(requirementsStateExists()).toBe(false)
    expect(alphaPorcelain()).toBe('')
  })
})
