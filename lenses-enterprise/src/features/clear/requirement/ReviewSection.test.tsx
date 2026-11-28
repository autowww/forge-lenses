import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installDialogStandIn } from '../ui/testing/dialogStandIn'
import type { RequirementRun } from '../api/requirementActions'
import type { RequirementState } from './useRequirement'

installDialogStandIn()

vi.mock('./useRequirement', () => ({
  useRequirement: vi.fn(),
}))

vi.mock('../api/requirementActions', () => ({
  postRequirementAction: vi.fn(),
}))

import { postRequirementAction } from '../api/requirementActions'
import { ReviewSection } from './ReviewSection'
import { useRequirement } from './useRequirement'
import { RequirementWorkspace } from './RequirementWorkspace'

const useRequirementMock = vi.mocked(useRequirement)
const postRequirementActionMock = vi.mocked(postRequirementAction)

const SECTION_ROWS = [
  ['overview', 'Define'],
  ['plan', 'Plan'],
  ['agent', 'Build'],
  ['evidence', 'Review'],
  ['release', 'Release'],
] as const

type WikiSide = {
  handbook_shell: string
  fresh: boolean
  in_repo?: string
}

type Wiki = {
  stale: boolean
  sides: WikiSide[]
}

function renderReview(run: RequirementRun | null, wiki: Wiki = { stale: false, sides: [] }) {
  render(<ReviewSection run={run} wiki={wiki} />)
}

function ready(
  refresh: RequirementState['refresh'] = vi.fn(),
  overrides: Record<string, unknown> = {},
): RequirementState {
  return {
    status: 'ready',
    data: {
      ok: true,
      key: 'alpha:M1E3',
      title: 'Ship the ledger',
      outcome: '',
      spec_excerpt: '',
      validate_ok: false,
      validate_summary: '',
      epic_id: 'M1E3',
      state_label: 'Building',
      state: 'building',
      phase: 'build',
      column: 'building',
      next_action: {
        id: 'assign',
        label: 'Assign agent',
        enabled: true,
        blocked_reason: '',
        section: 'agent',
      },
      requirement_revision: 'aa',
      plan_revision: 'bb',
      can_mutate: true,
      run: null,
      element_url: '',
      dual_wiki: { stale: false, sides: [] },
      sections: SECTION_ROWS.map(([id, label]) => ({
        id,
        label,
        current: id === 'evidence',
      })),
      ...overrides,
    },
    error: '',
    stale: false,
    refreshing: false,
    refresh,
  }
}

function renderWorkspace(state: RequirementState) {
  useRequirementMock.mockReturnValue(state)
  return render(
    <MemoryRouter initialEntries={['/requirements/alpha%3AM1E3/evidence']}>
      <Routes>
        <Route path="requirements/:id" element={<RequirementWorkspace />} />
        <Route path="requirements/:id/:section" element={<RequirementWorkspace />} />
      </Routes>
    </MemoryRouter>,
  )
}

const EVIDENCE_RUN = {
  run_id: 'run-1',
  verdict: 'pass',
  gate: 'verify',
  commit: 'abc',
  request_path: '',
}

const APPROVE = {
  id: 'evidence.approve',
  label: 'Approve evidence',
  enabled: true,
  blocked_reason: '',
  section: 'evidence',
}

beforeEach(() => {
  useRequirementMock.mockReset()
  postRequirementActionMock.mockReset()
})

