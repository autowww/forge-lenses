import type { PhaseSummary, RequirementItem } from '../api/requirements'
import { Badge, stateTone } from '../ui/Badge'
import { RequirementAction } from './RequirementAction'
import '../styles/clear-requirements.css'

type RequirementTableProps = {
  items: RequirementItem[]
  phases: PhaseSummary[]
  showRepo?: boolean
  blockedBy?: string
  onInspect: (key: string) => void
}

function phaseLabel(phases: PhaseSummary[], item: RequirementItem): string {
  const match = phases.find((phase) => phase.id === item.phase)
  if (match) return match.label
  return item.phase
}

function epicMeta(item: RequirementItem, showRepo: boolean): string {
  if (showRepo) return `${item.epic_id} · ${item.repo}`
  return item.epic_id
}

export function RequirementTable({
  items,
  phases,
  showRepo = false,
  blockedBy,
  onInspect,
}: RequirementTableProps) {
  if (items.length === 0) return null

  return (
    <div className="lc-table-wrap">
      <table className="lc-req-table">
        <caption className="lc-sr-only">Requirements</caption>
        <thead>
          <tr>
            <th scope="col">Requirement</th>
            <th scope="col">Phase</th>
            <th scope="col">Status</th>
            <th scope="col">Agent</th>
            <th scope="col">Next step</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.key} data-key={item.key} data-state={item.state}>
              <th scope="row" data-label="Requirement">
                <button
                  type="button"
                  className="lc-req-table__title"
                  aria-haspopup="dialog"
                  onClick={() => onInspect(item.key)}
                >
                  {item.title}
                </button>
                <span className="lc-req-table__meta">{epicMeta(item, showRepo)}</span>
              </th>
              <td data-label="Phase">{phaseLabel(phases, item)}</td>
              <td data-label="Status">
                <Badge tone={stateTone(item.state)}>{item.state_label}</Badge>
              </td>
              <td data-label="Agent">
                {item.agent !== '' ? (
                  item.agent
                ) : (
                  <span className="lc-req-table__none">Unassigned</span>
                )}
              </td>
              <td data-label="Next step">
                {item.next_action.id === 'none' ? (
                  <span className="lc-req-table__none">{item.next_action.label}</span>
                ) : (
                  <RequirementAction item={item} blockedBy={blockedBy} />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
