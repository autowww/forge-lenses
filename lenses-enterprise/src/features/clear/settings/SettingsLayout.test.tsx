import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { PRIMARY_DESTINATIONS } from '../shell/clearNav'
import { SURFACE_STORAGE_KEY } from '../../surfaceCatalog'
import { writeSurfaceFlags } from '../../surfaceFlagsStorage'
import { SettingsLayout } from './SettingsLayout'

const testDir = dirname(fileURLToPath(import.meta.url))

describe('SettingsLayout', () => {
  beforeEach(() => {
    localStorage.removeItem(SURFACE_STORAGE_KEY)
  })

  it('test_the_nav_marks_the_current_section', () => {
    render(
      <MemoryRouter initialEntries={['/settings/setup']}>
        <SettingsLayout section="setup">
          <p>Setup body</p>
        </SettingsLayout>
      </MemoryRouter>,
    )

    const nav = screen.getByRole('navigation', { name: 'Settings sections' })
    const links = within(nav).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Models', 'Fleet', 'Features', 'Setup'])

    const models = within(nav).getByRole('link', { name: 'Models' })
    const fleet = within(nav).getByRole('link', { name: 'Fleet' })
    const features = within(nav).getByRole('link', { name: 'Features' })
    const setup = within(nav).getByRole('link', { name: 'Setup' })

    expect(models).toHaveAttribute('href', '/settings/models')
    expect(fleet).toHaveAttribute('href', '/settings/fleet')
    expect(features).toHaveAttribute('href', '/settings/features')
    expect(setup).toHaveAttribute('href', '/settings/setup')

    expect(setup).toHaveAttribute('aria-current', 'page')
    expect(models).not.toHaveAttribute('aria-current')
    expect(fleet).not.toHaveAttribute('aria-current')
    expect(features).not.toHaveAttribute('aria-current')

    expect(screen.getByText('Setup body')).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
  })

  it('test_models_and_llm_use_the_models_section', () => {
    const source = readFileSync(join(testDir, '../../../App.tsx'), 'utf-8')

    expect(source).toMatch(
      /<Route\s+path="settings\/models"\s+element=\{lensesClearUiEnabled\(\)\s*\?\s*<SettingsLayout\s+section="models">\s*<LlmSettingsPage\s*\/>\s*<\/SettingsLayout>\s*:\s*<LlmSettingsPage\s*\/>\s*\}\s*\/>/,
    )
    expect(source).toMatch(
      /<Route\s+path="settings\/llm"\s+element=\{lensesClearUiEnabled\(\)\s*\?\s*<SettingsLayout\s+section="models">\s*<LlmSettingsPage\s*\/>\s*<\/SettingsLayout>\s*:\s*<LlmSettingsPage\s*\/>\s*\}\s*\/>/,
    )
    expect(source).toMatch(
      /<Route\s+path="settings\/fleet"\s+element=\{lensesClearUiEnabled\(\)\s*\?\s*<SettingsLayout\s+section="fleet">\s*<FleetSettingsPage\s*\/>\s*<\/SettingsLayout>\s*:\s*<FleetSettingsPage\s*\/>\s*\}\s*\/>/,
    )
    expect(source).toMatch(
      /<Route\s+path="settings\/features"\s+element=\{lensesClearUiEnabled\(\)\s*\?\s*<SettingsLayout\s+section="features">\s*<SurfaceFeaturesSettingsPage\s*\/>\s*<\/SettingsLayout>\s*:\s*<SurfaceFeaturesSettingsPage\s*\/>\s*\}\s*\/>/,
    )
    expect(source).toMatch(
      /<Route\s+path="settings\/setup"\s+element=\{lensesClearUiEnabled\(\)\s*\?\s*<SettingsLayout\s+section="setup">\s*<SetupPage\s*\/>\s*<\/SettingsLayout>\s*:\s*<SetupPage\s*\/>\s*\}\s*\/>/,
    )
  })

  it('test_optional_modules_appear_only_when_enabled', () => {
    localStorage.removeItem(SURFACE_STORAGE_KEY)
    render(
      <MemoryRouter>
        <SettingsLayout section="features">
          <p>Features body</p>
        </SettingsLayout>
      </MemoryRouter>,
    )

    const optional = screen.getByRole('navigation', { name: 'Optional modules' })
    expect(optional).toHaveTextContent('No optional modules are turned on.')
    expect(within(optional).queryAllByRole('link')).toHaveLength(0)

    writeSurfaceFlags({ ux_insights: true })
    cleanup()
    render(
      <MemoryRouter>
        <SettingsLayout section="features">
          <p>Features body</p>
        </SettingsLayout>
      </MemoryRouter>,
    )

    const enabled = screen.getByRole('navigation', { name: 'Optional modules' })
    const insights = within(enabled).getByRole('link', { name: 'UX insights' })
    expect(insights).toHaveAttribute('href', '/settings/ux-insights')
    expect(within(enabled).queryByRole('link', { name: 'Foundry' })).toBeNull()

    cleanup()
    render(
      <MemoryRouter>
        <SettingsLayout section="setup">
          <p>Setup body</p>
        </SettingsLayout>
      </MemoryRouter>,
    )
    expect(screen.queryByText('No optional modules are turned on.')).toBeNull()
  })

  it('test_the_primary_nav_does_not_list_optional_modules', () => {
    expect(PRIMARY_DESTINATIONS.map((item) => item.label)).toEqual([
      'Requirements',
      'Agents',
      'Repos',
      'Ship',
    ])

    render(
      <MemoryRouter>
        <SettingsLayout section="features">
          <p>Features body</p>
        </SettingsLayout>
      </MemoryRouter>,
    )

    const nav = screen.getByRole('navigation', { name: 'Settings sections' })
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Models',
      'Fleet',
      'Features',
      'Setup',
    ])
  })
})
