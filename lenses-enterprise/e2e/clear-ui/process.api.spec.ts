/**
 * P7 release and process. API project only: the `request` fixture, so no browser starts.
 * Expectations are the scenarios. This spec mutates the fixture workspace.
 */
import type { APIRequestContext } from '@playwright/test'

import {
  apiGet,
  apiPost,
  expect,
  keySegment,
  ledgerEvents,
  resetRequirementsState,
  test,
} from './helpers'

const M1E6 = 'alpha:M1E6'
const M1E7 = 'alpha:M1E7'
const CREATED = 'alpha:M1E9'
const M1E7_RUN = 'run-epic-m1e7-1'
const OTHER_COMMIT = 'ffffffffffffffff'
const PROCESS = '/api/agents/process'

const CREATE_BODY = {
  repo: 'alpha',
  title: 'Publish the audit',
  outcome: 'An auditor can export the trail.',
  criteria: ['The export names the actor.'],
}

type Revisions = {
  requirement_revision: string
  plan_revision: string
}

type RunRef = {
  run_id: string
  commit: string
}

type ReleaseSnapshot = {
  state: string
  run_id: string
  commit: string
}

type QueueItem = {
  key: string
  title: string
  repo: string
  epic_id: string
  retries: number
  failed: boolean
}

type ProcessNode = {
  id: string
  queue: QueueItem[]
}

type ProcessEdge = {
  from: string
  to: string
  type: string
  label?: string
}

