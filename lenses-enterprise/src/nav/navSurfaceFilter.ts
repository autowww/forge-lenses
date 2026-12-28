import { effectiveSurfaceEnabled, planStorySourceEnabled, readSurfaceFlags } from '../features/surfaceFlagsStorage'
import type { NavMode } from './workspaceLensCookie'
import type { SideNavEntry, TopSectionId } from './navPlacementTypes'

type TopNavItem = {
  id: TopSectionId
  label: string
  to: string
  lens: NavMode
}

export function surf(id: string): boolean {
  return effectiveSurfaceEnabled(id, readSurfaceFlags())
}

export function filterTopNavItems(items: TopNavItem[]): TopNavItem[] {
  return items
    .filter((item) => {
      if (item.id === 'today') return surf('plan_today')
      if (item.id === 'knowledge') return surf('knowledge_rail')
      if (item.id === 'sites') return surf('sites_rail')
      return item.id === 'home' || item.id === 'work' || item.id === 'projects' || item.id === 'deploy'
    })
}

export function filterLegacyTopNav(items: TopNavItem[]): TopNavItem[] {
  return items
    .filter((item) => {
      if (item.id === 'knowledge') return surf('knowledge_rail')
      if (item.id === 'publish') return surf('websites')
      return true
    })
}

/** Drop sidebar links for surfaces that are off (by path heuristic). */
export function filterSideNavBySurface(_section: TopSectionId, entries: SideNavEntry[]): SideNavEntry[] {
  return entries.filter((e) => {
    const to = e.to ?? ''
    if (!to) return true
    if (to.includes('tab=today') || to === '/today') return surf('plan_today')
    if (to === '/board' || to.includes('/timeline') || to === '/wbs' || to.includes('/plan/matrix') || to.includes('/roadmap')) {
      return surf('plan_extras')
    }
    if (to === '/plan' || to.includes('tab=plan')) return surf('plan_extras')
    if (to.includes('tab=story') || to.includes('tab=source')) return planStorySourceEnabled(readSurfaceFlags())
    if (to.startsWith('/board')) return surf('plan_extras')
    if (to === '/search') return surf('search')
    if (to === '/chat') return surf('chat')
    if (to.startsWith('/tutorials') || to.includes(STUDIO_DOCS_PATH)) return surf('tutorials')
    if (to.startsWith('/workspace-md')) return surf('workspace_md')
    if (to.startsWith('/knowledge/methodology')) return surf('methodology_bridge')
    if (to.startsWith('/knowledge/agentic-bridge')) return surf('agentic_bridge')
    if (to.startsWith('/blueprints/wizard')) return surf('blueprints_wizard')
    if (to.startsWith('/foundry')) return surf('foundry')
    if (to.startsWith('/websites') || to === '/blog') return surf('websites')
    if (to.startsWith('/doc-management')) return surf('doc_management')
    if (to === '/settings/features') return true
    if (to === '/plan?tab=spec-board' || to.includes('tab=spec-board')) return true
    return true
  })
}

const STUDIO_DOCS_PATH = '/view/docs'