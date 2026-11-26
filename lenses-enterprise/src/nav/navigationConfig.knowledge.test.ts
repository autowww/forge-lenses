import { beforeEach, describe, expect, it } from 'vitest'
import { SURFACE_STORAGE_KEY } from '../features/surfaceCatalog'
import { getSideNavEntries } from './navigationConfig'

const KNOWLEDGE_ON = {
  knowledge_rail: true,
  search: true,
  chat: true,
  tutorials: true,
  workspace_md: true,
  methodology_bridge: true,
  agentic_bridge: true,
  foundry: true,
  blueprints_wizard: true,
  websites: true,
  doc_management: true,
}

describe('getSideNavEntries (Sprint UX6 — Knowledge & Publish grouping)', () => {
  beforeEach(() => {
    localStorage.setItem(SURFACE_STORAGE_KEY, JSON.stringify(KNOWLEDGE_ON))
  })

  it('groups Knowledge sidebar entries by learn / evidence / govern / build', () => {
    const k = getSideNavEntries('knowledge', 'flow')
    const groups = k.map((e) => e.sidebarGroup)
    expect(groups.filter((g) => g === 'knowledge_learn')).toHaveLength(2)
    expect(groups.filter((g) => g === 'knowledge_evidence')).toHaveLength(2)
    expect(groups.filter((g) => g === 'knowledge_govern').length).toBeGreaterThanOrEqual(2)
    expect(groups.filter((g) => g === 'knowledge_govern').length).toBeLessThanOrEqual(3)
    expect(groups.filter((g) => g === 'knowledge_labs').length).toBe(1)
    const build = groups.filter((g) => g === 'knowledge_build')
    expect(build.length === 0 || build.length === 1).toBe(true)
  })

  it('groups Publish sidebar entries by sites vs stories', () => {
    const p = getSideNavEntries('publish', 'flow', undefined, 'demo-site')
    const groups = p.map((e) => e.sidebarGroup)
    expect(groups.filter((g) => g === 'publish_sites')).toHaveLength(2)
    expect(groups.filter((g) => g === 'publish_stories').length).toBeGreaterThanOrEqual(2)
  })
})
