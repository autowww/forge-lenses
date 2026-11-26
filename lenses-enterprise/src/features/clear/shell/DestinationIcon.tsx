import type { ClearDestination } from './clearNav'

const ICON_PATHS: Record<ClearDestination['id'], string> = {
  requirements: 'M8 3.5h8v17H8zM10 8h4M10 12h4M10 16h2',
  agents: 'M12 12.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6.5 20c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5',
  repos: 'M4 8h16v12H4zM4 8l8-4 8 4',
  ship: 'M3 14.5h18M5.5 14.5l1.8 5h9.4l1.8-5M12 3.5v11',
  settings: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21',
}

/** Decorative icon for a destination. The link's text or label carries the name. */
export function DestinationIcon({ id }: { id: ClearDestination['id'] }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d={ICON_PATHS[id]} />
    </svg>
  )
}
