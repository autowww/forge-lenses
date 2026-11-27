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

import { apiGetJson } from '../../../api/http'
import { ClearShipPage } from './ClearShipPage'

const testDir = dirname(fileURLToPath(import.meta.url))
const apiGetJsonMock = vi.mocked(apiGetJson)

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

  it('test_pipeline_and_flows_have_their_own_routes', () => {
    renderAt('/ship/pipeline')

    expect(screen.getByText('The pipeline is not on this page yet.')).toBeTruthy()
    expect(apiGetJsonMock).not.toHaveBeenCalled()

    cleanup()
    renderAt('/ship/flows')

    expect(screen.getByText('Flows are not on this page yet.')).toBeTruthy()
    expect(apiGetJsonMock).not.toHaveBeenCalled()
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
