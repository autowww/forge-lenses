import { apiGetJson, apiPath } from '../../../api/http'
import type { NextAction, PhaseId } from './requirements'

export type RequirementRun = {
  run_id: string
  verdict: string
  gate: string
  commit: string
  request_path: string
}

export type RequirementRelease = {
  state:
    | 'requested'
    | 'awaiting_reply'
    | 'queued'
    | 'running'
    | 'verifying'
    | 'complete'
    | 'failed'
    | 'rolled_back'
  run_id: string
  commit: string
}

export type DualWikiSide = {
  handbook_shell: string
  fresh: boolean
}

export type DualWiki = {
  stale: boolean
  sides: DualWikiSide[]
}

export type RequirementSection = {
  id: string
  label: string
  current: boolean
}

export type RequirementRecord = {
  ok: true
  key: string
  title: string
  outcome: string
  spec_excerpt: string
  validate_ok: boolean
  validate_summary: string
  epic_id: string
  state_label: string
  state: string
  phase: PhaseId
  column: string
  next_action: NextAction
  requirement_revision: string
  plan_revision: string
  can_mutate: boolean
  element_url: string
  run: RequirementRun | null
  release?: RequirementRelease | null
  dual_wiki: DualWiki
  sections: RequirementSection[]
}

export type RequirementActionResult = {
  status: number
  body: unknown
}

const UNREADABLE = 'The server returned a requirement this version of Studio cannot read.'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function textField(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function runOf(value: unknown): RequirementRun | null {
  if (!isRecord(value)) return null
  return {
    run_id: textField(value.run_id),
    verdict: textField(value.verdict),
    gate: textField(value.gate),
    commit: textField(value.commit),
    request_path: textField(value.request_path),
  }
}

const RELEASE_STATES: readonly RequirementRelease['state'][] = [
  'requested',
  'awaiting_reply',
  'queued',
  'running',
  'verifying',
  'complete',
  'failed',
  'rolled_back',
]

function isReleaseState(value: string): value is RequirementRelease['state'] {
  return (RELEASE_STATES as readonly string[]).includes(value)
}

export function releaseOf(value: unknown): RequirementRelease | null {
  if (!isRecord(value) || typeof value.state !== 'string' || !isReleaseState(value.state)) return null
  return {
    state: value.state,
    run_id: textField(value.run_id),
    commit: textField(value.commit),
  }
}

const SHELL_NAME = /^[a-z0-9_-]{1,32}$/

function dualWikiOf(value: unknown): DualWiki {
  if (!isRecord(value)) return { stale: false, sides: [] }
  const sides: DualWikiSide[] = []
  if (Array.isArray(value.sides)) {
    for (const item of value.sides) {
      if (!isRecord(item)) continue
      const shell = item.handbook_shell
      if (typeof shell !== 'string' || shell === 'none' || !SHELL_NAME.test(shell)) continue
      sides.push({ handbook_shell: shell, fresh: item.fresh === true })
    }
  }
  return { stale: value.stale === true, sides }
}

function sectionsOf(value: unknown): RequirementSection[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => {
    if (!isRecord(item)) return { id: '', label: '', current: false }
    return {
      id: textField(item.id),
      label: textField(item.label),
      current: item.current === true,
    }
  })
}

export async function fetchRequirement(key: string, signal?: AbortSignal): Promise<RequirementRecord> {
  const body = await apiGetJson<unknown>('/api/requirements/' + encodeURIComponent(key), { signal })
  if (!isRecord(body) || body.ok !== true || typeof body.key !== 'string') {
    throw new Error(UNREADABLE)
  }
  return {
    ok: true,
    key: body.key,
    title: textField(body.title),
    outcome: textField(body.outcome),
    spec_excerpt: textField(body.spec_excerpt),
    validate_ok: body.validate_ok === true,
    validate_summary: textField(body.validate_summary),
    epic_id: textField(body.epic_id),
    state_label: textField(body.state_label),
    state: body.state as RequirementRecord['state'],
    phase: body.phase as RequirementRecord['phase'],
    column: body.column as RequirementRecord['column'],
    next_action: body.next_action as RequirementRecord['next_action'],
    requirement_revision: body.requirement_revision as RequirementRecord['requirement_revision'],
    plan_revision: body.plan_revision as RequirementRecord['plan_revision'],
    can_mutate: body.can_mutate === true,
    element_url: textField(body.element_url),
    run: runOf(body.run),
    release: releaseOf(body.release),
    dual_wiki: dualWikiOf(body.dual_wiki),
    sections: sectionsOf(body.sections),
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

export function draftRequirement(
  body: { repo: string; title: string },
  signal?: AbortSignal,
): Promise<RequirementActionResult> {
  return postJson('/api/requirements/draft', body, signal)
}
