import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RequirementState } from './useRequirement'

vi.mock('./useRequirement', () => ({
  useRequirement: vi.fn(),
}))

vi.mock('../api/requirementActions', () => ({
  postRequirementAction: vi.fn(),
}))

import { postRequirementAction } from '../api/requirementActions'
import { installDialogStandIn } from '../ui/testing/dialogStandIn'
import { useRequirement } from './useRequirement'
import { RequirementWorkspace } from './RequirementWorkspace'

installDialogStandIn()

const useRequirementMock = vi.mocked(useRequirement)
const postRequirementActionMock = vi.mocked(postRequirementAction)

const testDir = dirname(fileURLToPath(import.meta.url))

const SECTION_ROWS = [
  ['overview', 'Define'],
  ['plan', 'Plan'],
  ['agent', 'Build'],
  ['evidence', 'Review'],
  ['release', 'Release'],
] as const

function sectionList(currentId: string) {
  return SECTION_ROWS.map(([id, label]) => ({
    id,
    label,
    current: id === currentId,
  }))
}

function record(overrides: Record<string, unknown> = {}) {
  return {
    ok: true as const,
    key: 'alpha:M1E3',
    title: 'Ship the ledger',
    epic_id: 'M1E3',
    state_label: 'Awaiting approval',
    state: 'awaiting_approval',
    phase: 'plan' as const,
    column: 'ready',
    next_action: {
      id: 'plan.approve',
      label: 'Approve plan',
      enabled: true,
      blocked_reason: '',
      section: 'plan' as const,
    },
    requirement_revision: 'aa',
    plan_revision: 'bb',
    can_mutate: true,
    outcome: '',
    spec_excerpt: '',
    validate_ok: false,
    validate_summary: '',
    element_url: '',
    dual_wiki: { stale: false, sides: [] },
    run: null,
    sections: sectionList('overview'),
    ...overrides,
  }
}

function ready(
  refresh: RequirementState['refresh'] = vi.fn(),
  overrides: Partial<RequirementState> = {},
  dataOverrides: Record<string, unknown> = {},
): RequirementState {
  return {
    status: 'ready',
    data: record(dataOverrides),
    error: '',
    stale: false,
    refreshing: false,
    refresh,
    ...overrides,
  }
}

function LocationReadout() {
  const location = useLocation()
  return <p data-testid="location">{location.pathname + location.search}</p>
}

