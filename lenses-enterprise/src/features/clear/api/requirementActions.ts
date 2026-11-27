import { apiGetJson, apiPath } from '../../../api/http'
import type { NextAction, PhaseId } from './requirements'

export type RequirementRun = {
  run_id: string
  verdict: string
  gate: string
  commit: string
  request_path: string
}

export type RequirementRecord = {
  ok: true
  key: string
  state: string
  phase: PhaseId
  column: string
  next_action: NextAction
  requirement_revision: string
  plan_revision: string
  can_mutate: boolean
  run: RequirementRun | null
}

export type RequirementActionResult = {
  status: number
  body: unknown
}

const UNREADABLE = 'The server returned a requirement this version of Studio cannot read.'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function fetchRequirement(key: string, signal?: AbortSignal): Promise<RequirementRecord> {
  const body = await apiGetJson<unknown>('/api/requirements/' + encodeURIComponent(key), { signal })
  if (!isRecord(body) || body.ok !== true || typeof body.key !== 'string') {
    throw new Error(UNREADABLE)
  }
  return {
    ok: true,
    key: body.key,
    state: body.state as RequirementRecord['state'],
    phase: body.phase as RequirementRecord['phase'],
    column: body.column as RequirementRecord['column'],
    next_action: body.next_action as RequirementRecord['next_action'],
    requirement_revision: body.requirement_revision as RequirementRecord['requirement_revision'],
    plan_revision: body.plan_revision as RequirementRecord['plan_revision'],
    can_mutate: body.can_mutate === true,
    run: isRecord(body.run) ? (body.run as RequirementRun) : null,
  }
}

async function postJson(
  path: string,
  body: unknown,
  signal?: AbortSignal,
): Promise<RequirementActionResult> {
  const res = await fetch(apiPath(path), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'Idempotency-Key': crypto.randomUUID(),
    },
    credentials: 'include',
    body: JSON.stringify(body),
    signal,
  })
  let parsed: unknown
  try {
    parsed = JSON.parse(await res.text())
  } catch {
    throw new Error(UNREADABLE)
  }
  return { status: res.status, body: parsed }
}

export function postRequirementAction(
  key: string,
  route: string,
  body: unknown,
  signal?: AbortSignal,
): Promise<RequirementActionResult> {
  const path = '/api/requirements/' + encodeURIComponent(key) + '/' + route
  return postJson(path, body, signal)
}

export function createRequirement(
  body: unknown,
  signal?: AbortSignal,
): Promise<RequirementActionResult> {
  return postJson('/api/requirements', body, signal)
}
