import { describe, expect, it } from 'vitest'
import type { SectionId } from '../api/requirements'
import {
  isRequirementKey,
  legacyPanelForSection,
  legacyScopeFromRecord,
  sectionForLegacyPanel,
  type LegacyPanel,
} from './legacyRecordScope'

const UNREADABLE = 'The server returned a requirement this version of Studio cannot read.'

const SECTIONS: SectionId[] = ['overview', 'plan', 'agent', 'evidence', 'release']
const PANELS: LegacyPanel[] = ['spec', 'breakdown', 'agent', 'evidence', 'ship']

describe('legacyRecordScope', () => {
  it('a key has a colon with text on both sides of the last one', () => {
    expect(isRequirementKey('alpha:M1E3')).toBe(true)
    expect(isRequirementKey('my:repo:M1E3')).toBe(true)
    expect(isRequirementKey('M1E3')).toBe(false)
    expect(isRequirementKey(':M1E3')).toBe(false)
    expect(isRequirementKey('alpha:')).toBe(false)
    expect(isRequirementKey('')).toBe(false)
  })

  it('each section maps to its old panel and back', () => {
    SECTIONS.forEach((section, index) => {
      const panel = PANELS[index]
      expect(legacyPanelForSection(section)).toBe(panel)
      expect(sectionForLegacyPanel(panel)).toBe(section)
    })
  })

  it('an unknown or missing section maps to no panel', () => {
    expect(legacyPanelForSection(undefined)).toBeNull()
    expect(legacyPanelForSection('')).toBeNull()
    expect(legacyPanelForSection('spec')).toBeNull()
    expect(legacyPanelForSection('ship')).toBeNull()
    expect(legacyPanelForSection('Plan')).toBeNull()
  })

  it('reads the Epic id, the repository and the work-breakdown path from the record', () => {
    expect(
      legacyScopeFromRecord({
        ok: true,
        key: 'alpha:M1E3',
        epic_id: 'M1E3',
        repo: 'alpha',
        wbs_rel: 'alpha/docs/requirements/WBS.md',
      }),
    ).toEqual({
      epicId: 'M1E3',
      repo: 'alpha',
      wbsP: 'alpha/docs/requirements/WBS.md',
    })
  })

  it('rejects a record without ok true or without one of the three fields', () => {
    const valid = {
      ok: true,
      epic_id: 'M1E3',
      repo: 'alpha',
      wbs_rel: 'alpha/docs/requirements/WBS.md',
    }

    function rejected(body: unknown) {
      expect(() => legacyScopeFromRecord(body)).toThrow(UNREADABLE)
    }

    rejected({ ...valid, ok: false })

    for (const field of ['epic_id', 'repo', 'wbs_rel'] as const) {
      const missing: Record<string, unknown> = { ...valid }
      delete missing[field]
      rejected(missing)
      rejected({ ...valid, [field]: '' })
      rejected({ ...valid, [field]: 4 })
    }

    rejected(null)
    rejected([valid])
  })
})
