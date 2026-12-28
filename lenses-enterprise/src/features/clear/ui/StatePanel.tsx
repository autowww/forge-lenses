import type { ReactNode } from 'react'

export type StatePanelProps = {
  variant: 'loading' | 'empty' | 'error' | 'stale'
  title: string
  description?: string
  action?: ReactNode
  headingLevel?: 2 | 3
}

export function StatePanel({
  variant,
  title,
  description,
  action,
  headingLevel = 2,
}: StatePanelProps) {
  const role = variant === 'error' ? 'alert' : variant === 'loading' || variant === 'stale' ? 'status' : undefined

  return (
    <div
      className={`lc-state lc-state--${variant}`}
      role={role}
      aria-busy={variant === 'loading' ? true : undefined}
    >
      {variant === 'loading' ? <span className="lc-spinner" aria-hidden="true" /> : null}
      {headingLevel === 3 ? (
        <h3 className="lc-state__title">{title}</h3>
      ) : (
        <h2 className="lc-state__title">{title}</h2>
      )}
      {description != null ? <p className="lc-state__description">{description}</p> : null}
      {action != null ? <div className="lc-state__action">{action}</div> : null}
    </div>
  )
}