type UnlinkedRun = {
  run_slug: string
  run_id: string
  verdict: string
  repo: string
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

function nodesOf(body: Record<string, unknown>): ProcessNode[] {
  expect(Array.isArray(body.nodes)).toBe(true)
  return body.nodes as ProcessNode[]
}

/** `queue(body, nodeId)` is that node's queue in the process body. */
function queue(body: Record<string, unknown>, nodeId: string): QueueItem[] {
  const node = nodesOf(body).find((entry) => entry.id === nodeId)
  expect(node, nodeId).toBeDefined()
  expect(Array.isArray(node?.queue), nodeId).toBe(true)
  return (node as ProcessNode).queue
}

function queuesWithKey(body: Record<string, unknown>, key: string): string[] {
  return nodesOf(body)
    .filter((node) => node.queue.some((item) => item.key === key))
    .map((node) => node.id)
}

function edgesOf(body: Record<string, unknown>): ProcessEdge[] {
  expect(Array.isArray(body.edges)).toBe(true)
  return body.edges as ProcessEdge[]
}

function unlinkedOf(body: Record<string, unknown>): UnlinkedRun[] {
  expect(Array.isArray(body.unlinked_runs)).toBe(true)
  return body.unlinked_runs as UnlinkedRun[]
}

function releaseOf(body: Record<string, unknown>): ReleaseSnapshot {
  expect(body.release).toEqual(expect.any(Object))
  const release = body.release as ReleaseSnapshot
  expect(typeof release.state).toBe('string')
  expect(typeof release.run_id).toBe('string')
  expect(typeof release.commit).toBe('string')
  return release
}

function runOf(body: Record<string, unknown>): RunRef {
  expect(body.run).toEqual(expect.any(Object))
  const run = body.run as { run_id?: unknown; commit?: unknown }
  expect(typeof run.run_id).toBe('string')
  expect(typeof run.commit).toBe('string')
  return { run_id: run.run_id as string, commit: run.commit as string }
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

async function approveEvidence(request: APIRequestContext, key: string, label: string): Promise<RunRef> {
  const { status, body } = await apiGet(request, recordPath(key))
  expect(status, key).toBe(200)
  const sent = await revisions(request, key)
  const run = runOf(body)
  expect(run.run_id.length, key).toBeGreaterThan(0)
  expect(run.commit.length, key).toBeGreaterThan(0)
  const approved = await apiPost(
    request,
    actionPath(key, 'evidence/approve'),
    { ...sent, run_id: run.run_id, commit: run.commit },
    { key: idempotencyKey(label) },
  )
  expect(approved.status, key).toBe(200)
  return run
}

async function processBody(request: APIRequestContext): Promise<Record<string, unknown>> {
  const { status, body } = await apiGet(request, PROCESS)
  expect(status).toBe(200)
  return body
}

test.describe('process', () => {
  test.beforeEach(() => resetRequirementsState())

  test.afterAll(() => resetRequirementsState())

  test('H-S01 a release request is not complete', async ({ request }) => {
    const run = await approveEvidence(request, M1E7, 'h-s01-approve')
    expect(run.run_id).toBe(M1E7_RUN)

    const released = await apiPost(
      request,
      actionPath(M1E7, 'release'),
      { ...(await revisions(request, M1E7)), commit: run.commit },
      { key: idempotencyKey('h-s01-release') },
    )
    expect(released.status).toBe(200)
    expect(releaseOf(released.body)).toEqual({
      state: 'requested',
      run_id: M1E7_RUN,
      commit: run.commit,
    })

    const requested = eventsOfType(M1E7, 'release.requested')
    expect(requested).toHaveLength(1)
    expect(requested[0]?.run_id).toBe(M1E7_RUN)
    expect(requested[0]?.commit).toBe(run.commit)

    const body = await processBody(request)
    const deployed = queue(body, 'deploy').filter((item) => item.key === M1E7)
    expect(deployed).toHaveLength(1)
    expect(deployed[0]).toMatchObject({ key: M1E7, retries: 0, failed: false })
    expect(queuesWithKey(body, M1E7)).toEqual(['deploy'])
  })

  test('H-S02 evidence for another commit is refused', async ({ request }) => {
    await approveEvidence(request, M1E7, 'h-s02-approve')

    const refused = await apiPost(
      request,
      actionPath(M1E7, 'release'),
      { ...(await revisions(request, M1E7)), commit: OTHER_COMMIT },
      { key: idempotencyKey('h-s02-release') },
    )
    expect(refused.status).toBe(409)
    expect(refused.body.error).toBe('evidence_commit_mismatch')
    expect(eventsOfType(M1E7, 'release.requested')).toEqual([])

    const body = await processBody(request)
    expect(queue(body, 'deploy').some((item) => item.key === M1E7)).toBe(false)
  })

  test('H-S03 a fresh process lists only the orphan run', async ({ request }) => {
    const body = await processBody(request)
    const nodes = nodesOf(body)
    expect(nodes.length).toBeGreaterThan(0)
    for (const node of nodes) {
      expect(node.queue, node.id).toEqual([])
    }

    const unlinked = unlinkedOf(body)
    expect(unlinked).toHaveLength(1)
    expect(unlinked[0]).toMatchObject({
      run_slug: 'orphan-run-1',
      run_id: 'run-orphan-run-1-1',
      verdict: 'pass',
      repo: 'alpha',
    })
    expect(unlinked.map((row) => row.run_slug)).not.toContain('epic-m1e7')

    const text = JSON.stringify(body)
    expect(text).not.toContain('request_path')
    expect(text).not.toContain('/home')

    const retry = edgesOf(body).filter((edge) => edge.from === 'verify' && edge.to === 'assign')
    expect(retry).toHaveLength(1)
    expect(retry[0]).toMatchObject({ type: 'retry', label: 'Fix & retest' })
  })

  test('H-S04 a created requirement is queued on define', async ({ request }) => {
    const created = await apiPost(request, '/api/requirements', CREATE_BODY, {
      key: idempotencyKey('h-s04'),
    })
    expect(created.status).toBe(200)
    expect(created.body.key).toBe(CREATED)

    const body = await processBody(request)
    expect(queue(body, 'define')).toEqual([
      {
        key: CREATED,
        title: 'Publish the audit',
        repo: 'alpha',
        epic_id: 'M1E9',
        retries: 0,
        failed: false,
      },
    ])
    expect(queuesWithKey(body, CREATED)).toEqual(['define'])
  })

  test('H-S05 a fix is a failed verify and a retried assign', async ({ request }) => {
    const fixed = await apiPost(request, actionPath(M1E6, 'fix'), await revisions(request, M1E6), {
      key: idempotencyKey('h-s05'),
    })
    expect(fixed.status).toBe(200)

    const body = await processBody(request)
    const executing = queue(body, 'execute').filter((item) => item.key === M1E6)
    expect(executing).toHaveLength(1)
    expect(executing[0]).toMatchObject({ key: M1E6, retries: 1, failed: true })
    expect(queuesWithKey(body, M1E6)).toEqual(['execute'])
  })
})
