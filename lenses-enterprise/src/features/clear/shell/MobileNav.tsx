import { Link, useLocation } from 'react-router-dom'
import { PRIMARY_DESTINATIONS, currentDestination } from './clearNav'
import { DestinationIcon } from './DestinationIcon'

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
