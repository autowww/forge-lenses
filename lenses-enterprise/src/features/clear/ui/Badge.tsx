import type { HTMLAttributes } from 'react'

export type BadgeTone = 'neutral' | 'amber' | 'blue' | 'green' | 'red' | 'purple'

const STATE_TONES: Record<string, BadgeTone> = {
  draft: 'neutral',
  planning: 'blue',
  awaiting_approval: 'amber',
  ready: 'blue',
  running: 'blue',
  blocked: 'red',
  in_review: 'purple',
  docs_stale: 'amber',
  release_ready: 'green',
  shipped: 'green',
  closed: 'neutral',
}

// eslint-disable-next-line react-refresh/only-export-components -- leaf requires stateTone beside Badge
export function stateTone(state: string): BadgeTone {
  return STATE_TONES[state] ?? 'neutral'
}

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: BadgeTone
}

export function Badge({ tone = 'neutral', className, ...rest }: BadgeProps) {
  const classes = ['lc-badge', `lc-badge--${tone}`]
  if (className) classes.push(className)
  return <span {...rest} className={classes.join(' ')} />
}
