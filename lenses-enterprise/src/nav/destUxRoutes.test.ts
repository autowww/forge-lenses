import { beforeEach, describe, expect, it } from 'vitest'
import { isEssentialPath } from '../features/surfaceCatalog'
import {
  essentialRedirectTarget,
  linkRunToRequirement,
  nextElementReply,
  readLinkedRuns,
} from './destUxRoutes'

describe('destination UX routes', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('redirects essential URLs onto the destination rail', () => {
    expect(essentialRedirectTarget('/', '')).toBe('/requirements')
    expect(essentialRedirectTarget('/projects', '')).toBe('/repos')
    expect(essentialRedirectTarget('/projects/forge-market', '')).toBe('/repos/forge-market')
    expect(essentialRedirectTarget('/environments', '')).toBe('/ship')
    expect(essentialRedirectTarget('/deploy', '')).toBe('/ship?panel=pipeline')
    expect(essentialRedirectTarget('/flows', '')).toBe('/ship?panel=flows')
    expect(essentialRedirectTarget('/settings/agent-runtime', '')).toBe('/agents')
    expect(essentialRedirectTarget('/plan', '?tab=spec-board&wbs_p=wbs.md&repo=forge-lenses')).toBe(
      '/requirements?wbs_p=wbs.md&repo=forge-lenses',
    )
    expect(essentialRedirectTarget('/plan', '?tab=spec-board&id=M1E2&repo=forge-lenses')).toBe(
      '/requirements/M1E2?repo=forge-lenses',
    )
    expect(essentialRedirectTarget('/plan', '?tab=story')).toBeNull()
    expect(essentialRedirectTarget('/websites', '')).toBeNull()
  })

  it('keeps the new prefixes essential when optional surfaces are off', () => {
    expect(isEssentialPath('/requirements', '')).toBe(true)
    expect(isEssentialPath('/requirements/M1E2', '')).toBe(true)
    expect(isEssentialPath('/agents', '')).toBe(true)
    expect(isEssentialPath('/repos/forge-lenses', '')).toBe(true)
    expect(isEssentialPath('/ship', '')).toBe(true)
    expect(isEssentialPath('/wizards', '')).toBe(true)
    expect(isEssentialPath('/plan', '?tab=story')).toBe(false)
  })

  it('names the next Element reply from the payload, then the column', () => {
    expect(
      nextElementReply({
        column: 'apply',
        workcellResult: { next_reply: 'fix' },
      }),
    ).toBe('fix')
    expect(nextElementReply({ column: 'charged' })).toBe('approved')
    expect(nextElementReply({ column: 'apply' })).toBe('test')
    expect(nextElementReply({ column: 'verify' })).toBe('deploy')
    expect(nextElementReply({ column: 'specify', overlays: ['blocked'] })).toBe('audit')
    expect(nextElementReply({ column: 'intent' })).toBe('')
  })

  it('links a run that has no requirement yet', () => {
    expect(readLinkedRuns()).toEqual({})
    linkRunToRequirement('frun_1', 'M1E2')
    expect(readLinkedRuns()).toEqual({ frun_1: 'M1E2' })
  })
})