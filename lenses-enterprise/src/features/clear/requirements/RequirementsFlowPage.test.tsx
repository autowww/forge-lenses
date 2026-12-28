import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RequirementsList } from '../api/requirements'
import { installDialogStandIn } from '../ui/testing/dialogStandIn'
import type { RequirementsState } from './useRequirements'
import { RequirementsFlowPage } from './RequirementsFlowPage'
import { sampleList } from './testing/sampleList'

installDialogStandIn()

const testDir = dirname(fileURLToPath(import.meta.url))

const harness = vi.hoisted(() => {
  const refresh = vi.fn()
  return {
    refresh,
    current: null as RequirementsState | null,
  }
})

vi.mock('./useRequirements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./useRequirements')>()
  return {
    ...actual,
    useRequirements: () => {
      if (harness.current === null) {
        throw new Error('requirements state was not set')
      }
      return harness.current
    },
  }
})

function readyState(overrides: Partial<RequirementsState> = {}): RequirementsState {
  return {
    status: 'ready',
    data: sampleList(),
    error: '',
    stale: false,
    refreshing: false,
    refresh: harness.refresh,
    ...overrides,
  }
}

function renderPage(search = '', next: RequirementsState = readyState()) {
  harness.current = next
  return render(
    <MemoryRouter initialEntries={[`/requirements${search}`]}>
      <RequirementsFlowPage />
      <AddressBar />
    </MemoryRouter>,
  )
}

function AddressBar() {
  const location = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <p data-testid="address-search">{location.search}</p>
      <button type="button" onClick={() => navigate(-1)}>
        Back
      </button>
    </>
  )
}

function addressSearch(): string {
  return screen.getByTestId('address-search').textContent ?? ''
}

function bodyRows(): Element[] {
  const table = screen.getByRole('table', { name: 'Requirements' })
  return [...table.querySelectorAll('tbody tr')]
}

beforeEach(() => {
  harness.refresh.mockClear()
  harness.current = readyState()
})

