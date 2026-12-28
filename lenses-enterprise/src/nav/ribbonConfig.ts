/**
 * Ribbon navigation config — declarative Office-style groups per Studio section.
 * Phase 1 scaffold; wire into Layout when LENSES_RIBBON_NAV=1.
 */
import { lensesRibbonNavEnabled } from '../util/lensesStudioFlags'
import type { TopSectionId } from './navPlacementTypes'

export type RibbonCommandKind = 'navigate' | 'action' | 'toggle' | 'menu'

export type RibbonCommand = {
  id: string
  label: string
  kind: RibbonCommandKind
  to?: string
  icon?: string
  shortcut?: string
  disabled?: boolean
}

export type RibbonGroup = {
  id: string
  label: string
  commands: RibbonCommand[]
}

export type RibbonTab = {
  id: TopSectionId | 'view' | 'help'
  label: string
  groups: RibbonGroup[]
}

/** Maps route pathname to active ribbon tab id. */
export function resolveRibbonTab(pathname: string, search: string): RibbonTab['id'] {
  const p = pathname.replace(/\/+$/, '') || '/'
  if (p.startsWith('/settings') || p.startsWith('/governance')) return 'help'
  if (p.startsWith('/plan') || p === '/board' || p === '/timeline' || p.startsWith('/wbs')) return 'work'
  if (p.startsWith('/projects')) return 'projects'
  if (
    p.startsWith('/tutorials') ||
    p.startsWith('/knowledge') ||
    p.startsWith('/workspace-md') ||
    p.startsWith('/foundry')
  ) {
    return 'knowledge'
  }
  if (
    p.startsWith('/websites') ||
    p.startsWith('/blog') ||
    p.startsWith('/doc-management') ||
    p.startsWith('/deploy')
  ) {
    return 'publish'
  }
  if (p === '/' || p === '/search' || p === '/chat') return 'home'
  void search
  return 'home'
}

/** Initial ribbon tabs — design pass will refine groups/commands. */
export const ribbonTabs: RibbonTab[] = [
  {
    id: 'home',
    label: 'Home',
    groups: [
      {
        id: 'navigate',
        label: 'Navigate',
        commands: [
          { id: 'home.overview', label: 'Overview', kind: 'navigate', to: '/' },
          { id: 'home.today', label: 'Today', kind: 'navigate', to: '/plan?tab=today' },
          { id: 'home.boards', label: 'Boards', kind: 'navigate', to: '/board' },
        ],
      },
    ],
  },
  {
    id: 'work',
    label: 'Work',
    groups: [
      {
        id: 'plan',
        label: 'Plan',
        commands: [
          { id: 'work.plan', label: 'Summary', kind: 'navigate', to: '/plan' },
          { id: 'work.today', label: 'Today', kind: 'navigate', to: '/plan?tab=today' },
          { id: 'work.story', label: 'Story', kind: 'navigate', to: '/plan?tab=story' },
        ],
      },
      {
        id: 'execute',
        label: 'Execute',
        commands: [
          { id: 'work.boards', label: 'Boards', kind: 'navigate', to: '/board' },
          { id: 'work.timeline', label: 'Timeline', kind: 'navigate', to: '/timeline' },
        ],
      },
      {
        id: 'analyze',
        label: 'Analyze',
        commands: [
          { id: 'work.matrix', label: 'Matrix', kind: 'navigate', to: '/plan/matrix' },
        ],
      },
    ],
  },
  {
    id: 'projects',
    label: 'Project',
    groups: [
      {
        id: 'scope',
        label: 'Scope',
        commands: [{ id: 'projects.index', label: 'All projects', kind: 'navigate', to: '/projects' }],
      },
    ],
  },
  {
    id: 'knowledge',
    label: 'Knowledge',
    groups: [
      {
        id: 'learn',
        label: 'Learn',
        commands: [
          { id: 'knowledge.tutorials', label: 'Tutorials', kind: 'navigate', to: '/tutorials' },
        ],
      },
    ],
  },
  {
    id: 'publish',
    label: 'Publish',
    groups: [
      {
        id: 'sites',
        label: 'Sites',
        commands: [
          { id: 'publish.websites', label: 'Sites', kind: 'navigate', to: '/websites' },
          { id: 'publish.docmgmt', label: 'Doc management', kind: 'navigate', to: '/doc-management' },
        ],
      },
    ],
  },
  {
    id: 'view',
    label: 'View',
    groups: [
      {
        id: 'layout',
        label: 'Layout',
        commands: [
          { id: 'view.copilot', label: 'Copilot rail', kind: 'toggle' },
          { id: 'view.evidence', label: 'Evidence rail', kind: 'toggle' },
        ],
      },
    ],
  },
  {
    id: 'help',
    label: 'Help',
    groups: [
      {
        id: 'setup',
        label: 'Setup',
        commands: [
          { id: 'help.llm', label: 'AI Setup', kind: 'navigate', to: '/settings/llm' },
          { id: 'help.fleet', label: 'Fleet', kind: 'navigate', to: '/settings/fleet' },
          { id: 'help.ux', label: 'UX diagnostics', kind: 'navigate', to: '/settings/ux-insights' },
        ],
      },
    ],
  },
]

export function ribbonNavEnabled(): boolean {
  return lensesRibbonNavEnabled()
}
