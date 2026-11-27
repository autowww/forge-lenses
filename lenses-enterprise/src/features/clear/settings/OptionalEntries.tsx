import { Link } from 'react-router-dom'
import { OPTIONAL_SURFACES } from '../../surfaceCatalog'
import { useSurfaceFlags } from '../../useSurfaceFlags'
import { optionalEntries } from './optionalEntries'

export function OptionalEntries() {
  const { isEnabled } = useSurfaceFlags()
  const enabled = new Set<string>()
  for (const surface of OPTIONAL_SURFACES) {
    if (isEnabled(surface.id)) enabled.add(surface.id)
  }
  const entries = optionalEntries(enabled)

  return (
    <nav aria-label="Optional modules">
      {entries.length === 0 ? (
        <p>No optional modules are turned on.</p>
      ) : (
        <ul>
          {entries.map((entry) => (
            <li key={entry.id}>
              <Link to={entry.to}>{entry.label}</Link>
            </li>
          ))}
        </ul>
      )}
    </nav>
  )
}
