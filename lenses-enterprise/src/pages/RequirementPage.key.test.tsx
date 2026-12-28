import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/http')>()
  return {
    ...actual,
    apiGetJson: vi.fn(),
  }
})

vi.mock('../components/plan/EpicHubPanel', () => ({
  EpicHubPanel: ({
    epicId,
    wbsP,
    repo,
    activePanel,
  }: {
    epicId: string
    wbsP: string
    repo: string
    activePanel?: string
  }) => (
    <div
      data-testid="epic-hub"
      data-epic-id={epicId}
      data-wbs-p={wbsP}
      data-repo={repo}
      data-active-panel={activePanel}
    />
  ),
}))

import { ApiError, apiGetJson } from '../api/http'
import { RequirementPage } from './RequirementPage'

const apiGetJsonMock = vi.mocked(apiGetJson)

const RECORD = {
  ok: true,
  key: 'alpha:M1E3',
  epic_id: 'M1E3',
  repo: 'alpha',
  wbs_rel: 'alpha/docs/requirements/WBS.md',
}

const OLD_FORM =
  '/requirements/M1E3?wbs_p=alpha%2Fdocs%2Frequirements%2FWBS.md&repo=alpha&panel=breakdown'

function answerByPath(path: string): Promise<unknown> {
  if (path === '/api/requirements/alpha%3AM1E3') return Promise.resolve(RECORD)
  if (path.startsWith('/api/epic-hub')) return Promise.resolve({ ok: true })
  return Promise.resolve({})
}

