/**
 * P5 actions. API project only: the `request` fixture, so no browser starts.
 * Expectations are the scenarios. This spec mutates the fixture workspace.
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { APIRequestContext } from '@playwright/test'

import {
  apiGet,
  apiPost,
  expect,
  fixtureInfo,
  keySegment,
  ledgerEvents,
  ledgerFile,
  resetRequirementsState,
  test,
} from './helpers'

const LOOPBACK_ACTOR = 'local-dev@lenses.loopback'
const M1E1 = 'alpha:M1E1'
const M1E3 = 'alpha:M1E3'
const M1E4 = 'alpha:M1E4'
const M1E5 = 'alpha:M1E5'
const M1E6 = 'alpha:M1E6'
const M1E7 = 'alpha:M1E7'
const BETA_M1E1 = 'beta:M1E1'
const BETA_M1E3 = 'beta:M1E3'
const CREATED = 'alpha:M1E9'
const CREATED_NEXT = 'alpha:M1E10'
const M1E6_RESULT = '.lenses-local/epic-runs/epic-m1e6/workcell-result.json'
const M1E6_PREV = '.lenses-local/epic-runs/epic-m1e6/workcell-result.prev.json'
const ORPHAN_RESULT = '.lenses-local/epic-runs/orphan-run-1/workcell-result.json'

const CREATE_BODY = {
  repo: 'alpha',
  title: 'Publish the audit',
  outcome: 'An auditor can export the trail.',
  criteria: ['The export names the actor.'],
}

type NextAction = {
  id: string
}

type RequirementItem = {
  key: string
  column: string
  state: string
  next_action: NextAction
}

type Revisions = {
  requirement_revision: string
  plan_revision: string
}

type RunSummary = {
  run_id: string
  verdict: string
}

let keySeq = 0

function idempotencyKey(label: string): string {
  keySeq += 1
  return `${label}-${keySeq}-${Date.now()}`
}

function actionPath(key: string, route: string): string {
  return `/api/requirements/${keySegment(key)}/${route}`
}

function recordPath(key: string): string {
  return `/api/requirements/${keySegment(key)}`
}

function eventsOfType(key: string, type: string): Record<string, unknown>[] {
  return ledgerEvents(key).filter((event) => event.type === type)
}

function expectNoLedger(key: string): void {
  expect(existsSync(ledgerFile(key)), key).toBe(false)
}

function workspacePath(relative: string): string {
  return path.join(fixtureInfo().workspace, relative)
}

function workspaceBytes(relative: string): Buffer {
  return readFileSync(workspacePath(relative))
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

function actionOf(body: Record<string, unknown>): NextAction {
  expect(body.next_action).toEqual(expect.any(Object))
  return body.next_action as NextAction
}

function runOf(body: Record<string, unknown>): RunSummary {
  expect(body.run).toEqual(expect.any(Object))
  return body.run as RunSummary
}

function payloadOf(event: Record<string, unknown>): Record<string, unknown> {
  expect(event.payload).toEqual(expect.any(Object))
  return event.payload as Record<string, unknown>
}

async function revisions(request: APIRequestContext, key: string): Promise<Revisions> {
  const { status, body } = await apiGet(request, recordPath(key))
  expect(status, key).toBe(200)
  expect(typeof body.requirement_revision, key).toBe('string')
  expect(typeof body.plan_revision, key).toBe('string')
  return {
    requirement_revision: body.requirement_revision as string,
    plan_revision: body.plan_revision as string,
  }
}

test.describe('actions', () => {
  test.beforeEach(() => resetRequirementsState())

  test.afterAll(() => resetRequirementsState())

  test('E-S01 creating a requirement answers the new record', async ({ request }) => {
    const created = await apiPost(request, '/api/requirements', CREATE_BODY, {
      key: idempotencyKey('e-s01'),
    })
    expect(created.status).toBe(200)
    expect(created.body.key).toBe(CREATED)
    expect(created.body.epic_id).toBe('M1E9')
    expect(created.body.state).toBe('draft')
    expect(actionOf(created.body).id).toBe('plan.request')

    const list = await apiGet(request, '/api/requirements')
    expect(list.status).toBe(200)
    const item = requireItem(itemsOf(list.body), CREATED)
    expect(item.state).toBe(created.body.state)
    expect(item.next_action).toEqual(created.body.next_action)

    const createdEvents = eventsOfType(CREATED, 'requirement.created')
    expect(createdEvents).toHaveLength(1)
    expect(createdEvents[0]?.actor).toBe(LOOPBACK_ACTOR)

    const second = await apiPost(request, '/api/requirements', CREATE_BODY, {
      key: idempotencyKey('e-s01-next'),
    })
    expect(second.status).toBe(200)
    expect(second.body.key).toBe(CREATED_NEXT)
  })

  test('E-S02 a create is checked before it is stored', async ({ request }) => {
    const missingKey = await apiPost(request, '/api/requirements', CREATE_BODY)
    expect(missingKey.status).toBe(400)
    expect(missingKey.body.error).toBe('idempotency_key_required')

    const incomplete = await apiPost(request, '/api/requirements', { repo: 'alpha' }, {
      key: idempotencyKey('e-s02-incomplete'),
    })
    expect(incomplete.status).toBe(400)

    const unknown = await apiPost(
      request,
      '/api/requirements',
      { repo: 'no-such-repo', title: 'T', outcome: 'O', criteria: ['C'] },
      { key: idempotencyKey('e-s02-unknown') },
    )
    expect(unknown.status).toBe(404)
    expect(unknown.body.error).toBe('requirement_not_found')
    expectNoLedger(CREATED)
  })

  test('E-S03 the same create is answered once', async ({ request }) => {
    const key = idempotencyKey('e-s03')
    const first = await apiPost(request, '/api/requirements', CREATE_BODY, { key })
    const second = await apiPost(request, '/api/requirements', CREATE_BODY, { key })
    expect(first.status).toBe(200)
    expect(second.status).toBe(200)
    expect(first.body.key).toBe(CREATED)
    expect(second.body.key).toBe(CREATED)
    expect(second.headers['idempotent-replay']).toBe('true')
    expect(eventsOfType(CREATED, 'requirement.created')).toHaveLength(1)
  })

  test('E-S04 requesting a plan then approving it', async ({ request }) => {
    const requested = await apiPost(request, actionPath(M1E1, 'plan/request'), await revisions(request, M1E1), {
      key: idempotencyKey('e-s04-request'),
    })
    expect(requested.status).toBe(200)
    expect(requested.body.state).toBe('awaiting_approval')
    expect(actionOf(requested.body).id).toBe('plan.approve')
    expect(requested.body.change_slug).toBe('epic-m1e1')
    expect(eventsOfType(M1E1, 'plan.requested')).toHaveLength(1)

    const approved = await apiPost(request, actionPath(M1E1, 'plan/approve'), await revisions(request, M1E1), {
      key: idempotencyKey('e-s04-approve'),
    })
    expect(approved.status).toBe(200)
    expect(approved.body.column).toBe('charged')
    expect(approved.body.state).toBe('ready')
    expect(actionOf(approved.body).id).toBe('assign')
    expect(eventsOfType(M1E1, 'plan.approved')).toHaveLength(1)

    const list = await apiGet(request, '/api/requirements')
    expect(list.status).toBe(200)
    const item = requireItem(itemsOf(list.body), M1E1)
    expect(item.column).toBe(approved.body.column)
    expect(item.state).toBe(approved.body.state)
    expect(item.next_action).toEqual(approved.body.next_action)
  })

  test('E-S05 a plan request is only for a draft', async ({ request }) => {
    const refused = await apiPost(request, actionPath(M1E4, 'plan/request'), await revisions(request, M1E4), {
      key: idempotencyKey('e-s05'),
    })
    expect(refused.status).toBe(409)
    expect(refused.body.error).toBe('action_not_available')
    const record = await apiGet(request, recordPath(M1E4))
    expect(record.status).toBe(200)
    expect(record.body.state).toBe('ready')
    expect(eventsOfType(M1E4, 'plan.requested')).toEqual([])
  })

  test('E-S06 assigning an agent', async ({ request }) => {
    const sent = await revisions(request, M1E4)
    const assigned = await apiPost(request, actionPath(M1E4, 'assign'), sent, {
      key: idempotencyKey('e-s06'),
    })
    expect(assigned.status).toBe(200)
    expect(assigned.body.column).toBe('apply')
    expect(assigned.body.state).toBe('running')
    expect(actionOf(assigned.body).id).toBe('run.follow')
    const run = runOf(assigned.body)
    expect(run.run_id).toBe('run-epic-m1e4-1')
    expect(['pending', 'pass']).toContain(run.verdict)
    const assignedEvents = eventsOfType(M1E4, 'run.assigned')
    expect(assignedEvents).toHaveLength(1)
    expect(assignedEvents[0]?.run_id).toBe(run.run_id)

    const again = await apiPost(request, actionPath(M1E4, 'assign'), await revisions(request, M1E4), {
      key: idempotencyKey('e-s06-again'),
    })
    expect(again.status).toBe(409)
    expect(again.body.error).toBe('action_not_available')
    expect(eventsOfType(M1E4, 'run.assigned')).toHaveLength(1)
  })

  test('E-S07 a dirty repository is not assigned', async ({ request }) => {
    const refused = await apiPost(request, actionPath(BETA_M1E1, 'assign'), await revisions(request, BETA_M1E1), {
      key: idempotencyKey('e-s07'),
    })
    expect(refused.status).toBe(409)
    expect(refused.body.error).toBe('action_not_available')
    expect(eventsOfType(BETA_M1E1, 'run.assigned')).toEqual([])
  })

  test('E-S08 requesting a fix keeps the failed result', async ({ request }) => {
    const original = workspaceBytes(M1E6_RESULT)
    const fixed = await apiPost(request, actionPath(M1E6, 'fix'), await revisions(request, M1E6), {
      key: idempotencyKey('e-s08'),
    })
    expect(fixed.status).toBe(200)
    expect(fixed.body.state).toBe('running')
    expect(runOf(fixed.body).run_id).toBe('run-epic-m1e6-2')
    const previous = workspacePath(M1E6_PREV)
    expect(existsSync(previous)).toBe(true)
    expect(readFileSync(previous).equals(original)).toBe(true)
    const fixEvents = eventsOfType(M1E6, 'fix.requested')
    expect(fixEvents).toHaveLength(1)
    expect(fixEvents[0]?.run_id).toBe('run-epic-m1e6-2')
    expect(payloadOf(fixEvents[0] as Record<string, unknown>).repair_of).toBe('run-epic-m1e6-1')
  })

  test('E-S09 refreshing documentation returns while pages are still stale', async ({ request }) => {
    const refreshed = await apiPost(
      request,
      actionPath(BETA_M1E3, 'docs/refresh'),
      await revisions(request, BETA_M1E3),
      { key: idempotencyKey('e-s09') },
    )
    expect(refreshed.status).toBe(200)
    expect(refreshed.body.state).toBe('docs_stale')
    const refreshEvents = eventsOfType(BETA_M1E3, 'docs.refresh_requested')
    expect(refreshEvents).toHaveLength(1)
    const payload = payloadOf(refreshEvents[0] as Record<string, unknown>)
    expect(payload.change_slug).toBe('beta-m1e3')
    expect(payload.shells).toEqual(['flsw'])
  })

  test('E-S10 linking an orphan run shows its verdict and keeps the column', async ({ request }) => {
    const original = workspaceBytes(ORPHAN_RESULT)
    const body = { run_slug: 'orphan-run-1' }
    const linked = await apiPost(request, actionPath(M1E3, 'runs/link'), body, {
      key: idempotencyKey('e-s10'),
    })
    expect(linked.status).toBe(200)
    expect(linked.body.state).toBe('awaiting_approval')
    expect(linked.body.column).toBe('ready')
    expect(actionOf(linked.body).id).toBe('plan.approve')
    const run = runOf(linked.body)
    expect(run.verdict).toBe('pass')
    expect(run.run_id).toBe('run-orphan-run-1-1')
    expect(workspaceBytes(ORPHAN_RESULT).equals(original)).toBe(true)
    const linkedEvents = eventsOfType(M1E3, 'run.linked')
    expect(linkedEvents).toHaveLength(1)
    expect(payloadOf(linkedEvents[0] as Record<string, unknown>).run_slug).toBe('orphan-run-1')

    const again = await apiPost(request, actionPath(M1E3, 'runs/link'), body, {
      key: idempotencyKey('e-s10-again'),
    })
    expect(again.status).toBe(409)
    expect(again.body.error).toBe('requirement_has_run')
    expect(eventsOfType(M1E3, 'run.linked')).toHaveLength(1)
  })

  test('E-S11 a link is refused when the run does not belong here', async ({ request }) => {
    const mismatch = await apiPost(
      request,
      actionPath(BETA_M1E1, 'runs/link'),
      { run_slug: 'orphan-run-1' },
      { key: idempotencyKey('e-s11-mismatch') },
    )
    expect(mismatch.status).toBe(409)
    expect(mismatch.body.error).toBe('run_repo_mismatch')

    const missing = await apiPost(
      request,
      actionPath(M1E3, 'runs/link'),
      { run_slug: 'no-such-run' },
      { key: idempotencyKey('e-s11-missing') },
    )
    expect(missing.status).toBe(404)
    expect(missing.body.error).toBe('run_not_found')

    const invalid = await apiPost(
      request,
      actionPath(M1E3, 'runs/link'),
      { run_slug: 'orphan/run-1' },
      { key: idempotencyKey('e-s11-invalid') },
    )
    expect(invalid.status).toBe(400)
    expect(invalid.body.error).toBe('invalid_run')

    const hasRun = await apiPost(
      request,
      actionPath(M1E5, 'runs/link'),
      { run_slug: 'orphan-run-1' },
      { key: idempotencyKey('e-s11-has-run') },
    )
    expect(hasRun.status).toBe(409)
    expect(hasRun.body.error).toBe('requirement_has_run')

    const noChange = await apiPost(
      request,
      actionPath(M1E1, 'runs/link'),
      { run_slug: 'orphan-run-1' },
      { key: idempotencyKey('e-s11-no-change') },
    )
    expect(noChange.status).toBe(409)
    expect(noChange.body.error).toBe('requirement_has_no_change')

    for (const key of [BETA_M1E1, M1E3, M1E5, M1E1]) {
      expect(eventsOfType(key, 'run.linked'), key).toEqual([])
    }
  })

  test('E-S12 preparing a reply does not move the phase', async ({ request }) => {
    const prepared = await apiPost(
      request,
      actionPath(M1E7, 'element/event'),
      { kind: 'prepared', correlation_id: 'corr-1' },
      { key: idempotencyKey('e-s12-prepared') },
    )
    expect(prepared.status).toBe(200)
    expect(prepared.body.state).toBe('in_review')
    expect(actionOf(prepared.body).id).toBe('evidence.approve')
    const preparedEvents = eventsOfType(M1E7, 'element.prepared')
    expect(preparedEvents).toHaveLength(1)
    expect(preparedEvents[0]?.run_id).toBe('run-epic-m1e7-1')
    expect(preparedEvents[0]?.correlation_id).toBe('corr-1')

    const copied = await apiPost(
      request,
      actionPath(M1E7, 'element/event'),
      { kind: 'copied', correlation_id: 'corr-2' },
      { key: idempotencyKey('e-s12-copied') },
    )
    expect(copied.status).toBe(200)
    expect(copied.body.state).toBe('in_review')
    expect(eventsOfType(M1E7, 'element.copied')).toHaveLength(1)
    expect(eventsOfType(M1E7, 'element.prepared')).toHaveLength(1)
  })

  test('E-S13 sending is not recorded here', async ({ request }) => {
    for (const kind of ['sent', 'acknowledged']) {
      const refused = await apiPost(
        request,
        actionPath(M1E7, 'element/event'),
        { kind, correlation_id: 'corr-1' },
        { key: idempotencyKey(`e-s13-${kind}`) },
      )
      expect(refused.status, kind).toBe(400)
      expect(refused.body.error, kind).toBe('invalid_element_event')
    }

    const empty = await apiPost(
      request,
      actionPath(M1E7, 'element/event'),
      { kind: 'prepared', correlation_id: '' },
      { key: idempotencyKey('e-s13-empty') },
    )
    expect(empty.status).toBe(400)
    expect(empty.body.error).toBe('invalid_correlation')

    const noRun = await apiPost(
      request,
      actionPath(M1E1, 'element/event'),
      { kind: 'prepared', correlation_id: 'corr-1' },
      { key: idempotencyKey('e-s13-no-run') },
    )
    expect(noRun.status).toBe(409)
    expect(noRun.body.error).toBe('no_run')
    const recorded = eventsOfType(M1E1, 'element.sent').concat(eventsOfType(M1E1, 'element.prepared'))
    expect(recorded).toEqual([])
  })
})
