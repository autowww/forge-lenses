import { apiGetJson } from '../../../api/http'

export const PHASE_IDS = ['define', 'plan', 'build', 'review', 'release'] as const

export type PhaseId = (typeof PHASE_IDS)[number]

export const SECTION_IDS = ['overview', 'plan', 'agent', 'evidence', 'release'] as const

export type SectionId = (typeof SECTION_IDS)[number]

export type NextAction = {
  id: string
  label: string
  enabled: boolean
  blocked_reason: string
  section: SectionId
}

export type RequirementItem = {
  key: string
  epic_id: string
  repo: string
  wbs_rel: string
  title: string
  column: string
  phase: PhaseId
  state: string
  state_label: string
  overlays: string[]
  change_slug: string
  agent: string
  next_action: NextAction
  needs_you: boolean
  requirement_revision: string
  plan_revision: string
}

export type PhaseSummary = {
  id: PhaseId
  label: string
}

export type RepoSummary = {
  name: string
  wbs_rel: string
  profile: string
  dirty: boolean
}

export type RequirementsList = {
  generated_at: string
  phases: PhaseSummary[]
  repos: RepoSummary[]
  requirements: RequirementItem[]
  can_mutate: boolean
  errors: { repo: string; error: string }[]
}

const UNREADABLE = 'The server returned a requirements list this version of Studio cannot read.'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function fetchRequirements(signal?: AbortSignal): Promise<RequirementsList> {
  const body = await apiGetJson<unknown>('/api/requirements', { signal })
  if (!isRecord(body) || body.ok !== true) {
    throw new Error(UNREADABLE)
  }

  const phasesAreArray = Array.isArray(body.phases)
  const reposAreArray = Array.isArray(body.repos)
  const requirementsAreArray = Array.isArray(body.requirements)
  if (!phasesAreArray || !reposAreArray || !requirementsAreArray) {
    throw new Error(UNREADABLE)
  }

  const errors = body.errors == null ? [] : body.errors

  return {
    generated_at: body.generated_at as RequirementsList['generated_at'],
    phases: body.phases as RequirementsList['phases'],
    repos: body.repos as RequirementsList['repos'],
    requirements: body.requirements as RequirementsList['requirements'],
    can_mutate: body.can_mutate === true,
    errors: errors as RequirementsList['errors'],
  }
}

export function requirementPath(key: string, section?: SectionId): string {
  const path = '/requirements/' + encodeURIComponent(key)
  if (section === undefined) return path
  return path + '/' + section
}
