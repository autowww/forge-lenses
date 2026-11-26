import { defaultOptionalEnabled, OPTIONAL_SURFACES, SURFACE_STORAGE_KEY } from './surfaceCatalog'

export type SurfaceFlagMap = Record<string, boolean>

/** One shared empty map so callers can compare snapshots with `Object.is`. */
const EMPTY_SURFACE_FLAGS: SurfaceFlagMap = {}

/**
 * `useSyncExternalStore` re-renders forever when `getSnapshot` returns a new
 * object each call (React error #185). Cache by the raw storage string.
 */
let snapshotCache: { raw: string | null; value: SurfaceFlagMap } | null = null

function parseSurfaceFlags(raw: string | null): SurfaceFlagMap {
  if (!raw) return EMPTY_SURFACE_FLAGS
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return EMPTY_SURFACE_FLAGS
    const out: SurfaceFlagMap = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'boolean') out[k] = v
    }
    return Object.keys(out).length === 0 ? EMPTY_SURFACE_FLAGS : out
  } catch {
    return EMPTY_SURFACE_FLAGS
  }
}

export function readSurfaceFlags(): SurfaceFlagMap {
  if (typeof window === 'undefined') return EMPTY_SURFACE_FLAGS
  let raw: string | null
  try {
    raw = window.localStorage.getItem(SURFACE_STORAGE_KEY)
  } catch {
    raw = null
  }
  if (snapshotCache && snapshotCache.raw === raw) return snapshotCache.value
  const value = parseSurfaceFlags(raw)
  snapshotCache = { raw, value }
  return value
}

export function writeSurfaceFlags(flags: SurfaceFlagMap): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(SURFACE_STORAGE_KEY, JSON.stringify(flags))
}

export function isSurfaceFlagOn(id: string, flags: SurfaceFlagMap): boolean {
  if (id in flags) return Boolean(flags[id])
  return defaultOptionalEnabled(id)
}

export function effectiveSurfaceEnabled(id: string, flags: SurfaceFlagMap = readSurfaceFlags()): boolean {
  return isSurfaceFlagOn(id, flags)
}

export function mergeDefaultSurfaceFlags(flags: SurfaceFlagMap): SurfaceFlagMap {
  const out = { ...flags }
  for (const s of OPTIONAL_SURFACES) {
    if (!(s.id in out)) out[s.id] = defaultOptionalEnabled(s.id)
  }
  return out
}

/** Story/source tabs need plan_extras OR plan_story_source */
export function planStorySourceEnabled(flags: SurfaceFlagMap): boolean {
  return effectiveSurfaceEnabled('plan_story_source', flags) || effectiveSurfaceEnabled('plan_extras', flags)
}