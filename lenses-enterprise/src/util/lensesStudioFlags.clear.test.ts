import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { lensesElectronStudioMode } from '../lib/studioElectronMode'
import {
  LENSES_CLEAR_UI_ENV_KEY,
  LENSES_CLEAR_UI_STORAGE_KEY,
  lensesClearUiEnabled,
  lensesRibbonNavEnabled,
} from './lensesStudioFlags'

vi.mock('../lib/studioElectronMode', () => ({
  lensesElectronStudioMode: vi.fn((): 'studio' | 'virtual-camera' | null => null),
}))

describe('lensesClearUiEnabled', () => {
  beforeEach(() => {
    vi.unstubAllEnvs()
    window.localStorage.clear()
    vi.mocked(lensesElectronStudioMode).mockReturnValue(null)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('is off by default', () => {
    expect(LENSES_CLEAR_UI_STORAGE_KEY).toBe('lenses_clear_ui')
    expect(LENSES_CLEAR_UI_ENV_KEY).toBe('VITE_LENSES_CLEAR_UI')
    expect(window.localStorage.getItem(LENSES_CLEAR_UI_STORAGE_KEY)).toBeNull()
    expect(lensesClearUiEnabled()).toBe(false)
  })

  it('local storage 1 turns it on', () => {
    window.localStorage.setItem(LENSES_CLEAR_UI_STORAGE_KEY, '1')
    expect(lensesClearUiEnabled()).toBe(true)
  })

  it('local storage 0 turns it off even when the env is on', () => {
    vi.stubEnv(LENSES_CLEAR_UI_ENV_KEY, '1')
    window.localStorage.setItem(LENSES_CLEAR_UI_STORAGE_KEY, '0')
    expect(lensesClearUiEnabled()).toBe(false)
  })

  it('env turns it on for 1, true, yes and on', () => {
    for (const value of ['1', 'true', 'yes', 'on']) {
      vi.stubEnv(LENSES_CLEAR_UI_ENV_KEY, value)
      expect(lensesClearUiEnabled()).toBe(true)
    }
  })

  it('env values 0, false and empty leave it off', () => {
    for (const value of ['0', 'false', '']) {
      vi.stubEnv(LENSES_CLEAR_UI_ENV_KEY, value)
      expect(lensesClearUiEnabled()).toBe(false)
    }
  })

  it('other local storage values are ignored', () => {
    for (const value of ['true', 'yes', '']) {
      window.localStorage.setItem(LENSES_CLEAR_UI_STORAGE_KEY, value)
      expect(lensesClearUiEnabled()).toBe(false)
      vi.stubEnv(LENSES_CLEAR_UI_ENV_KEY, 'yes')
      expect(lensesClearUiEnabled()).toBe(true)
      vi.unstubAllEnvs()
    }
  })

  it('electron studio mode does not turn it on', () => {
    vi.mocked(lensesElectronStudioMode).mockReturnValue('studio')
    expect(lensesClearUiEnabled()).toBe(false)
    expect(lensesRibbonNavEnabled()).toBe(true)
  })

  it('a throwing storage read counts as no override', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => lensesClearUiEnabled()).not.toThrow()
    expect(lensesClearUiEnabled()).toBe(false)
    vi.stubEnv(LENSES_CLEAR_UI_ENV_KEY, '1')
    expect(lensesClearUiEnabled()).toBe(true)
  })
})