describe('ReviewSection', () => {
  it('test_evidence_arrives_with_the_run', () => {
    renderReview(null)

    expect(screen.getByText('Evidence arrives with the run.')).toBeTruthy()
  })

  it('test_a_passing_run_can_be_recorded', () => {
    renderReview({
      run_id: 'run-1',
      verdict: 'pass',
      gate: 'verify',
      commit: 'abc',
      request_path: '/secret/result.json',
    })

    expect(screen.getByText('This run can be recorded as evidence.')).toBeTruthy()
    expect(screen.getByText('Verdict pass')).toBeTruthy()
    expect(screen.getByText('Gate verify')).toBeTruthy()
    expect(screen.getByText('Commit abc')).toBeTruthy()
    expect(document.body.textContent).not.toContain('/secret/result.json')
  })

  it('test_a_failed_run_cannot_be_recorded', () => {
    renderReview({
      run_id: 'run-1',
      verdict: 'fail',
      gate: 'verify',
      commit: 'abc',
      request_path: '',
    })

    expect(screen.getByText('Evidence can be approved only for a run that passed.')).toBeTruthy()
  })

  it('test_a_pass_without_a_commit_cannot_be_bound', () => {
    renderReview({
      run_id: 'run-1',
      verdict: 'pass',
      gate: 'verify',
      commit: '',
      request_path: '',
    })

    expect(
      screen.getByText('The run did not report a commit, so its evidence cannot be bound.'),
    ).toBeTruthy()
  })

  it('test_stale_documentation_names_the_shell', () => {
    renderReview(null, {
      stale: true,
      sides: [{ handbook_shell: 'flsw', fresh: false, in_repo: '/secret/docs/guide.md' }],
    })

    expect(screen.getByText('Documentation is stale.')).toBeTruthy()
    expect(screen.getByText('flsw is stale.')).toBeTruthy()
    expect(document.body.textContent).not.toContain('/secret')
  })

  it('test_current_documentation_says_so', () => {
    renderReview(null, { stale: false, sides: [] })

    expect(screen.getByText('Documentation is current.')).toBeTruthy()
  })

  it('test_evidence_posts_only_after_confirm', () => {
    postRequirementActionMock.mockResolvedValue({ status: 200, body: { ok: true } })
    renderWorkspace(
      ready(vi.fn(), {
        next_action: APPROVE,
        can_mutate: true,
        run: EVIDENCE_RUN,
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Approve evidence' }))

    expect(postRequirementActionMock).not.toHaveBeenCalled()
    expect(screen.getByText('This records evidence for run-1 at abc.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Record evidence' }))

    expect(postRequirementActionMock).toHaveBeenCalledTimes(1)
    expect(postRequirementActionMock.mock.calls[0]?.[1]).toBe('evidence/approve')
    expect(postRequirementActionMock.mock.calls[0]?.[2]).toEqual({
      requirement_revision: 'aa',
      plan_revision: 'bb',
      run_id: 'run-1',
      commit: 'abc',
    })

    cleanup()
    postRequirementActionMock.mockClear()
    renderWorkspace(
      ready(vi.fn(), {
        next_action: APPROVE,
        can_mutate: true,
        run: EVIDENCE_RUN,
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Approve evidence' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(postRequirementActionMock).not.toHaveBeenCalled()
  })

  it('test_docs_refresh_posts_only_after_confirm', () => {
    postRequirementActionMock.mockResolvedValue({ status: 200, body: { ok: true } })
    const data = {
      next_action: {
        id: 'docs.refresh',
        label: 'Refresh documentation',
        enabled: true,
        blocked_reason: '',
        section: 'evidence',
      },
      can_mutate: true,
      run: EVIDENCE_RUN,
    }
    renderWorkspace(ready(vi.fn(), data))

    fireEvent.click(screen.getByRole('button', { name: 'Refresh documentation' }))

    expect(postRequirementActionMock).not.toHaveBeenCalled()
    expect(screen.getByText('This asks for the documentation to be refreshed.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Request the refresh' }))

    expect(postRequirementActionMock).toHaveBeenCalledTimes(1)
    expect(postRequirementActionMock.mock.calls[0]?.[1]).toBe('docs/refresh')
    expect(postRequirementActionMock.mock.calls[0]?.[2]).toEqual({
      requirement_revision: 'aa',
      plan_revision: 'bb',
    })

    cleanup()
    postRequirementActionMock.mockClear()
    renderWorkspace(ready(vi.fn(), data))
    fireEvent.click(screen.getByRole('button', { name: 'Refresh documentation' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(postRequirementActionMock).not.toHaveBeenCalled()
  })

  it('test_the_review_route_replaces_the_placeholder', () => {
    renderWorkspace(ready())

    expect(screen.queryByText('This section is not built yet.')).toBeNull()
  })
})
