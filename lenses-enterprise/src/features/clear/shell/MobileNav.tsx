import { Link, useLocation } from 'react-router-dom'
import { PRIMARY_DESTINATIONS, currentDestination } from './clearNav'

type PrimaryId = (typeof PRIMARY_DESTINATIONS)[number]['id']

function iconPath(id: PrimaryId): string {
  switch (id) {
    case 'requirements':
      return 'M8 3.5h8v17H8zM10 8h4M10 12h4M10 16h2'
    case 'agents':
      return 'M12 12.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6.5 20c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5'
    case 'repos':
      return 'M4 8h16v12H4zM4 8l8-4 8 4'
    case 'ship':
      return 'M3 14.5h18M5.5 14.5l1.8 5h9.4l1.8-5M12 3.5v11'
  }
}

function DestinationIcon({ id }: { id: PrimaryId }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d={iconPath(id)} />
    </svg>
  )
}

export function MobileNav() {
  const { pathname } = useLocation()
  const current = currentDestination(pathname)
  return (
    <nav className="lc-mobile-nav" aria-label="Primary" data-testid="clear-mobile-nav">
      {PRIMARY_DESTINATIONS.map((destination) => {
        const isCurrent = current?.id === destination.id
        const className = isCurrent
          ? 'lc-mobile-nav__link lc-mobile-nav__link--current'
          : 'lc-mobile-nav__link'
        return (
          <Link
            key={destination.id}
            to={destination.to}
            className={className}
            aria-current={isCurrent ? 'page' : undefined}
          >
            <DestinationIcon id={destination.id} />
            {destination.label}
          </Link>
        )
      })}
    </nav>
  )
}
