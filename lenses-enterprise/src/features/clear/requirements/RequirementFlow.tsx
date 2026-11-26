import type { PhaseId, PhaseSummary, RequirementItem } from '../api/requirements'
import { columnsFor, PHASE_CAPTIONS } from './flowModel'
import { RequirementCard } from './RequirementCard'
import '../styles/clear-flow.css'

type RequirementFlowProps = {
  phases: PhaseSummary[]
  items: RequirementItem[]
  showRepo?: boolean
  blockedBy?: string
  onInspect: (key: string) => void
  onOpenPhase: (phase: PhaseId) => void
}

function countWord(count: number): string {
  if (count === 1) return ' requirement'
  return ' requirements'
}

function unplacedNotice(items: RequirementItem[]): string {
  const titles = items.map((item) => item.title).join(', ')
  if (items.length === 1) {
    return `1 requirement is in a phase this version of Studio does not show: ${titles}.`
  }
  return `${items.length} requirements are in a phase this version of Studio does not show: ${titles}.`
}

export function RequirementFlow({
  phases,
  items,
  showRepo = false,
  blockedBy,
  onInspect,
  onOpenPhase,
}: RequirementFlowProps) {
  const { columns, unplaced } = columnsFor(phases, items)

  return (
    <div className="lc-flow-scroll" role="region" aria-label="Requirements flow" tabIndex={0}>
      <div className="lc-flow-grid">
        <div className="lc-flow-head">
          {columns.map((column) => {
            const caption = PHASE_CAPTIONS[column.phase.id]
            return (
              <button
                key={column.phase.id}
                type="button"
                className="lc-phase-head"
                data-phase={column.phase.id}
                aria-haspopup="dialog"
                onClick={() => onOpenPhase(column.phase.id)}
              >
                <span className="lc-phase-head__label">{column.phase.label}</span>
                <span className="lc-phase-head__count">
                  {column.items.length}
                  {' '}
                  <span className="lc-sr-only">{countWord(column.items.length)}</span>
                </span>
                {caption ? <span className="lc-phase-head__caption">{caption}</span> : null}
              </button>
            )
          })}
        </div>
        <div className="lc-flow-row">
          {columns.map((column) => {
            const empty = column.items.length === 0
            return (
              <div
                key={column.phase.id}
                className={empty ? 'lc-flow-cell lc-flow-cell--empty' : 'lc-flow-cell'}
                data-phase={column.phase.id}
                role="group"
                aria-label={column.phase.label}
              >
                {empty ? (
                  <span className="lc-sr-only">No requirements in {column.phase.label}</span>
                ) : (
                  column.items.map((item) => (
                    <RequirementCard
                      key={item.key}
                      item={item}
                      showRepo={showRepo}
                      blockedBy={blockedBy}
                      onInspect={onInspect}
                    />
                  ))
                )}
              </div>
            )
          })}
        </div>
      </div>
      {unplaced.length > 0 ? (
        <p className="lc-flow-notice" role="status">
          {unplacedNotice(unplaced)}
        </p>
      ) : null}
    </div>
  )
}
