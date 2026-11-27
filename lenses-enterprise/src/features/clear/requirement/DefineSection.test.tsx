import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installDialogStandIn } from '../ui/testing/dialogStandIn'
import type { RequirementState } from './useRequirement'

installDialogStandIn()

vi.mock('./useRequirement', () => ({
  useRequirement: vi.fn(),
}))

vi.mock('../api/requirementActions', () => ({
  postRequirementAction: vi.fn(),
}))

import { useRequirement } from './useRequirement'
import { RequirementWorkspace } from './RequirementWorkspace'
import { DefineSection } from './DefineSection'

const useRequirementMock = vi.mocked(useRequirement)
const fetchMock = vi.fn()

const OUTCOME =
  'Ship the ledger.\n\n## Acceptance criteria\n- The ledger records the decision.\n- A replay returns the same answer.\n'

const SECTION_ROWS = [
  ['overview', 'Define'],
  ['plan', 'Plan'],
  ['agent', 'Build'],
  ['evidence', 'Review'],
  ['release', 'Release'],
] as const

function ready(outcome: string): RequirementState {
  return {
    status: 'ready',
    data: {
      ok: true,
      key: 'alpha:M1E3',
      title: 'Ship the ledger',
      epic_id: 'M1E3',
      state_label: 'Awaiting approval',
      state: 'awaiting_approval',
      phase: 'plan',
      column: 'ready',
      next_action: {
        id: 'plan.approve',
        label: 'Approve plan',
        enabled: true,
        blocked_reason: '',
        section: 'plan',
      },
      requirement_revision: 'aa',
      plan_revision: 'bb',
      can_mutate: true,
      run: null,
      outcome,
      spec_excerpt: '',
      validate_ok: false,
      validate_summary: '',
      element_url: '',
      dual_wiki: { stale: false, sides: [] },
      sections: SECTION_ROWS.map(([id, label]) => ({
        id,
        label,
        current: id === 'overview',
      })),
    },
    error: '',
    stale: false,
    refreshing: false,
    refresh: vi.fn(),
  }
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  useRequirementMock.mockReset()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('DefineSection', () => {
  it('test_the_outcome_and_criteria_are_text', () => {
    render(<DefineSection outcome={OUTCOME} />)

    const prose = screen.getByRole('heading', { level: 3, name: 'Outcome' }).nextElementSibling
    expect(prose?.tagName).toBe('P')
    expect(prose?.textContent).toBe('Ship the ledger.')

    const items = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual([
      'The ledger records the decision.',
      'A replay returns the same answer.',
    ])
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
      'Outcome',
      'Done when',
    ])
    expect(screen.queryByRole('heading', { name: /acceptance criteria/i })).toBeNull()
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
    expect(document.body.textContent).not.toContain('## Acceptance criteria')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('test_a_record_without_an_outcome_says_so', () => {
    render(<DefineSection outcome="" />)

    expect(screen.getByText('This requirement has no outcome yet.')).toBeTruthy()
    expect(screen.getByText('This requirement has no acceptance criteria on its record.')).toBeTruthy()
    expect(screen.queryByRole('list')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('test_ask_is_an_error_and_is_not_sent', () => {
    render(<DefineSection outcome="Ship the ledger." />)

    fireEvent.click(screen.getByRole('button', { name: 'Ask about this requirement' }))
    expect(screen.getByRole('heading', { name: 'Ask about this requirement' })).toBeTruthy()

    const question = screen.getByRole('textbox', { name: 'Question' })
    expect(question).toBeRequired()
    fireEvent.change(question, { target: { value: 'What changed?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Ask is not available for this requirement yet.')
    expect(fetchMock).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ask about this requirement' }))

    expect(screen.getByRole('textbox', { name: 'Question' })).toHaveValue('')
    expect(screen.queryByText('What changed?')).toBeNull()
    expect(screen.queryByDisplayValue('What changed?')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('test_overview_replaces_the_placeholder', () => {
    useRequirementMock.mockReturnValue(ready('Ship the ledger.'))

    render(
      <MemoryRouter initialEntries={['/requirements/alpha%3AM1E3/overview']}>
        <Routes>
          <Route path="requirements/:id" element={<RequirementWorkspace />} />
          <Route path="requirements/:id/:section" element={<RequirementWorkspace />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText('Ship the ledger.')).toBeTruthy()
    expect(screen.queryByText('This section is not built yet.')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