function LocationReadout() {
  const location = useLocation()
  return <p data-testid="location">{location.pathname + location.search}</p>
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LocationReadout />
      <Routes>
        <Route path="requirements/:id" element={<RequirementPage />} />
        <Route path="requirements/:id/:section" element={<RequirementPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

function locationUrl() {
  const text = screen.getByTestId('location').textContent ?? ''
  return new URL(text, 'http://studio.local')
}

function requestPaths() {
  return apiGetJsonMock.mock.calls.map((call) => String(call[0]))
}

beforeEach(() => {
  apiGetJsonMock.mockReset()
  apiGetJsonMock.mockImplementation((path: string) => answerByPath(path))
})

describe('RequirementPage key addresses', () => {
  it('a key address loads the scope from the server and opens the requirement', async () => {
    renderAt('/requirements/alpha%3AM1E3')

    expect(screen.queryByText('Missing WBS scope')).toBeNull()

    const hub = await screen.findByTestId('epic-hub')
    expect(screen.getByRole('heading', { level: 1, name: 'M1E3' })).toBeTruthy()
    expect(hub.getAttribute('data-epic-id')).toBe('M1E3')
    expect(hub.getAttribute('data-wbs-p')).toBe('alpha/docs/requirements/WBS.md')
    expect(hub.getAttribute('data-repo')).toBe('alpha')
    expect(hub.getAttribute('data-active-panel')).toBe('spec')
    expect(screen.queryByText('Missing WBS scope')).toBeNull()
  })

  it('asks the epic hub with the Epic id, the work-breakdown path and the repository from the scope', async () => {
    renderAt('/requirements/alpha%3AM1E3')

    await screen.findByTestId('epic-hub')

    const hubPath = requestPaths().find((path) => path.startsWith('/api/epic-hub'))
    expect(hubPath).toBeTruthy()
    const query = new URL(hubPath ?? '', 'http://studio.local').searchParams
    expect(query.get('id')).toBe('M1E3')
    expect(query.get('wbs_p')).toBe('alpha/docs/requirements/WBS.md')
    expect(query.get('repo')).toBe('alpha')
  })

  it('the section in the address chooses the panel', async () => {
    const cases = [
      ['/requirements/alpha%3AM1E3/plan', 'breakdown'],
      ['/requirements/alpha%3AM1E3/release', 'ship'],
      ['/requirements/alpha%3AM1E3/overview', 'spec'],
      ['/requirements/alpha%3AM1E3/agent', 'agent'],
      ['/requirements/alpha%3AM1E3/evidence', 'evidence'],
    ] as const

    for (const [path, panel] of cases) {
      const view = renderAt(path)
      const hub = await screen.findByTestId('epic-hub')
      expect(hub.getAttribute('data-active-panel')).toBe(panel)
      view.unmount()
    }
  })

  it('a panel query parameter wins over the section', async () => {
    renderAt('/requirements/alpha%3AM1E3/plan?panel=evidence')

    const hub = await screen.findByTestId('epic-hub')
    expect(hub.getAttribute('data-active-panel')).toBe('evidence')
  })

  it('choosing a panel in key form moves to that section\'s address', async () => {
    renderAt('/requirements/alpha%3AM1E3?panel=spec&lane=keep')

    await screen.findByTestId('epic-hub')
    fireEvent.click(screen.getByRole('button', { name: 'Evidence' }))

    await screen.findByText('/requirements/alpha%3AM1E3/evidence?lane=keep')
    const url = locationUrl()
    expect(url.pathname).toBe('/requirements/alpha%3AM1E3/evidence')
    expect(url.searchParams.get('panel')).toBeNull()
    expect(url.searchParams.get('lane')).toBe('keep')
    const hub = await screen.findByTestId('epic-hub')
    expect(hub.getAttribute('data-active-panel')).toBe('evidence')
  })

  it('while the scope loads it shows a loading panel and no missing-scope panel', () => {
    apiGetJsonMock.mockImplementation((path: string) => {
      if (path === '/api/requirements/alpha%3AM1E3') return new Promise(() => {})
      return answerByPath(path)
    })

    renderAt('/requirements/alpha%3AM1E3')

    expect(screen.getByRole('heading', { name: 'Loading requirement' })).toBeTruthy()
    expect(screen.queryByText('Missing WBS scope')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Requirement' })).toBeTruthy()
  })

  it('a requirement the server does not have shows that it could not be found', async () => {
    apiGetJsonMock.mockImplementation((path: string) => {
      if (path === '/api/requirements/alpha%3AM1E3') {
        return Promise.reject(new ApiError('requirement_not_found', 404))
      }
      return answerByPath(path)
    })

    renderAt('/requirements/alpha%3AM1E3')

    expect(await screen.findByText('This requirement could not be found.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Requirement could not be loaded' })).toBeTruthy()
    expect(requestPaths().some((path) => path.startsWith('/api/epic-hub'))).toBe(false)
    expect(document.body.textContent ?? '').not.toContain('requirement_not_found')
  })

  it('the back link in key form goes to the requirements list without a query', () => {
    renderAt('/requirements/alpha%3AM1E3?wbs_p=alpha%2Fdocs%2Frequirements%2FWBS.md&repo=alpha')

    fireEvent.click(screen.getByRole('link', { name: '← Requirements' }))

    expect(screen.getByTestId('location').textContent).toBe('/requirements')
  })

  it('an old-form address works as before and asks for no record', async () => {
    renderAt(OLD_FORM)

    const hub = await screen.findByTestId('epic-hub')
    expect(hub.getAttribute('data-epic-id')).toBe('M1E3')
    expect(hub.getAttribute('data-wbs-p')).toBe('alpha/docs/requirements/WBS.md')
    expect(hub.getAttribute('data-repo')).toBe('alpha')
    expect(hub.getAttribute('data-active-panel')).toBe('breakdown')
    expect(requestPaths().some((path) => path.startsWith('/api/requirements/'))).toBe(false)
  })

  it('an old-form address without wbs_p still shows Missing WBS scope', () => {
    renderAt('/requirements/M1E3')

    expect(screen.getByText('Missing WBS scope')).toBeTruthy()
  })

  it('choosing a panel in old form still sets the panel query parameter', async () => {
    renderAt(OLD_FORM)

    await screen.findByTestId('epic-hub')
    const before = locationUrl()
    fireEvent.click(screen.getByRole('button', { name: 'Evidence' }))

    const after = locationUrl()
    expect(after.pathname).toBe(before.pathname)
    expect(after.searchParams.get('panel')).toBe('evidence')
  })
})
