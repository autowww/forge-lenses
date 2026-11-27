import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installDialogStandIn } from '../ui/testing/dialogStandIn'

installDialogStandIn()

vi.mock('../api/requirements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/requirements')>()
  return {
    ...actual,
    fetchRequirements: vi.fn(),
  }
})

import { fetchRequirements } from '../api/requirements'
import { TopBar } from '../shell/TopBar'

const fetchRequirementsMock = vi.mocked(fetchRequirements)

const ONBOARDING_REQUIREMENT = {
  key: 'alpha:M1E1',
  title: 'Capture the onboarding outcome',
  epic_id: 'M1E1',
  repo: 'alpha',
  wbs_rel: 'alpha/docs/requirements/WBS.md',
}

function renderTopBar() {
  const onToggleTheme = vi.fn()
  render(
    <MemoryRouter>
      <TopBar theme="light" onToggleTheme={onToggleTheme} />
    </MemoryRouter>,
  )
  return onToggleTheme
}

beforeEach(() => {
  fetchRequirementsMock.mockReset()
})

describe('GlobalSearch', () => {
  it('test_search_opens_from_the_keyboard', () => {
    fetchRequirementsMock.mockReturnValue(new Promise(() => {}) as never)

    renderTopBar()

    fireEvent.keyDown(window, { key: 'k', metaKey: true })

    expect(screen.getByRole('heading', { name: 'Search' })).toBeTruthy()
    expect(screen.getByText('Loading search.')).toBeTruthy()

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true, shiftKey: true })

    expect(screen.getAllByRole('dialog')).toHaveLength(1)
  })

  it('test_search_takes_the_shortcut_before_another_listener', () => {
    fetchRequirementsMock.mockReturnValue(new Promise(() => {}) as never)

    renderTopBar()

    let otherListener = false
    function onOther() {
      otherListener = true
    }
    document.addEventListener('keydown', onOther)
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))
    })
    document.removeEventListener('keydown', onOther)

    expect(otherListener).toBe(false)
    expect(screen.getByRole('heading', { name: 'Search' })).toBeTruthy()
  })

  it('test_an_empty_query_asks_for_text', async () => {
    fetchRequirementsMock.mockResolvedValue({ requirements: [], repos: [] } as never)

    renderTopBar()

    fireEvent.click(screen.getByRole('button', { name: 'Search' }))

    expect(await screen.findByText('Type a requirement, repository, or page.')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Ship' })).toBeNull()
  })

  it('test_a_result_links_the_requirement', async () => {
    fetchRequirementsMock.mockResolvedValue({
      requirements: [ONBOARDING_REQUIREMENT],
      repos: [],
    } as never)

    renderTopBar()

    fireEvent.click(screen.getByRole('button', { name: 'Search' }))

    const field = await screen.findByRole('textbox', { name: 'Search' })
    fireEvent.change(field, { target: { value: 'onboarding' } })

    const link = screen.getByRole('link', { name: 'Capture the onboarding outcome' })
    expect(link).toHaveAttribute('href', '/requirements/alpha%3AM1E1')
    expect(document.body.textContent ?? '').not.toContain('WBS.md')
  })
})
