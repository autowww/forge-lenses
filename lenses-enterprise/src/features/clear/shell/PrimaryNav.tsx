import { Link, useLocation } from 'react-router-dom'
import {
  PRIMARY_DESTINATIONS,
  SETTINGS_DESTINATION,
  currentDestination,
  type ClearDestination,
} from './clearNav'
import { DestinationIcon } from './DestinationIcon'

function DestinationLink({ destination, current }: { destination: ClearDestination; current: boolean }) {
  return (
    <Link
      to={destination.to}
      className={current ? 'lc-nav__link lc-nav__link--current' : 'lc-nav__link'}
      aria-current={current ? 'page' : undefined}
    >
      <DestinationIcon id={destination.id} />
      {destination.label}
    </Link>
  )
}

export function PrimaryNav() {
  const { pathname } = useLocation()
  const current = currentDestination(pathname)
  return (
    <nav className="lc-sidebar" aria-label="Primary">
      <Link className="lc-brand" to="/requirements">
        Forge Studio
      </Link>
      <ul className="lc-nav">
        {PRIMARY_DESTINATIONS.map((destination) => (
          <li key={destination.id}>
            <DestinationLink destination={destination} current={current?.id === destination.id} />
          </li>
        ))}
      </ul>
      <div className="lc-nav__bottom">
        <DestinationLink destination={SETTINGS_DESTINATION} current={current?.id === SETTINGS_DESTINATION.id} />
      </div>
    </nav>
  )
}
