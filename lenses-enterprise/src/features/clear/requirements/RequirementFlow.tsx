import { useState } from 'react'
import type { PhaseId, PhaseSummary, RepoSummary, RequirementItem } from '../api/requirements'
import { columnsFor, lanesFor, PHASE_CAPTIONS, type FlowLane, type Grouping } from './flowModel'
import { FlowCell } from './FlowCell'
import { Swimlane } from './Swimlane'
import '../styles/clear-flow.css'

type RequirementFlowProps = {
  phases: PhaseSummary[]
  items: RequirementItem[]
  grouping?: Grouping
  repos?: RepoSummary[]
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

type LaneListProps = {
  lanes: FlowLane[]
  phases: PhaseSummary[]
  showRepo: boolean
  blockedBy?: string
  onInspect: (key: string) => void
}

function LaneList({ lanes, phases, showRepo, blockedBy, onInspect }: LaneListProps) {
  const [foldedIds, setFoldedIds] = useState<ReadonlySet<string>>(() => new Set())

  function toggleLane(laneId: string) {
    setFoldedIds((current) => {
      const next = new Set(current)
      if (next.has(laneId)) {
        next.delete(laneId)
      } else {
        next.add(laneId)
      }
      return next
    })
  }

  return (
    <>
      {lanes.map((lane) => (
        <Swimlane
          key={lane.id}
          lane={lane}
          phases={phases}
          folded={foldedIds.has(lane.id)}
          onToggle={toggleLane}
          showRepo={showRepo}
          blockedBy={blockedBy}
          onInspect={onInspect}
        />
      ))}
    </>
  )
}

export function RequirementFlow({
  phases,
  items,
  grouping = 'none',
  repos = [],
  showRepo = false,
  blockedBy,
  onInspect,
  onOpenPhase,
}: RequirementFlowProps) {
  const { columns, unplaced } = columnsFor(phases, items)
  const phaseIds = new Set(phases.map((phase) => phase.id))
  const placed = items.filter((item) => phaseIds.has(item.phase))
  const lanes = grouping === 'none' ? [] : lanesFor(grouping, repos, placed)
  const gridClass = grouping === 'none' ? 'lc-flow-grid' : 'lc-flow-grid lc-flow-grid--lanes'

  return (
    <div className="lc-flow-scroll" role="region" aria-label="Requirements flow" tabIndex={0}>
      <p className="lc-flow-pan-hint">Swipe sideways to see the later phases.</p>
      <div className={gridClass}>
        <div className="lc-flow-head">
          {grouping === 'none' ? null : <div className="lc-flow-corner" aria-hidden="true" />}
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
        {grouping === 'none' ? (
          <div className="lc-flow-row">
            {columns.map((column) => (
              <FlowCell
                key={column.phase.id}
                phase={column.phase}
                items={column.items}
                showRepo={showRepo}
                blockedBy={blockedBy}
                onInspect={onInspect}
              />
            ))}
          </div>
        ) : (
          <LaneList
            key={grouping}
            lanes={lanes}
            phases={phases}
            showRepo={showRepo}
            blockedBy={blockedBy}
            onInspect={onInspect}
          />
        )}
      </div>
      {unplaced.length > 0 ? (
        <p className="lc-flow-notice" role="status">
          {unplacedNotice(unplaced)}
        </p>
      ) : null}
    </div>
  )
}
