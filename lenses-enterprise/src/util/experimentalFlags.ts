/** Vite-backed feature toggles for Lenses Studio (build-time). */

export function blueprintsWizardFeatureEnabled(): boolean {
  const v = import.meta.env.VITE_EXPERIMENTAL_BLUEPRINTS_WIZARD
  if (v === 'false' || v === '0') return false
  return true
}

/** Autonomy maturity panel — default off; server also gates via ``LENSES_EXPERIMENTAL_AUTONOMY_MATURITY``. */
export function autonomyMaturityFeatureEnabled(): boolean {
  const v = import.meta.env.VITE_EXPERIMENTAL_AUTONOMY_MATURITY
  if (v === 'true' || v === '1' || v === 'yes' || v === 'on') return true
  return false
}

/** Virtual Camera Studio — on when VITE_EXPERIMENTAL_VIRTUAL_CAMERA is not 0. */
export function virtualCameraFeatureEnabled(): boolean {
  const v = import.meta.env.VITE_EXPERIMENTAL_VIRTUAL_CAMERA
  if (v === 'false' || v === '0') return false
  return true
}

/** Doc Management / Hydration v2 Studio sessions — on by default unless VITE_EXPERIMENTAL_DOC_MANAGEMENT=0. */
export function docManagementFeatureEnabled(): boolean {
  const v = import.meta.env.VITE_EXPERIMENTAL_DOC_MANAGEMENT
  if (v === 'false' || v === '0') return false
  return true
}

/** Deploy orchestration pipeline (ADR-020) — default on; set VITE_EXPERIMENTAL_DEPLOY_ORCHESTRATION=0 to disable. */
export function deployOrchestrationFeatureEnabled(): boolean {
  const v = import.meta.env.VITE_EXPERIMENTAL_DEPLOY_ORCHESTRATION
  if (v === 'false' || v === '0' || v === 'no' || v === 'off') return false
  return true
}

/** Fleet environment provisioning — default on; set VITE_EXPERIMENTAL_ENVIRONMENTS=0 to disable. */
export function environmentsFeatureEnabled(): boolean {
  const v = import.meta.env.VITE_EXPERIMENTAL_ENVIRONMENTS
  if (v === 'false' || v === '0' || v === 'no' || v === 'off') return false
  return true
}

/** Square progressive tile shell (icon rail + tile grids). */
export function squareUiEnabled(): boolean {
  const v = import.meta.env.VITE_SQUARE_UI
  if (v === 'true' || v === '1' || v === 'yes' || v === 'on') return true
  return false
}

/** Infra lmeta flow scripts viewer — default on with deploy; VITE_EXPERIMENTAL_FLOWS=0 to disable. */
export function flowsFeatureEnabled(): boolean {
  const v = import.meta.env.VITE_EXPERIMENTAL_FLOWS
  if (v === 'false' || v === '0' || v === 'no' || v === 'off') return false
  if (v === 'true' || v === '1' || v === 'yes' || v === 'on') return true
  return deployOrchestrationFeatureEnabled()
}

/** Opt-in client sends for wizard telemetry POST (server also needs ``LENSES_BLUEPRINTS_WIZARD_TELEMETRY``). */
export function blueprintsWizardTelemetryClientEnabled(): boolean {
  const v = import.meta.env.VITE_BLUEPRINTS_WIZARD_TELEMETRY
  if (v === 'true' || v === '1' || v === 'yes' || v === 'on') return true
  return false
}

/** Vite env keys for Lenses Studio shell v2 (see ``lensesStudioFlags`` for runtime checks). */
export const LENSES_RIBBON_NAV = 'VITE_LENSES_RIBBON_NAV' as const
export const LENSES_AUX_DRAWERS = 'VITE_LENSES_AUX_DRAWERS' as const
export const LENSES_HOME_DECISION_DASHBOARD = 'VITE_LENSES_HOME_DECISION_DASHBOARD' as const
export const LENSES_COLLECTION_TABLES = 'VITE_LENSES_COLLECTION_TABLES' as const
export const LENSES_SETTINGS_WORKSPACES = 'VITE_LENSES_SETTINGS_WORKSPACES' as const

export {
  lensesAuxDrawersEnabled,
  lensesCollectionTablesEnabled,
  lensesHomeDecisionDashboardEnabled,
  lensesRibbonNavEnabled,
  lensesSettingsWorkspacesEnabled,
} from './lensesStudioFlags'