describe('RequirementsFlowPage', () => {
  it('has one h1, the lead and the Focus button', () => {
    renderPage()
    const headings = screen.getAllByRole('heading', { level: 1 })
    expect(headings).toHaveLength(1)
    expect(headings[0]).toHaveTextContent(/^Requirements$/)
    expect(
      screen.getByText('From outcome to delivery. See where the work stands.'),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Focus' })).toBeTruthy()
  })

  it('while loading it shows the loading panel and nothing else', () => {
    renderPage('', {
      status: 'loading',
      data: null,
      error: '',
      stale: false,
      refreshing: false,
      refresh: harness.refresh,
    })
    expect(screen.getByText('Loading the flow')).toBeTruthy()
    expect(
      screen.getByText('Reading the requirements of every repository in the workspace.'),
    ).toBeTruthy()
    expect(screen.queryByRole('group', { name: 'Filter requirements' })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Requirements flow' })).toBeNull()
    expect(screen.queryByRole('table')).toBeNull()
    expect(document.querySelector('.lc-req-footer')).toBeNull()
  })

  it('a failed first load shows the message and Try again calls refresh', () => {
    const message = 'The requirements could not be loaded.'
    renderPage('', {
      status: 'error',
      data: null,
      error: message,
      stale: false,
      refreshing: false,
      refresh: harness.refresh,
    })
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('The flow could not be loaded')
    expect(alert).toHaveTextContent(message)
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(harness.refresh).toHaveBeenCalledTimes(1)
  })

  it('an empty workspace invites an outcome and has no toolbar', () => {
    const data = sampleList()
    data.requirements = []
    renderPage('', readyState({ data }))
    expect(screen.getByText('Start with an outcome')).toBeTruthy()
    expect(
      screen.getByText(
        "This workspace has no requirements yet. A requirement starts as an outcome in a repository's work breakdown.",
      ),
    ).toBeTruthy()
    expect(screen.queryByRole('group', { name: 'Filter requirements' })).toBeNull()
    expect(document.querySelector('.lc-req-footer')).toBeNull()
  })

  it('shows the flow with every requirement by default', () => {
    renderPage()
    const region = screen.getByRole('region', { name: 'Requirements flow' })
    expect(within(region).getAllByRole('article')).toHaveLength(11)
    expect(screen.getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Flow' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('the footer counts the requirements shown and in total', () => {
    renderPage()
    expect(screen.getByText('11 of 11 requirements')).toBeTruthy()
    cleanup()
    renderPage('?filter=needs_you')
    expect(screen.getByText('6 of 11 requirements')).toBeTruthy()
  })

  it('a dirty repository is a link to it, and a clean workspace says so', () => {
    renderPage()
    expect(screen.getByText(/Uncommitted changes in/)).toBeTruthy()
    const link = screen.getByRole('link', { name: 'beta' })
    expect(link).toHaveAttribute('href', '/repos/beta')
    cleanup()

    const data = sampleList()
    data.repos = data.repos.map((repo) => ({ ...repo, dirty: false }))
    renderPage('', readyState({ data }))
    expect(screen.getByText('All working trees are clean')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'beta' })).toBeNull()
  })

  it('the filter in the address is applied', () => {
    renderPage('?filter=needs_you')
    expect(screen.getAllByRole('article')).toHaveLength(6)
    expect(screen.getByRole('button', { name: /^Needs you/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('choosing a filter updates the address and the flow', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /^Shipped/ }))
    expect(addressSearch()).toBe('?filter=shipped')
    expect(screen.getAllByRole('article')).toHaveLength(1)
  })

  it('Back returns to the previous view', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /^Shipped/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(addressSearch()).toBe('')
    expect(screen.getAllByRole('article')).toHaveLength(11)
  })

  it('List shows the table instead of the flow', () => {
    renderPage('?view=list')
    expect(bodyRows()).toHaveLength(11)
    expect(screen.queryByRole('region', { name: 'Requirements flow' })).toBeNull()
    expect(screen.queryByRole('list', { name: 'Legend' })).toBeNull()
  })

  it('the repository choice narrows the requirements, the counts and the footer', () => {
    renderPage('?repo=beta')
    expect(screen.getAllByRole('article')).toHaveLength(3)
    expect(screen.getByRole('button', { name: /^All/ })).toHaveAccessibleName(/3/)
    expect(screen.getByText('3 of 11 requirements')).toBeTruthy()
  })

  it('shows the repository on cards only when several repositories are shown together', () => {
    renderPage()
    const betaCards = [...document.querySelectorAll('article[data-key^="beta:"]')]
    expect(betaCards.length).toBeGreaterThan(0)
    for (const card of betaCards) {
      expect(card.querySelector('.lc-flow-card__repo')).toHaveTextContent('beta')
    }
    cleanup()

    renderPage('?repo=beta')
    expect(document.querySelector('.lc-flow-card__repo')).toBeNull()
    cleanup()

    renderPage('?lanes=repository')
    expect(document.querySelector('.lc-flow-card__repo')).toBeNull()
    cleanup()

    const data: RequirementsList = sampleList()
    data.repos = data.repos.slice(0, 1)
    renderPage('', readyState({ data }))
    expect(document.querySelector('.lc-flow-card__repo')).toBeNull()
  })

  it('swimlanes follow the address', () => {
    renderPage('?lanes=agent')
    const region = screen.getByRole('region', { name: 'Requirements flow' })
    const lanes = [...region.querySelectorAll('[data-lane]')].map((lane) => lane.getAttribute('data-lane'))
    expect(lanes).toEqual(['agent:builder', 'agent:'])
  })

  it('an unknown value in the address falls back to the default view', () => {
    renderPage('?view=board&filter=mine&repo=nowhere&lanes=team')
    const region = screen.getByRole('region', { name: 'Requirements flow' })
    expect(within(region).getAllByRole('article')).toHaveLength(11)
    expect(screen.getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Flow' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('filters that match nothing offer to clear them', () => {
    renderPage('?filter=shipped&repo=beta')
    expect(screen.getByText('No work matches these filters')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Requirements flow' })).toBeNull()
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByRole('group', { name: 'Filter requirements' })).toBeTruthy()
  })

  it('Clear filters keeps the view and the swimlanes', () => {
    renderPage('?view=list&filter=shipped&repo=beta')
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(addressSearch()).toBe('?view=list')
    expect(bodyRows()).toHaveLength(11)
  })

  it('a title opens the quick inspect dialog for that requirement, and Close ends it', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Export requirement evidence' }))
    expect(
      screen.getByRole('heading', { level: 2, name: 'Export requirement evidence' }),
    ).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Open requirement' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('link', { name: 'Open requirement' })).toBeNull()
  })

  it('a phase header opens the queue of that phase with the requirements currently shown', () => {
    renderPage('?filter=needs_you')
    const header = document.querySelector('button[data-phase="build"]')
    if (!(header instanceof HTMLButtonElement)) throw new Error('missing Build header')
    fireEvent.click(header)
    expect(screen.getByRole('heading', { level: 2, name: 'Build · 2 requirements' })).toBeTruthy()
  })

  it('a title in the queue replaces the queue with the quick inspect dialog, which stays open', () => {
    renderPage('?filter=needs_you')
    const header = document.querySelector('button[data-phase="build"]')
    if (!(header instanceof HTMLButtonElement)) throw new Error('missing Build header')
    fireEvent.click(header)
    const queue = document.querySelector('.lc-queue')
    if (!(queue instanceof HTMLElement)) throw new Error('missing queue')
    const title = within(queue).getAllByRole('button')[0]
    const titleText = title.textContent ?? ''
    expect(titleText.length).toBeGreaterThan(0)
    fireEvent.click(title)
    expect(screen.queryByRole('heading', { level: 2, name: 'Build · 2 requirements' })).toBeNull()
    expect(screen.getByRole('heading', { level: 2, name: titleText })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Open requirement' })).toBeTruthy()
  })

  it('closing a quick inspect opened from a phase queue returns focus to the phase header', () => {
    renderPage()
    const header = document.querySelector('button[data-phase="build"]')
    if (!(header instanceof HTMLButtonElement)) throw new Error('missing Build header')
    header.focus()
    fireEvent.click(header)
    const queue = document.querySelector('.lc-queue')
    if (!(queue instanceof HTMLElement)) throw new Error('missing queue')
    const title = within(queue).getAllByRole('button')[0]
    title.focus()
    fireEvent.click(title)
    expect(screen.getByRole('link', { name: 'Open requirement' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('link', { name: 'Open requirement' })).toBeNull()
    expect(document.activeElement).toBe(header)
  })

  it('closing a quick inspect opened from a card returns focus to its title', () => {
    renderPage()
    const title = screen.getByRole('button', { name: 'Export requirement evidence' })
    title.focus()
    fireEvent.click(title)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(document.activeElement).toBe(title)
  })

  it('inspect still shows a requirement the filters hide', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Export requirement evidence' }))
    fireEvent.click(screen.getByRole('button', { name: /^Shipped/ }))
    expect(screen.queryByRole('button', { name: 'Export requirement evidence' })).toBeNull()
    expect(
      screen.getByRole('heading', { level: 2, name: 'Export requirement evidence' }),
    ).toBeTruthy()
  })

  it('stale data shows the refresh notice and disables every action', () => {
    renderPage('', readyState({ stale: true }))
    const notice = screen.getByText('Refresh this flow before changing or approving work.')
    expect(notice).toHaveAttribute('id')
    const actions = [...document.querySelectorAll('[data-action]')]
    expect(actions.length).toBeGreaterThan(0)
    for (const action of actions) {
      expect(action.tagName).not.toBe('A')
      expect(action).toBeDisabled()
      expect(action).toHaveAttribute('aria-describedby', notice.id)
    }
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    expect(harness.refresh).toHaveBeenCalledTimes(1)
  })

  it('the Refresh button is disabled while a refresh is in flight', () => {
    renderPage('', readyState({ stale: true, refreshing: true }))
    const refresh = screen.getByRole('button', { name: 'Refresh' })
    expect(refresh).toBeDisabled()
    fireEvent.click(refresh)
    expect(harness.refresh).not.toHaveBeenCalled()
  })

  it('fresh data shows no refresh notice and its actions are links', () => {
    renderPage()
    expect(screen.queryByText('Refresh this flow before changing or approving work.')).toBeNull()
    const card = document.querySelector('article[data-key="alpha:M1E3"]')
    if (!(card instanceof HTMLElement)) throw new Error('missing alpha:M1E3')
    const action = within(card).getByRole('link', { name: 'Approve plan' })
    expect(action).toHaveAttribute('data-action', 'plan.approve')
  })

  it("names the repositories that could not be read and never the server's error text", () => {
    const one = sampleList()
    one.errors = [{ repo: 'gamma', error: 'Traceback: boom' }]
    renderPage('', readyState({ data: one }))
    expect(
      screen.getByText('1 repository could not be read: gamma. Its requirements are not shown.'),
    ).toBeTruthy()
    expect(document.body.textContent).not.toContain('Traceback')
    cleanup()

    const two = sampleList()
    two.errors = [
      { repo: 'gamma', error: 'Traceback: boom' },
      { repo: 'delta', error: 'secret failure' },
    ]
    renderPage('', readyState({ data: two }))
    expect(
      screen.getByText(
        '2 repositories could not be read: gamma, delta. Their requirements are not shown.',
      ),
    ).toBeTruthy()
    expect(document.body.textContent).not.toContain('Traceback')
    expect(document.body.textContent).not.toContain('secret failure')
  })

  it('the requirements route renders this page only when the clear UI is on', () => {
    const source = readFileSync(join(testDir, '../../../App.tsx'), 'utf-8')
    const route = source.match(
      /<Route\s+path="requirements"\s+element=\{lensesClearUiEnabled\(\) \? <RequirementsFlowPage \/> : <RequirementsPage \/>\} \/>/,
    )
    expect(route).not.toBeNull()
  })
})