function renderAt(path: string, state: RequirementState) {
  useRequirementMock.mockReturnValue(state)
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LocationReadout />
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

describe('RequirementWorkspace', () => {
  it('test_the_open_section_is_the_only_current_step', () => {
    renderAt('/requirements/alpha%3AM1E3/plan', ready())

    expect(useRequirementMock).toHaveBeenCalledWith('alpha:M1E3')
    const headings = screen.getAllByRole('heading', { level: 1 })
    expect(headings).toHaveLength(1)
    expect(headings[0]).toHaveTextContent('Ship the ledger')

    const nav = screen.getByRole('navigation', { name: 'Requirement sections' })
    const links = within(nav).getAllByRole('link')
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Define',
      'Plan',
      'Build',
      'Review',
      'Release',
    ])
    expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([
      null,
      'page',
      null,
      null,
      null,
    ])
    expect(links[1]).toHaveAttribute('href', '/requirements/alpha%3AM1E3/plan')
    expect(screen.getByRole('heading', { level: 2, name: 'Plan' })).toBeTruthy()
    expect(screen.getByText('This requirement has no plan text on its record.')).toBeTruthy()
  })

  it('test_an_address_without_a_section_opens_the_current_one', async () => {
    renderAt(
      '/requirements/alpha%3AM1E3',
      ready(vi.fn(), {}, { sections: sectionList('agent') }),
    )

    expect(await screen.findByText('/requirements/alpha%3AM1E3/agent')).toBeTruthy()
  })

  it('test_an_unknown_section_opens_the_current_one', async () => {
    renderAt(
      '/requirements/alpha%3AM1E3/nope',
      ready(vi.fn(), {}, { sections: sectionList('agent') }),
    )

    expect(await screen.findByText('/requirements/alpha%3AM1E3/agent')).toBeTruthy()
  })

  it('test_an_enabled_action_posts_once', async () => {
    let resolvePost: (value: { status: number; body: { ok: boolean } }) => void = () => {}
    const pending = new Promise<{ status: number; body: { ok: boolean } }>((resolve) => {
      resolvePost = resolve
    })
    postRequirementActionMock.mockReturnValue(pending)
    const refresh = vi.fn()
    renderAt('/requirements/alpha%3AM1E3/plan', ready(refresh))

    fireEvent.click(screen.getByRole('button', { name: 'Approve plan' }))
    expect(postRequirementActionMock).not.toHaveBeenCalled()
    expect(screen.getByText('This approves the current plan.')).toBeTruthy()

    const confirm = screen.getByRole('button', { name: 'Approve the plan' })
    fireEvent.click(confirm)
    fireEvent.click(confirm)

    expect(postRequirementActionMock).toHaveBeenCalledTimes(1)
    const call = postRequirementActionMock.mock.calls[0]
    expect(call?.[1]).toBe('plan/approve')
    expect(call?.[2]).toEqual({ requirement_revision: 'aa', plan_revision: 'bb' })

    resolvePost({ status: 200, body: { ok: true } })
    await waitFor(() => {
      expect(refresh).toHaveBeenCalledTimes(1)
    })
  })

  it('test_creating_a_plan_posts_only_after_confirm', () => {
    postRequirementActionMock.mockResolvedValue({ status: 200, body: { ok: true } })
    const data = {
      next_action: {
        id: 'plan.request',
        label: 'Create a plan',
        enabled: true,
        blocked_reason: '',
        section: 'overview',
      },
    }
    renderAt('/requirements/alpha%3AM1E3/overview', ready(vi.fn(), {}, data))

    fireEvent.click(screen.getByRole('button', { name: 'Create a plan' }))
    expect(postRequirementActionMock).not.toHaveBeenCalled()
    expect(screen.getByText('This asks for a plan of the current requirement.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Request the plan' }))

    expect(postRequirementActionMock).toHaveBeenCalledTimes(1)
    expect(postRequirementActionMock.mock.calls[0]?.[1]).toBe('plan/request')
    expect(postRequirementActionMock.mock.calls[0]?.[2]).toEqual({
      requirement_revision: 'aa',
      plan_revision: 'bb',
    })

    cleanup()
    postRequirementActionMock.mockClear()
    renderAt('/requirements/alpha%3AM1E3/overview', ready(vi.fn(), {}, data))
    fireEvent.click(screen.getByRole('button', { name: 'Create a plan' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(postRequirementActionMock).not.toHaveBeenCalled()
  })

  it('test_a_fix_posts_only_after_confirm', () => {
    postRequirementActionMock.mockResolvedValue({ status: 200, body: { ok: true } })
    const data = {
      next_action: {
        id: 'fix',
        label: 'Request a fix',
        enabled: true,
        blocked_reason: '',
        section: 'agent',
      },
    }
    renderAt('/requirements/alpha%3AM1E3/agent', ready(vi.fn(), {}, data))

    fireEvent.click(screen.getByRole('button', { name: 'Request a fix' }))
    expect(postRequirementActionMock).not.toHaveBeenCalled()
    expect(screen.getByText('This asks for a fix of the current run.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Request the fix' }))

    expect(postRequirementActionMock).toHaveBeenCalledTimes(1)
    expect(postRequirementActionMock.mock.calls[0]?.[1]).toBe('fix')
    expect(postRequirementActionMock.mock.calls[0]?.[2]).toEqual({
      requirement_revision: 'aa',
      plan_revision: 'bb',
    })

    cleanup()
    postRequirementActionMock.mockClear()
    renderAt('/requirements/alpha%3AM1E3/agent', ready(vi.fn(), {}, data))
    fireEvent.click(screen.getByRole('button', { name: 'Request a fix' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(postRequirementActionMock).not.toHaveBeenCalled()
  })

  it('test_a_disabled_fix_does_not_open', () => {
    renderAt(
      '/requirements/alpha%3AM1E3/agent',
      ready(vi.fn(), {}, {
        next_action: {
          id: 'fix',
          label: 'Request a fix',
          enabled: false,
          blocked_reason: 'The repository has uncommitted changes.',
          section: 'agent',
        },
      }),
    )

    const button = screen.getByRole('button', { name: 'Request a fix' })
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(screen.queryByRole('heading', { name: 'Request a fix' })).toBeNull()
    expect(postRequirementActionMock).not.toHaveBeenCalled()
  })

  it('test_approving_evidence_sends_the_run_and_the_commit', async () => {
    postRequirementActionMock.mockResolvedValue({ status: 200, body: { ok: true } })
    const refresh = vi.fn()
    renderAt(
      '/requirements/alpha%3AM1E3/evidence',
      ready(refresh, {}, {
        next_action: {
          id: 'evidence.approve',
          label: 'Approve evidence',
          enabled: true,
          blocked_reason: '',
          section: 'evidence',
        },
        run: {
          run_id: 'run-1',
          verdict: 'pass',
          gate: 'review',
          commit: 'abc',
          request_path: '/runs/run-1',
        },
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Approve evidence' }))
    expect(postRequirementActionMock).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Record evidence' }))

    await waitFor(() => {
      expect(postRequirementActionMock).toHaveBeenCalledTimes(1)
    })
    expect(postRequirementActionMock.mock.calls[0]?.[1]).toBe('evidence/approve')
    expect(postRequirementActionMock.mock.calls[0]?.[2]).toEqual({
      requirement_revision: 'aa',
      plan_revision: 'bb',
      run_id: 'run-1',
      commit: 'abc',
    })
  })

  it('test_a_refusal_stays_on_the_record', async () => {
    postRequirementActionMock.mockResolvedValue({
      status: 409,
      body: { ok: false, detail: 'The plan has changed.' },
    })
    const refresh = vi.fn()
    renderAt('/requirements/alpha%3AM1E3/plan', ready(refresh))

    fireEvent.click(screen.getByRole('button', { name: 'Approve plan' }))
    fireEvent.click(screen.getByRole('button', { name: 'Approve the plan' }))

    expect(await screen.findByText('The plan has changed.')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ship the ledger')
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('test_a_stale_record_does_not_post', () => {
    const refresh = vi.fn()
    renderAt('/requirements/alpha%3AM1E3/plan', ready(refresh, { stale: true }))

    expect(
      screen.getByText('Refresh this requirement before changing or approving work.'),
    ).toBeTruthy()
    const button = screen.getByRole('button', { name: 'Approve plan' })
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(postRequirementActionMock).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('test_release_posts_only_after_confirm', async () => {
    postRequirementActionMock.mockResolvedValue({ status: 200, body: { ok: true } })
    const data = {
      next_action: {
        id: 'release',
        label: 'Prepare release',
        enabled: true,
        blocked_reason: '',
        section: 'release',
      },
      can_mutate: true,
      run: {
        run_id: 'run-1',
        verdict: 'pass',
        gate: 'verify',
        commit: 'abc',
        request_path: '/secret/result.json',
      },
    }
    renderAt('/requirements/alpha%3AM1E3/release', ready(vi.fn(), {}, data))

    expect(screen.queryByText('This section is not built yet.')).toBeNull()
    expect(screen.queryByText(/\/secret/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Prepare release' }))
    expect(postRequirementActionMock).not.toHaveBeenCalled()
    expect(screen.getByText('This requests a release of abc.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Request release' }))

    await waitFor(() => {
      expect(postRequirementActionMock).toHaveBeenCalledTimes(1)
    })
    expect(postRequirementActionMock.mock.calls[0]?.[1]).toBe('release')
    expect(postRequirementActionMock.mock.calls[0]?.[2]).toEqual({
      requirement_revision: 'aa',
      plan_revision: 'bb',
      commit: 'abc',
    })

    cleanup()
    postRequirementActionMock.mockClear()
    renderAt('/requirements/alpha%3AM1E3/release', ready(vi.fn(), {}, data))
    fireEvent.click(screen.getByRole('button', { name: 'Prepare release' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(postRequirementActionMock).not.toHaveBeenCalled()
  })

  it('test_a_disabled_release_does_not_open', () => {
    renderAt(
      '/requirements/alpha%3AM1E3/release',
      ready(vi.fn(), {}, {
        next_action: {
          id: 'release',
          label: 'Prepare release',
          enabled: false,
          blocked_reason: 'Release needs evidence that is still valid for this run.',
          section: 'release',
        },
        can_mutate: true,
        run: {
          run_id: 'run-1',
          verdict: 'pass',
          gate: 'verify',
          commit: 'abc',
          request_path: '/secret/result.json',
        },
      }),
    )

    const button = screen.getByRole('button', { name: 'Prepare release' })
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(screen.queryByRole('heading', { name: 'Request release' })).toBeNull()
    expect(postRequirementActionMock).not.toHaveBeenCalled()
  })

  it('test_loading_and_a_failed_load', () => {
    const refresh = vi.fn()
    renderAt('/requirements/alpha%3AM1E3', {
      status: 'loading',
      data: null,
      error: '',
      stale: false,
      refreshing: false,
      refresh,
    })

    expect(screen.getByText('Loading the requirement')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Requirement$/)
    cleanup()

    renderAt('/requirements/alpha%3AM1E3', {
      status: 'error',
      data: null,
      error: 'The requirement could not be loaded.',
      stale: false,
      refreshing: false,
      refresh,
    })

    expect(screen.getByText('The requirement could not be loaded.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('test_the_clear_routes_render_this_page', () => {
    const source = readFileSync(join(testDir, '../../../App.tsx'), 'utf-8')
    expect(source).toMatch(
      /<Route\s+path="requirements\/:id"\s+element=\{lensesClearUiEnabled\(\) \? <RequirementWorkspace \/> : <RequirementPage \/>\} \/>/,
    )
    expect(source).toMatch(
      /<Route\s+path="requirements\/:id\/:section"\s+element=\{lensesClearUiEnabled\(\) \? <RequirementWorkspace \/> : <RequirementPage \/>\} \/>/,
    )
  })
})
