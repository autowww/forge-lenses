import { useId } from 'react'
import type { RequirementItem } from '../api/requirements'
import { Badge, stateTone } from '../ui/Badge'
import { cardTone } from './flowModel'
import { RequirementAction } from './RequirementAction'

type RequirementCardProps = {
  item: RequirementItem
  showRepo?: boolean
  blockedBy?: string
  onInspect: (key: string) => void
}

export function RequirementCard({ item, showRepo = false, blockedBy, onInspect }: RequirementCardProps) {
  const titleId = useId()
  const tone = cardTone(item)

  return (
    <article
      className={`lc-flow-card lc-flow-card--${tone}`}
      data-key={item.key}
      data-state={item.state}
      aria-labelledby={titleId}
    >
      <p className="lc-flow-card__meta">
        <span>{item.epic_id}</span>
        {showRepo ? <span className="lc-flow-card__repo">{item.repo}</span> : null}
      </p>
      <h3 className="lc-flow-card__title" id={titleId}>
        <button type="button" aria-haspopup="dialog" onClick={() => onInspect(item.key)}>
          {item.title}
        </button>
      </h3>
      <p className="lc-flow-card__status">
        <Badge tone={stateTone(item.state)}>{item.state_label}</Badge>
        {item.agent !== '' ? <span className="lc-flow-card__agent">{item.agent}</span> : null}
      </p>
      <RequirementAction item={item} blockedBy={blockedBy} />
    </article>
  )
}
