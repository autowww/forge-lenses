import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

type Props = {
  eyebrow: string
  title?: ReactNode
  subtitle?: string
  tag?: string
  tagTone?: 'ok' | 'warn' | 'risk'
  valueClass?: string
  barPct?: number
  barColor?: string
  to?: string
  onClick?: () => void
  children?: ReactNode
}

export function SquareTile({
  eyebrow,
  title,
  subtitle,
  tag,
  tagTone,
  valueClass,
  barPct,
  barColor,
  to,
  onClick,
  children,
}: Props) {
  const inner = (
    <>
      <div className="le-sq-tile__row">
        <span className="le-sq-tile__ey">{eyebrow}</span>
        {tag ? (
          <span
            className={`le-sq-tag${tagTone === 'warn' ? ' le-sq-tag--warn' : ''}${tagTone === 'risk' ? ' le-sq-tag--risk' : ''}`}
          >
            {tag}
          </span>
        ) : null}
      </div>
      {title != null ? <div className={`le-sq-tile__val${valueClass ? ` ${valueClass}` : ''}`}>{title}</div> : null}
      {subtitle ? <div className="le-sq-tile__sub">{subtitle}</div> : null}
      {barPct != null ? (
        <div className="le-sq-tile__bar">
          <i style={{ width: `${Math.min(100, barPct)}%`, background: barColor }} />
        </div>
      ) : null}
      {children}
    </>
  )

  if (to) {
    return (
      <Link to={to} className="le-sq-tile le-sq-tile--link">
        {inner}
      </Link>
    )
  }

  return (
    <button type="button" className="le-sq-tile" onClick={onClick}>
      {inner}
    </button>
  )
}
