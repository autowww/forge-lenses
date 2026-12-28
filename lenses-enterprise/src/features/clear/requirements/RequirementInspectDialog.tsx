import { Link } from 'react-router-dom'
import { requirementPath, type PhaseSummary, type RequirementItem } from '../api/requirements'
import { Badge, stateTone } from '../ui/Badge'
import { Dialog } from '../ui/Dialog'
import { RequirementAction } from './RequirementAction'
import '../styles/clear-requirements.css'

type RequirementInspectDialogProps = {
  item: RequirementItem | null
  phases: PhaseSummary[]
  blockedBy?: string
  /** Where focus goes on close, when the control that opened this dialog will be gone by then. */
  returnFocusTo?: HTMLElement | null
  onClose: () => void
}

export function RequirementInspectDialog({
  item,
  phases,
  blockedBy,
  returnFocusTo = null,
  onClose,
}: RequirementInspectDialogProps) {
  return (
    <Dialog
      open={item !== null}
      onClose={onClose}
      returnFocusTo={returnFocusTo}
      title={item === null ? '' : item.title}
      footer={
        item === null ? undefined : (
          <Link to={requirementPath(item.key)} className="lc-button lc-button--primary">
            Open requirement
          </Link>
        )
      }
    >
      {item === null ? null : (
        <>
          <p className="lc-inspect-meta">
            <Badge tone={stateTone(item.state)}>{item.state_label}</Badge>
            <span>{item.epic_id}</span>
            <span>{item.repo}</span>
            <span>{item.agent === '' ? 'Unassigned' : item.agent}</span>
          </p>
          <ol className="lc-lifecycle lc-lifecycle--mini" aria-label="Lifecycle">
            {phases.map((phase) => {
              const current = phase.id === item.phase
              const className = current
                ? 'lc-lifecycle__step lc-lifecycle__step--current'
                : 'lc-lifecycle__step'
              return (
                <li
                  key={phase.id}
                  className={className}
                  data-phase={phase.id}
                  aria-current={current ? 'step' : undefined}
                >
                  {phase.label}
                </li>
              )
            })}
          </ol>
          <div className="lc-inspect-next">
            <h3 className="lc-inspect-next__title">Next step</h3>
            {item.next_action.id === 'none' ? (
              <p className="lc-inspect-next__none">{item.next_action.label}</p>
            ) : (
              <RequirementAction item={item} blockedBy={blockedBy} />
            )}
          </div>
        </>
      )}
    </Dialog>
  )
}
