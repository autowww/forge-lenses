import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { OptionalEntries } from './OptionalEntries'

const SECTIONS = [
  { id: 'models', label: 'Models', to: '/settings/models' },
  { id: 'fleet', label: 'Fleet', to: '/settings/fleet' },
  { id: 'features', label: 'Features', to: '/settings/features' },
  { id: 'setup', label: 'Setup', to: '/settings/setup' },
] as const

export type SettingsSection = (typeof SECTIONS)[number]['id']

export function SettingsLayout({
  section,
  children,
}: {
  section: SettingsSection
  children: ReactNode
}) {
  return (
    <>
      <nav aria-label="Settings sections">
        <ul>
          {SECTIONS.map((item) => (
            <li key={item.id}>
              <Link to={item.to} aria-current={item.id === section ? 'page' : undefined}>
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {children}
      {section === 'features' ? <OptionalEntries /> : null}
    </>
  )
}
