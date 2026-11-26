import { describe, expect, it, beforeEach } from 'vitest'
import { SURFACE_STORAGE_KEY } from '../features/surfaceCatalog'
import { getSideNavEntries, getTopNav } from './navigationConfig'
import { squareUiEnabled } from '../util/experimentalFlags'

describe('Work section sidebar (UX4)', () => {
  beforeEach(() => {
    localStorage.removeItem(SURFACE_STORAGE_KEY)
  })

  it('defaults to Agents without optional plan extras', () => {
    const w = getSideNavEntries('work', 'flow')
    expect(w[0].to).toBe('/agents')
    expect(w.some((e) => e.to?.includes('/plan/matrix'))).toBe(false)
    expect(w.some((e) => e.to === '/board')).toBe(false)
    const deploy = getSideNavEntries('deploy', 'flow')
    expect(deploy.some((e) => e.to === '/ship?panel=environments')).toBe(true)
    expect(deploy.some((e) => e.to === '/ship?panel=pipeline')).toBe(true)
    expect(deploy.some((e) => e.to === '/ship?panel=flows')).toBe(true)
  })

  it('lists advanced entries when plan_extras is enabled', () => {
    localStorage.setItem(SURFACE_STORAGE_KEY, JSON.stringify({ plan_extras: true }))
    const w = getSideNavEntries('work', 'flow')
    expect(w.some((e) => e.to === '/board')).toBe(true)
  })
})

describe('essential top nav filter', () => {
  beforeEach(() => {
    localStorage.removeItem(SURFACE_STORAGE_KEY)
  })

  it('hides optional rail sections by default when square UI is on', () => {
    if (!squareUiEnabled()) return
    const items = getTopNav('flow')
    const ids = items.map((i) => i.id)
    expect(ids).toContain('home')
    expect(ids).toContain('work')
    expect(ids).toContain('projects')
    expect(ids).toContain('deploy')
    expect(ids).not.toContain('knowledge')
    expect(ids).not.toContain('sites')
    expect(items.find((i) => i.id === 'home')?.to).toBe('/requirements')
    expect(items.find((i) => i.id === 'work')?.to).toBe('/agents')
    expect(items.find((i) => i.id === 'projects')?.to).toBe('/repos')
    expect(items.find((i) => i.id === 'deploy')?.to).toBe('/ship')
  })
})
