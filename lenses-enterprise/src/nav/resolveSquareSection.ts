import type { NavMode } from './workspaceLensCookie'
import type { TopSectionId } from './navPlacementTypes'
import { getNavMeta } from './routeMeta'

/** Square UI section resolution — maps legacy publish routes to deploy/sites. */
export function resolveSquareTopSection(
  pathname: string,
  search: string,
  mode: NavMode,
): TopSectionId {
  const p = pathname.replace(/\/+$/, '') || '/'
  const q = search.startsWith('?') ? search.slice(1) : search
  const tab = new URLSearchParams(q).get('tab')

  if (p === '/' || p.startsWith('/requirements')) return 'home'
  if (p === '/today' || (p === '/plan' && tab === 'today')) return 'today'
  if (p.startsWith('/agents') || p === '/settings/agent-runtime') return 'work'
  if (
    p.startsWith('/ship') ||
    p.startsWith('/environments') ||
    p.startsWith('/deploy') ||
    p.startsWith('/flows') ||
    p.startsWith('/rollouts')
  ) {
    return 'deploy'
  }
  if (p.startsWith('/websites')) return 'sites'
  if (
    p.startsWith('/repos') ||
    p.startsWith('/projects') ||
    p === '/overview/charts'
  ) {
    return 'projects'
  }
  if (
    p.startsWith('/tutorials') ||
    p.startsWith('/search') ||
    p.startsWith('/chat') ||
    p.startsWith('/knowledge') ||
    p.startsWith('/workspace-md') ||
    p.startsWith('/view/docs') ||
    p.startsWith('/blueprints/wizard')
  ) {
    return 'knowledge'
  }
  if (
    p.startsWith('/plan') ||
    p.startsWith('/board') ||
    p.startsWith('/timeline') ||
    p.startsWith('/wbs') ||
    p.startsWith('/roadmap')
  ) {
    return 'work'
  }
  if (
    p.startsWith('/settings') ||
    p.startsWith('/governance') ||
    p.startsWith('/foundry') ||
    p.startsWith('/labs') ||
    p.startsWith('/blog') ||
    p.startsWith('/doc-management') ||
    p.startsWith('/autonomy-maturity') ||
    p.startsWith('/feature-showcase') ||
    p.startsWith('/toolset')
  ) {
    return 'home'
  }

  const { groupId } = getNavMeta(pathname, search, mode)
  if (groupId === 'publish') {
    if (p.startsWith('/websites')) return 'sites'
    return 'deploy'
  }
  if (groupId === 'home' || groupId === 'work' || groupId === 'projects' || groupId === 'knowledge') {
    return groupId
  }
  return 'home'
}
