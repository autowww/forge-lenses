import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installDialogStandIn } from '../ui/testing/dialogStandIn'
import type { RequirementState } from './useRequirement'

installDialogStandIn()

vi.mock('./useRequirement', () => ({
  useRequirement: vi.fn(),
}))

vi.mock('../api/requirementActions', () => ({
  postRequirementAction: vi.fn(),
}))

import { postRequirementAction } from '../api/requirementActions'
import { BuildSection } from './BuildSection'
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

const RUN = {
  run_id: 'run-1',
  verdict: 'pass',
  gate: 'verify',
  commit: 'abc',
  request_path: '/secret/workcell-request.json',
}

function renderBuild(
  overrides: Partial<{
    run: typeof RUN | null
    elementUrl: string
    canMutate: boolean
    posting: boolean
    onHandoff: (kind: 'prepared' | 'copied') => void
  }> = {},
) {
  const onHandoff = overrides.onHandoff ?? vi.fn()
  render(
    <BuildSection
      run={overrides.run === undefined ? null : overrides.run}
      elementUrl={overrides.elementUrl ?? ''}
      canMutate={overrides.canMutate ?? true}
      posting={overrides.posting ?? false}
      onHandoff={onHandoff}
    />,
  )
  return onHandoff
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
        current: id === 'agent',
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
    <MemoryRouter initialEntries={['/requirements/alpha%3AM1E3/agent']}>
      <Routes>
        <Route path="requirements/:id" element={<RequirementWorkspace />} />
        <Route path="requirements/:id/:section" element={<RequirementWorkspace />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  useRequirementMock.mockReset()
  postRequirementActionMock.mockReset()
})

describe('BuildSection', () => {
  it('test_a_requirement_without_a_run_has_not_started', () => {
    renderBuild({ run: null })

    expect(screen.getByText('The work has not started yet.')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('test_the_run_shows_verdict_gate_and_commit', () => {
    renderBuild({ run: RUN })

    expect(screen.getByText('Run run-1')).toBeTruthy()
    expect(screen.getByText('Verdict pass')).toBeTruthy()
    expect(screen.getByText('Gate verify')).toBeTruthy()
    expect(screen.getByText('Commit abc')).toBeTruthy()
    expect(document.body.textContent).not.toContain('request_path')
    expect(document.body.textContent).not.toContain('/secret')
  })

  it('test_prepare_and_copy_call_the_handoff', () => {
    const onHandoff = renderBuild({ run: { ...RUN, request_path: '' } })

    fireEvent.click(screen.getByRole('button', { name: 'Prepare reply' }))
    fireEvent.click(screen.getByRole('button', { name: 'Copy reply' }))

    expect(onHandoff).toHaveBeenNthCalledWith(1, 'prepared')
    expect(onHandoff).toHaveBeenNthCalledWith(2, 'copied')
  })

  it('test_element_opens_only_for_an_http_link', () => {
    renderBuild({ run: { ...RUN, request_path: '' }, elementUrl: 'https://element.example/room' })

    const link = screen.getByRole('link', { name: 'Open in Element' })
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    cleanup()

    renderBuild({ run: { ...RUN, request_path: '' }, elementUrl: 'javascript:alert(1)' })

    expect(screen.queryByRole('link', { name: 'Open in Element' })).toBeNull()
  })

  it('test_a_read_only_handoff_does_not_call', () => {
    const onHandoff = renderBuild({ run: { ...RUN, request_path: '' }, canMutate: false })

    const prepare = screen.getByRole('button', { name: 'Prepare reply' })
    const copy = screen.getByRole('button', { name: 'Copy reply' })
    expect(prepare).toBeDisabled()
    expect(copy).toBeDisabled()
    fireEvent.click(prepare)
    fireEvent.click(copy)

    expect(onHandoff).not.toHaveBeenCalled()
    expect(screen.getByText('You have read-only access to this repository.')).toBeTruthy()
  })

  it('test_assign_posts_only_after_confirm', () => {
    postRequirementActionMock.mockResolvedValue({ status: 200, body: { ok: true } })
    renderWorkspace(ready())

    fireEvent.click(screen.getByRole('button', { name: 'Assign agent' }))

    expect(postRequirementActionMock).not.toHaveBeenCalled()
    expect(screen.getByText('This starts a run for the current plan.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Start the run' }))

    expect(postRequirementActionMock).toHaveBeenCalledTimes(1)
    expect(postRequirementActionMock.mock.calls[0]?.[1]).toBe('assign')
    expect(postRequirementActionMock.mock.calls[0]?.[2]).toEqual({
      requirement_revision: 'aa',
      plan_revision: 'bb',
    })

    cleanup()
    postRequirementActionMock.mockClear()
    renderWorkspace(ready())

    fireEvent.click(screen.getByRole('button', { name: 'Assign agent' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(postRequirementActionMock).not.toHaveBeenCalled()
  })

  it('test_a_handoff_posts_one_element_event', async () => {
    let resolvePost: (value: { status: number; body: { ok: boolean } }) => void = () => {}
    const pending = new Promise<{ status: number; body: { ok: boolean } }>((resolve) => {
      resolvePost = resolve
    })
    postRequirementActionMock.mockReturnValue(pending)
    const refresh = vi.fn()
    renderWorkspace(
      ready(refresh, {
        run: { run_id: 'run-1', verdict: 'pass', gate: 'verify', commit: 'abc', request_path: '' },
      }),
    )

    const prepare = screen.getByRole('button', { name: 'Prepare reply' })
    fireEvent.click(prepare)
    fireEvent.click(prepare)

    expect(postRequirementActionMock).toHaveBeenCalledTimes(1)
    expect(postRequirementActionMock.mock.calls[0]?.[1]).toBe('element/event')
    expect(postRequirementActionMock.mock.calls[0]?.[2]).toEqual({
      kind: 'prepared',
      correlation_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
    })

    resolvePost({ status: 200, body: { ok: true } })

    expect(await screen.findByText('Lenses recorded that the reply was prepared.')).toBeTruthy()
    await waitFor(() => {
      expect(refresh).toHaveBeenCalledTimes(1)
    })
  })

  it('test_the_build_route_replaces_the_placeholder', () => {
    renderWorkspace(ready())

    expect(screen.queryByText('This section is not built yet.')).toBeNull()
  })
})
