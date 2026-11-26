export type StudioCommandKind = 'route' | 'action' | 'toggle' | 'menu'

export type ResolvedRibbonCommand = {
  id: string
  label: string
  icon?: string
  kind: StudioCommandKind
  href?: string
  selected?: boolean
  disabled?: boolean
  disabledReason?: string
  busy?: boolean
  shortcut?: string
  priority: number
  telemetryId: string
  testId: string
  preservePlanningScope?: boolean
}

export type ResolvedRibbonGroup = {
  id: string
  label: string
  commands: ResolvedRibbonCommand[]
  priority: number
}

export type ResolvedRibbonModel = {
  mode: string
  groups: ResolvedRibbonGroup[]
  collapsed: boolean
}
