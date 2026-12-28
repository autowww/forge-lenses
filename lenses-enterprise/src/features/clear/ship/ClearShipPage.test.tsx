import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/http')>()
  return {
    ...actual,
    apiGetJson: vi.fn(),
  }
})

vi.mock('../api/requirements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/requirements')>()
  return {
    ...actual,
    fetchRequirements: vi.fn(),
  }
})

import { apiGetJson } from '../../../api/http'
import { fetchRequirements } from '../api/requirements'
import { ClearShipPage } from './ClearShipPage'

const testDir = dirname(fileURLToPath(import.meta.url))
const apiGetJsonMock = vi.mocked(apiGetJson)
const fetchRequirementsMock = vi.mocked(fetchRequirements)

const releaseAndPlan = {
  requirements: [
    {
      key: 'alpha:M1E9',
      phase: 'release',
      title: 'Publish the audit',
      repo: 'alpha',
      wbs_rel: 'alpha/docs/requirements/WBS.md',
    },
    {
      key: 'alpha:M1E1',
      phase: 'plan',
    },
  ],
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="ship/:panel" element={<ClearShipPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  apiGetJsonMock.mockReset()
  fetchRequirementsMock.mockReset()
})

describe('ClearShipPage', () => {
  it('test_the_environments_panel_lists_cards', async () => {
    apiGetJsonMock.mockResolvedValue({
      ok: true,
      environments: [{ id: 'dev', status: 'running', host: 'https://example.invalid' }],
    })

    renderAt('/ship/environments')

    expect(await screen.findByRole('heading', { level: 2, name: 'dev' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Ship' })).toBeTruthy()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    const environments = within(screen.getByRole('navigation', { name: 'Ship sections' })).getByRole(
      'link',
      { name: 'Environments' },
    )
    expect(environments).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { level: 2, name: 'dev' })).toBeTruthy()
    expect(screen.getByText('running')).toBeTruthy()
    expect(document.body.textContent ?? '').not.toContain('example.invalid')
    expect(apiGetJsonMock).toHaveBeenCalledTimes(1)
    expect(apiGetJsonMock).toHaveBeenCalledWith('/api/environments', expect.anything())
  })

  it('test_a_disabled_feature_is_stated', async () => {
    apiGetJsonMock.mockResolvedValue({ ok: false, feature_disabled: true })

    renderAt('/ship/environments')

    expect(await screen.findByText('Environments are turned off for this workspace.')).toBeTruthy()
  })

  it('test_pipeline_and_flows_have_their_own_routes', async () => {
    fetchRequirementsMock.mockResolvedValue({ requirements: [] } as never)

    renderAt('/ship/pipeline')

    expect(await screen.findByText('No requirement is in the pipeline.')).toBeTruthy()

    cleanup()
    apiGetJsonMock.mockResolvedValue({ ok: true, flows: [] })
    renderAt('/ship/flows')

    expect(await screen.findByText('No flows.')).toBeTruthy()
  })

  it('test_the_flows_panel_lists_a_flow', async () => {
    apiGetJsonMock.mockResolvedValue({
      ok: true,
      flows: [{ id: 'roll', name: 'Roll out', path: '/secret/flow.json' }],
    })

    renderAt('/ship/flows')

    expect(await screen.findByRole('heading', { level: 2, name: 'roll' })).toBeTruthy()
    expect(screen.getByText('Roll out')).toBeTruthy()
    expect(document.body.textContent ?? '').not.toContain('/secret')
    expect(screen.getByRole('heading', { level: 1, name: 'Ship' })).toBeTruthy()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('test_unconfigured_flows_are_stated', async () => {
    apiGetJsonMock.mockResolvedValue({ ok: false, error: 'fleet_not_configured' })

    renderAt('/ship/flows')

    expect(await screen.findByText('Flows are not configured for this workspace.')).toBeTruthy()
  })

  it('test_a_pipeline_row_names_its_requirement', async () => {
    fetchRequirementsMock.mockResolvedValue(releaseAndPlan as never)

    renderAt('/ship/pipeline')

    const link = await screen.findByRole('link', { name: 'Publish the audit' })
    expect(link).toHaveAttribute('href', '/requirements/alpha%3AM1E9')
    expect(screen.getByText('alpha:M1E9')).toBeTruthy()
    expect(screen.getByText('alpha')).toBeTruthy()
    expect(document.body.textContent ?? '').not.toContain('WBS.md')
    expect(screen.getByRole('heading', { level: 1, name: 'Ship' })).toBeTruthy()
  })

  it('test_the_ship_routes_use_this_page_when_the_flag_is_on', () => {
    const source = readFileSync(join(testDir, '../../../App.tsx'), 'utf-8')
    expect(source).toMatch(
      /<Route\s+path="ship"\s+element=\{lensesClearUiEnabled\(\) \? <Navigate to="\/ship\/environments" replace \/> : <ShipPage \/>\} \/>/,
    )
    expect(source).toMatch(
      /<Route\s+path="ship\/:panel"\s+element=\{lensesClearUiEnabled\(\) \? <ClearShipPage \/> : <ShipPage \/>\} \/>/,
    )
  })
})
