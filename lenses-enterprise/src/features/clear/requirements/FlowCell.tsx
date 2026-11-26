import type { PhaseSummary, RequirementItem } from '../api/requirements'
import { RequirementCard } from './RequirementCard'

type FlowCellProps = {
  phase: PhaseSummary
  items: RequirementItem[]
  folded?: boolean
  showRepo?: boolean
  blockedBy?: string
  onInspect: (key: string) => void
}

function requirementWord(count: number): string {
  if (count === 1) return 'requirement'
  return 'requirements'
}

export function FlowCell({
  phase,
  items,
  folded = false,
  showRepo = false,
  blockedBy,
  onInspect,
}: FlowCellProps) {
  const empty = items.length === 0
  let className = 'lc-flow-cell'
  if (folded) className += ' lc-flow-cell--folded'
  if (empty) className += ' lc-flow-cell--empty'

  return (
    <div className={className} data-phase={phase.id} role="group" aria-label={phase.label}>
      {folded && !empty ? (
        <span className="lc-lane-summary">
          {items.length}
          {' '}
          <span className="lc-sr-only">{requirementWord(items.length)}</span>
        </span>
      ) : null}
      {empty ? <span className="lc-sr-only">No requirements in {phase.label}</span> : null}
      {!folded && !empty
        ? items.map((item) => (
            <RequirementCard
              key={item.key}
              item={item}
              showRepo={showRepo}
              blockedBy={blockedBy}
              onInspect={onInspect}
            />
          ))
        : null}
    </div>
  )
}
