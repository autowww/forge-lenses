import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RequirementState } from './useRequirement'

vi.mock('./useRequirement', () => ({
  useRequirement: vi.fn(),
}))

vi.mock('../api/requirementActions', () => ({
  postRequirementAction: vi.fn(),
}))

import { useRequirement } from './useRequirement'
import { PlanSection } from './PlanSection'
import { RequirementWorkspace } from './RequirementWorkspace'

const useRequirementMock = vi.mocked(useRequirement)

const SECTION_ROWS = [
  ['overview', 'Define'],
  ['plan', 'Plan'],
  ['agent', 'Build'],
  ['evidence', 'Review'],
  ['release', 'Release'],
] as const

const SPEC = '# Capability\nThe ledger records the decision.'

function renderPlan(
  overrides: Partial<{
    state: string
    spec: string
    validateOk: boolean
    validateSummary: string
    requirementRevision: string
    planRevision: string
  }> = {},
) {
  return render(
    <PlanSection
      state="awaiting_approval"
      spec=""
      validateOk={false}
      validateSummary=""
      requirementRevision=""
      planRevision=""
      {...overrides}
    />,
  )
}

function ready(specExcerpt: string): RequirementState {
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
      outcome: '',
      spec_excerpt: specExcerpt,
      validate_ok: false,
      validate_summary: '',
      element_url: '',
      dual_wiki: { stale: false, sides: [] },
      sections: SECTION_ROWS.map(([id, label]) => ({
        id,
        label,
        current: id === 'plan',
      })),
    },
    error: '',
    stale: false,
    refreshing: false,
    refresh: vi.fn(),
  }
}

beforeEach(() => {
  useRequirementMock.mockReset()
})

describe('PlanSection', () => {
  it('test_a_draft_with_no_spec_has_no_plan', () => {
    renderPlan({ state: 'draft', spec: '' })

    expect(screen.getByText('No plan yet.')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'What the plan covers' })).toBeNull()
  })

  it('test_a_plan_being_written_is_not_ready', () => {
    renderPlan({ state: 'planning', spec: '' })

    expect(screen.getByText('The plan is not ready to approve yet.')).toBeTruthy()
  })

  it('test_the_spec_is_plain_text', () => {
    renderPlan({ spec: SPEC })

    const prose = screen.getByRole('heading', { level: 3, name: 'What the plan covers' }).nextElementSibling
    expect(prose?.tagName).toBe('P')
    expect(prose?.textContent).toBe(SPEC)
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Capability' })).toBeNull()
  })

  it('test_a_failed_check_shows_the_summary', () => {
    renderPlan({ validateOk: false, validateSummary: 'The spec has no scenario.' })

    expect(screen.getByText('The plan checks did not pass.')).toBeTruthy()
    expect(screen.getByText('The spec has no scenario.')).toBeTruthy()
  })

  it('test_the_approval_names_both_revisions', () => {
    renderPlan({ requirementRevision: 'aa', planRevision: 'bb' })

    expect(screen.getByText('Requirement aa')).toBeTruthy()
    expect(screen.getByText('Plan bb')).toBeTruthy()
    cleanup()

    renderPlan({ requirementRevision: 'aa', planRevision: '' })

    expect(screen.getByText('Plan (none)')).toBeTruthy()
  })

  it('test_the_plan_section_has_no_approve_button', () => {
    renderPlan({ spec: 'The ledger records the decision.' })

    expect(screen.queryByRole('button')).toBeNull()
  })

  it('test_the_plan_route_replaces_the_placeholder', () => {
    useRequirementMock.mockReturnValue(ready('The ledger records the decision.'))

    render(
      <MemoryRouter initialEntries={['/requirements/alpha%3AM1E3/plan']}>
        <Routes>
          <Route path="requirements/:id" element={<RequirementWorkspace />} />
          <Route path="requirements/:id/:section" element={<RequirementWorkspace />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText('The ledger records the decision.')).toBeTruthy()
    expect(screen.queryByText('This section is not built yet.')).toBeNull()
  })
})
