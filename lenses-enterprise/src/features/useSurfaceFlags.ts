import { useCallback, useMemo, useSyncExternalStore } from 'react'
import {
  blueprintsWizardFeatureEnabled,
  docManagementFeatureEnabled,
  virtualCameraFeatureEnabled,
  autonomyMaturityFeatureEnabled,
} from '../util/experimentalFlags'
import {
  mergeDefaultSurfaceFlags,
  readSurfaceFlags,
  writeSurfaceFlags,
  type SurfaceFlagMap,
} from './surfaceFlagsStorage'
import { SURFACE_STORAGE_KEY } from './surfaceCatalog'
import { effectiveSurfaceEnabled, planStorySourceEnabled } from './surfaceFlagsStorage'
import { surfaceIdForLocation } from './surfaceCatalog'

let listeners: Array<() => void> = []

function subscribe(cb: () => void) {
  listeners.push(cb)
  const onStorage = (ev: StorageEvent) => {
    if (ev.key === SURFACE_STORAGE_KEY) cb()
  }
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage)
  return () => {
    listeners = listeners.filter((x) => x !== cb)
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
  }
}

function emit() {
  listeners.forEach((cb) => cb())
}

/** Stable while storage is unchanged — see `readSurfaceFlags`. */
function getSnapshot(): SurfaceFlagMap {
  return readSurfaceFlags()
}

function envCeiling(id: string): boolean {
  switch (id) {
    case 'blueprints_wizard':
      return blueprintsWizardFeatureEnabled()
    case 'doc_management':
      return docManagementFeatureEnabled()
    case 'virtual_camera':
      return virtualCameraFeatureEnabled()
    case 'autonomy_maturity':
      return autonomyMaturityFeatureEnabled()
    default:
      return true
  }
}

export function useSurfaceFlags() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)

  const flags = useMemo(() => mergeDefaultSurfaceFlags(raw), [raw])

  const isEnabled = useCallback(
    (id: string) => effectiveSurfaceEnabled(id, flags) && envCeiling(id),
    [flags],
  )

  const setEnabled = useCallback((id: string, on: boolean) => {
    const next = { ...readSurfaceFlags(), [id]: on }
    writeSurfaceFlags(next)
    emit()
  }, [])

  const canToggle = useCallback((id: string) => envCeiling(id), [])

  const locationAllowed = useCallback(
    (pathname: string, search: string) => {
      const path = pathname.replace(/\/+$/, '') || '/'
      if (path === '/plan') {
        const tab = new URLSearchParams(search).get('tab') ?? 'plan'
        if (tab === 'story' || tab === 'source') {
          return planStorySourceEnabled(flags) && envCeiling('plan_story_source')
        }
      }
      const sid = surfaceIdForLocation(pathname, search)
      if (!sid) return true
      if (sid === 'plan_story_source') return planStorySourceEnabled(flags) && envCeiling(sid)
      return isEnabled(sid)
    },
    [flags, isEnabled],
  )

  return { flags, isEnabled, setEnabled, canToggle, locationAllowed, envCeiling }
}