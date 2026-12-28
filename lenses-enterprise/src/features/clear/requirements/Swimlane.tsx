import type { PhaseSummary } from '../api/requirements'
import type { FlowLane } from './flowModel'
import { columnsFor } from './flowModel'
import { FlowCell } from './FlowCell'

type SwimlaneProps = {
  lane: FlowLane
  phases: PhaseSummary[]
  folded: boolean
  onToggle: (laneId: string) => void
  showRepo?: boolean
  blockedBy?: string
  onInspect: (key: string) => void
}

function requirementWord(count: number): string {
  if (count === 1) return 'requirement'
  return 'requirements'
}

export function Swimlane({
  lane,
  phases,
  folded,
  onToggle,
  showRepo = false,
  blockedBy,
  onInspect,
}: SwimlaneProps) {
  const { columns } = columnsFor(phases, lane.items)
  const count = lane.items.length

  return (
    <div className="lc-swimlane" data-lane={lane.id} role="group" aria-label={lane.label}>
      <div className="lc-lane-label">
        <button
          type="button"
          className="lc-lane-toggle"
          aria-expanded={!folded}
          onClick={() => onToggle(lane.id)}
        >
          <span className="lc-lane-toggle__name">{lane.label}</span>
          <span className="lc-lane-toggle__count">
            {count}
            {' '}
            <span className="lc-sr-only">{requirementWord(count)}</span>
          </span>
        </button>
      </div>
      {columns.map((column) => (
        <FlowCell
          key={column.phase.id}
          phase={column.phase}
          items={column.items}
          folded={folded}
          showRepo={showRepo}
          blockedBy={blockedBy}
          onInspect={onInspect}
        />
      ))}
    </div>
  )
}
