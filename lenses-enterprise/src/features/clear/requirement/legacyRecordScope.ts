import { SECTION_IDS, type SectionId } from '../api/requirements'

export type LegacyPanel = 'spec' | 'breakdown' | 'agent' | 'evidence' | 'ship'

export type LegacyScope = {
  epicId: string
  repo: string
  wbsP: string
}

const UNREADABLE = 'The server returned a requirement this version of Studio cannot read.'

const PANELS: readonly LegacyPanel[] = ['spec', 'breakdown', 'agent', 'evidence', 'ship']

const PANEL_TO_SECTION: Record<LegacyPanel, SectionId> = {
  spec: 'overview',
  breakdown: 'plan',
  agent: 'agent',
  evidence: 'evidence',
  ship: 'release',
}

function isSectionId(value: string): value is SectionId {
  return SECTION_IDS.some((section) => section === value)
}

export function isRequirementKey(id: string): boolean {
  const colon = id.lastIndexOf(':')
  if (colon <= 0) return false
  return colon < id.length - 1
}

export function legacyPanelForSection(section: string | undefined): LegacyPanel | null {
  if (section === undefined || section === '') return null
  if (!isSectionId(section)) return null
  const index = SECTION_IDS.indexOf(section)
  return PANELS[index] ?? null
}

export function sectionForLegacyPanel(panel: LegacyPanel): SectionId {
  return PANEL_TO_SECTION[panel]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value !== ''
}

export function legacyScopeFromRecord(body: unknown): LegacyScope {
  if (!isRecord(body) || body.ok !== true) {
    throw new Error(UNREADABLE)
  }

  const epicId = body.epic_id
  const repo = body.repo
  const wbsRel = body.wbs_rel
  if (!nonEmptyString(epicId) || !nonEmptyString(repo) || !nonEmptyString(wbsRel)) {
    throw new Error(UNREADABLE)
  }

  return {
    epicId,
    repo,
    wbsP: wbsRel,
  }
}
