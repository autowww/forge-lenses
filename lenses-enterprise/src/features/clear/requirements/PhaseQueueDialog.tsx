import type { PhaseSummary, RequirementItem } from '../api/requirements'
import { Badge, stateTone } from '../ui/Badge'
import { Dialog } from '../ui/Dialog'
import { PHASE_CAPTIONS } from './flowModel'
import { RequirementAction } from './RequirementAction'
import '../styles/clear-requirements.css'

type PhaseQueueDialogProps = {
  phase: PhaseSummary | null
  items: RequirementItem[]
  showRepo?: boolean
  blockedBy?: string
  onInspect: (key: string) => void
  onClose: () => void
}

function queueTitle(label: string, count: number): string {
  const noun = count === 1 ? 'requirement' : 'requirements'
  return `${label} · ${count} ${noun}`
}

function epicMeta(item: RequirementItem, showRepo: boolean): string {
  if (showRepo) return `${item.epic_id} · ${item.repo}`
  return item.epic_id
}

function queueContents(
  phase: PhaseSummary,
  items: RequirementItem[],
  showRepo: boolean,
  blockedBy: string | undefined,
  onInspect: (key: string) => void,
) {
  if (items.length === 0) {
    return <p className="lc-queue__empty">No requirements in {phase.label} match this view.</p>
  }

  return (
    <ul className="lc-queue">
      {items.map((item) => (
        <li key={item.key} className="lc-queue__row" data-key={item.key}>
          <div className="lc-queue__main">
            <button type="button" className="lc-queue__title" onClick={() => onInspect(item.key)}>
              {item.title}
            </button>
            <span className="lc-queue__meta">{epicMeta(item, showRepo)}</span>
          </div>
          <Badge tone={stateTone(item.state)}>{item.state_label}</Badge>
          <div className="lc-queue__action">
            <RequirementAction item={item} blockedBy={blockedBy} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function PhaseQueueDialog({
  phase,
  items,
  showRepo = false,
  blockedBy,
  onInspect,
  onClose,
}: PhaseQueueDialogProps) {
  return (
    <Dialog
      open={phase !== null}
      onClose={onClose}
      title={phase === null ? '' : queueTitle(phase.label, items.length)}
      description={phase === null ? undefined : PHASE_CAPTIONS[phase.id]}
      size="wide"
    >
      {phase === null ? null : queueContents(phase, items, showRepo, blockedBy, onInspect)}
    </Dialog>
  )
}
