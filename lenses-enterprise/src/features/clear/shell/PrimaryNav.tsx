import { Link, useLocation } from 'react-router-dom'
import {
  PRIMARY_DESTINATIONS,
  SETTINGS_DESTINATION,
  currentDestination,
  type ClearDestination,
} from './clearNav'

function iconPath(id: ClearDestination['id']): string {
  switch (id) {
    case 'requirements':
      return 'M8 3.5h8v17H8zM10 8h4M10 12h4M10 16h2'
    case 'agents':
      return 'M12 12.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6.5 20c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5'
    case 'repos':
      return 'M4 8h16v12H4zM4 8l8-4 8 4'
    case 'ship':
      return 'M3 14.5h18M5.5 14.5l1.8 5h9.4l1.8-5M12 3.5v11'
    case 'settings':
      return 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21'
  }
}

function DestinationIcon({ id }: { id: ClearDestination['id'] }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d={iconPath(id)} />
    </svg>
  )
}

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
