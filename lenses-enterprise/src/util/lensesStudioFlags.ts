/** Lenses Studio shell feature flags (Vite + optional localStorage override). */

import { lensesElectronStudioMode } from '../lib/studioElectronMode'

function envTruthy(v: string | undefined): boolean {
  return v === '1' || v === 'true' || v === 'yes' || v === 'on'
}

function localOverride(key: string): boolean | null {
  if (typeof window === 'undefined') return null
  const v = window.localStorage.getItem(key)
  if (v === '1') return true
  if (v === '0') return false
  return null
}

/** Dock / Electron Forge Studio — ribbon pack on unless operator set localStorage `0`. */
function electronStudioShellDefaultOn(): boolean {
  return lensesElectronStudioMode() === 'studio'
}

function flag(envKey: string, storageKey: string, defaultOn = false): boolean {
  const local = localOverride(storageKey)
  if (local != null) return local
  const v = import.meta.env[envKey] as string | undefined
  if (envTruthy(v)) return true
  if (v === '0' || v === 'false') return false
  if (electronStudioShellDefaultOn()) return true
  return defaultOn
}

/** Hybrid section ribbon shell (app bar + section strip + command panel). */
export function lensesRibbonNavEnabled(): boolean {
  return flag('VITE_LENSES_RIBBON_NAV', 'lenses_ribbon_nav')
}

/** Overlay drawers for Copilot / details instead of permanent rails. */
export function lensesAuxDrawersEnabled(): boolean {
  return flag('VITE_LENSES_AUX_DRAWERS', 'lenses_aux_drawers')
}

/** Home decision dashboard (decomposed overview). */
export function lensesHomeDecisionDashboardEnabled(): boolean {
  return flag('VITE_LENSES_HOME_DECISION_DASHBOARD', 'lenses_home_decision_dashboard')
}

/** Table-first collection views (projects, sites). */
export function lensesCollectionTablesEnabled(): boolean {
  return flag('VITE_LENSES_COLLECTION_TABLES', 'lenses_collection_tables')
}

/** Staged AI Setup / Fleet settings workspaces. */
export function lensesSettingsWorkspacesEnabled(): boolean {
  return flag('VITE_LENSES_SETTINGS_WORKSPACES', 'lenses_settings_workspaces')
}

/** Clear UI shell. Off unless localStorage or Vite env opts in; Electron studio does not enable it. */
export const LENSES_CLEAR_UI_STORAGE_KEY = 'lenses_clear_ui'

export const LENSES_CLEAR_UI_ENV_KEY = 'VITE_LENSES_CLEAR_UI'

export function lensesClearUiEnabled(): boolean {
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(LENSES_CLEAR_UI_STORAGE_KEY)
      if (stored === '1') return true
      if (stored === '0') return false
    } catch {
      // A blocked storage read is no override.
    }
  }
  return envTruthy(import.meta.env[LENSES_CLEAR_UI_ENV_KEY] as string | undefined)
}
