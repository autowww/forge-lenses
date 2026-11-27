import { OPTIONAL_SURFACES } from '../../surfaceCatalog'

export type OptionalEntry = {
  id: string
  label: string
  to: string
}

export function optionalEntries(enabled: ReadonlySet<string>): OptionalEntry[] {
  const entries: OptionalEntry[] = []
  for (const surface of OPTIONAL_SURFACES) {
    if (!enabled.has(surface.id)) continue
    const prefix = surface.routePrefixes[0]
    if (typeof prefix !== 'string' || prefix.length === 0) continue
    entries.push({ id: surface.id, label: surface.label, to: prefix })
  }
  entries.sort((a, b) => a.label.localeCompare(b.label))
  return entries
}
