import { NavLink } from 'react-router-dom'
import { useNavigationMode } from '../../nav/useNavigationMode'
import { lensesRibbonNavEnabled } from '../../util/lensesStudioFlags'
import { recordStudioCommandInvoked } from '../../telemetry/studioTelemetry'
import { resolveStudioRibbon } from './resolveStudioRibbon'
import type { ResolvedRibbonCommand } from './types'

const RIBBON_COLLAPSED_KEY = 'lenses.studio.ribbonCollapsed'

function readCollapsed(): boolean {
  if (typeof window === 'undefined') return false
  return window.localStorage.getItem(RIBBON_COLLAPSED_KEY) === '1'
}

function persistCollapsed(collapsed: boolean) {
  window.localStorage.setItem(RIBBON_COLLAPSED_KEY, collapsed ? '1' : '0')
}

function RibbonCommandButton({ cmd }: { cmd: ResolvedRibbonCommand }) {
  const inner = (
    <>
      <span className="le-ribbon-v2__cmd-icon" aria-hidden="true">
        {cmd.icon ?? '•'}
      </span>
      <span className="le-ribbon-v2__cmd-label">{cmd.label}</span>
    </>
  )
  if (cmd.kind === 'route' && cmd.href) {
    return (
      <NavLink
        to={cmd.href}
        className={({ isActive }) =>
          `le-ribbon-v2__cmd${isActive || cmd.selected ? ' le-ribbon-v2__cmd--active' : ''}${cmd.disabled ? ' le-ribbon-v2__cmd--disabled' : ''}`
        }
        data-command-id={cmd.id}
        data-testid={cmd.testId}
        aria-disabled={cmd.disabled || undefined}
        title={cmd.disabledReason}
        onClick={() => recordStudioCommandInvoked(cmd.id, 'ribbon')}
      >
        {inner}
      </NavLink>
    )
  }
  return (
    <button type="button" className="le-ribbon-v2__cmd" disabled data-command-id={cmd.id} data-testid={cmd.testId}>
      {inner}
    </button>
  )
}

export type StudioCommandRibbonProps = {
  pathname: string
  search: string
}

export function StudioCommandRibbon({ pathname, search }: StudioCommandRibbonProps) {
  const { mode } = useNavigationMode()
  if (!lensesRibbonNavEnabled()) return null

  const collapsed = readCollapsed()
  const model = resolveStudioRibbon(pathname, search, mode, collapsed)

  return (
    <div
      className={`le-ribbon-v2${collapsed ? ' le-ribbon-v2--collapsed' : ''}`}
      data-testid="studio-ribbon"
      role="region"
      aria-label={`Commands for ${model.mode}`}
    >
      {!collapsed ? (
        <div className="le-ribbon-v2__panel">
          {model.groups.map((g) => (
            <div key={g.id} className="le-ribbon-v2__group" role="toolbar" aria-label={g.label}>
              <span className="le-ribbon-v2__group-label">{g.label}</span>
              <div className="le-ribbon-v2__cmds">
                {g.commands.map((cmd) => (
                  <RibbonCommandButton key={cmd.id} cmd={cmd} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}
      <button
        type="button"
        className="le-ribbon-v2__collapse"
        aria-expanded={!collapsed}
        onClick={() => {
          persistCollapsed(!collapsed)
          window.dispatchEvent(new Event('lenses-ribbon-collapse'))
        }}
      >
        {collapsed ? 'Expand ribbon' : 'Collapse ribbon'}
      </button>
    </div>
  )
}
