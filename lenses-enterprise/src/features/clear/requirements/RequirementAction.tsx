import { useId } from 'react'
import { Link } from 'react-router-dom'
import { requirementPath, type RequirementItem } from '../api/requirements'

type RequirementActionProps = {
  item: RequirementItem
  blockedBy?: string
}

function actionClassName(item: RequirementItem): string {
  const classes = ['lc-button', 'lc-button--compact']
  if (item.next_action.enabled) {
    if (item.needs_you) classes.push('lc-button--primary')
  } else {
    classes.push('lc-button--quiet')
  }
  classes.push('lc-card-action')
  return classes.join(' ')
}

export function RequirementAction({ item, blockedBy }: RequirementActionProps) {
  const reasonId = useId()
  const action = item.next_action
  if (action.id === 'none') return null

  if (blockedBy) {
    return (
      <button
        type="button"
        disabled
        className="lc-button lc-button--compact lc-card-action"
        aria-describedby={blockedBy}
        data-action={action.id}
      >
        {action.label}
      </button>
    )
  }

  const described = !action.enabled && action.blocked_reason !== ''

  return (
    <>
      <Link
        to={requirementPath(item.key, action.section)}
        className={actionClassName(item)}
        data-action={action.id}
        data-enabled={action.enabled ? 'true' : 'false'}
        aria-describedby={described ? reasonId : undefined}
      >
        {action.label}
      </Link>
      {described ? (
        <p id={reasonId} className="lc-card-reason">
          {action.blocked_reason}
        </p>
      ) : null}
    </>
  )
}
