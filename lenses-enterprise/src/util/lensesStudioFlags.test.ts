import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  lensesAuxDrawersEnabled,
  lensesHomeDecisionDashboardEnabled,
  lensesRibbonNavEnabled,
} from './lensesStudioFlags'

describe('lensesStudioFlags', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    localStorage.clear()
    delete (window as { lensesElectron?: unknown }).lensesElectron
  })

  it('defaults ribbon flags off in browser without localStorage', () => {
    expect(lensesRibbonNavEnabled()).toBe(false)
    expect(lensesHomeDecisionDashboardEnabled()).toBe(false)
    expect(lensesAuxDrawersEnabled()).toBe(false)
  })

  it('defaults ribbon flags on for Electron Forge Studio', () => {
    window.lensesElectron = { studioMode: 'studio' } as Window['lensesElectron']
    expect(lensesRibbonNavEnabled()).toBe(true)
    expect(lensesHomeDecisionDashboardEnabled()).toBe(true)
    expect(lensesAuxDrawersEnabled()).toBe(true)
  })

  it('does not enable ribbon flags for Virtual Camera Electron mode', () => {
    window.lensesElectron = { studioMode: 'virtual-camera' } as Window['lensesElectron']
    expect(lensesRibbonNavEnabled()).toBe(false)
  })

  it('localStorage 0 overrides Electron defaults', () => {
    window.lensesElectron = { studioMode: 'studio' } as Window['lensesElectron']
    localStorage.setItem('lenses_ribbon_nav', '0')
    expect(lensesRibbonNavEnabled()).toBe(false)
  })
})
