import type { NavMode } from './workspaceLensCookie'
import type { TopSectionId } from './navPlacementTypes'
import { getNavMeta } from './routeMeta'
import { resolveSquareTopSection } from './resolveSquareSection'
import { squareUiEnabled } from '../util/experimentalFlags'

const VALID_IDS = new Set<TopSectionId>([
  'home',
  'today',
  'work',
  'projects',
  'knowledge',
  'deploy',
  'sites',
  'publish',
])

/** Active top-level section for top + left nav (aligned with `getNavMeta().groupId`). */
export function resolveTopSection(
  pathname: string,
  search: string,
  mode: NavMode,
): TopSectionId {
  if (squareUiEnabled()) {
    return resolveSquareTopSection(pathname, search, mode)
  }
  const { groupId } = getNavMeta(pathname, search, mode)
  return VALID_IDS.has(groupId as TopSectionId) ? (groupId as TopSectionId) : 'home'
}
