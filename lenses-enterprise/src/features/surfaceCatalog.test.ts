import { describe, expect, it, beforeEach } from 'vitest'
import {
  SURFACE_STORAGE_KEY,
  defaultOptionalEnabled,
  isEssentialPath,
  surfaceIdForLocation,
} from './surfaceCatalog'
import { effectiveSurfaceEnabled, readSurfaceFlags, writeSurfaceFlags } from './surfaceFlagsStorage'

describe('surfaceCatalog', () => {
  beforeEach(() => {
    localStorage.removeItem(SURFACE_STORAGE_KEY)
  })

  it('optional surfaces default off', () => {
    expect(defaultOptionalEnabled('websites')).toBe(false)
    expect(effectiveSurfaceEnabled('websites', readSurfaceFlags())).toBe(false)
  })

  it('storage override enables one surface', () => {
    writeSurfaceFlags({ websites: true })
    expect(effectiveSurfaceEnabled('websites', readSurfaceFlags())).toBe(true)
    expect(effectiveSurfaceEnabled('chat', readSurfaceFlags())).toBe(false)
  })

  it('returns the same snapshot until storage changes', () => {
    const first = readSurfaceFlags()
    expect(readSurfaceFlags()).toBe(first)
    writeSurfaceFlags({ websites: true })
    const next = readSurfaceFlags()
    expect(next).not.toBe(first)
    expect(next.websites).toBe(true)
    expect(readSurfaceFlags()).toBe(next)
  })

  it('essential paths include spine', () => {
    expect(isEssentialPath('/environments', '')).toBe(true)
    expect(isEssentialPath('/plan', '?tab=spec-board')).toBe(true)
    expect(isEssentialPath('/projects/foo/forge-run', '')).toBe(true)
  })

  it('gates optional paths', () => {
    expect(surfaceIdForLocation('/websites', '')).toBe('websites')
    expect(surfaceIdForLocation('/plan', '?tab=today')).toBe('plan_today')
    expect(surfaceIdForLocation('/plan', '?tab=spec-board')).toBe(null)
  })
})