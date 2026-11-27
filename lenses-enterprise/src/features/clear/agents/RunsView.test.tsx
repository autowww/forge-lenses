import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installDialogStandIn } from '../ui/testing/dialogStandIn'

installDialogStandIn()

vi.mock('../api/requirementActions', () => ({
  postRequirementAction: vi.fn(),
}))

import { postRequirementAction } from '../api/requirementActions'
import { processOf } from '../api/processMap'
import { RunsView } from './RunsView'

const postRequirementActionMock = vi.mocked(postRequirementAction)

const KEPT_RUN = {
  run_slug: 'orphan-run-1',
  run_id: 'run-orphan-run-1-1',
  verdict: 'pass',
  repo: 'alpha',
  commit: 'abc',
}

const REQUIREMENT = { key: 'alpha:M1E1', title: 'Capture the onboarding outcome' }

function chooseRequirement(label: string) {
  const select = screen.getByRole('combobox', { name: 'Requirement' })
  if (!(select instanceof HTMLSelectElement)) throw new Error('expected Requirement to be a select')
  const option = [...select.options].find((item) => item.text === label)
  if (!option) throw new Error(`no Requirement option ${label}`)
  fireEvent.change(select, { target: { value: option.value } })
}

describe('RunsView', () => {
  beforeEach(() => {
    postRequirementActionMock.mockReset()
  })

  it('test_process_of_keeps_an_unlinked_run', () => {
    const model = processOf({
      unlinked_runs: [
        { ...KEPT_RUN, request_path: '/secret/run.json' },
        { run_slug: '', run_id: 'run-empty', verdict: 'fail', repo: 'beta', commit: 'def' },
      ],
    })

    expect(model.unlinked_runs).toEqual([KEPT_RUN])
    expect(model.unlinked_runs?.[0]).not.toHaveProperty('request_path')
    expect(processOf({}).unlinked_runs).toEqual([])
  })

  it('test_the_runs_view_lists_the_orphan', () => {
    render(<RunsView runs={[KEPT_RUN]} requirements={[REQUIREMENT]} />)

    const text = document.body.textContent ?? ''
    expect(text).toContain('orphan-run-1')
    expect(text).toContain('run-orphan-run-1-1')
    expect(text).toContain('pass')
    expect(text).toContain('alpha')
    expect(text).not.toContain('abc')
    expect(text).not.toContain('/secret')
    expect(screen.queryAllByRole('heading', { level: 1 })).toHaveLength(0)
  })

  it('test_link_posts_only_after_confirm', async () => {
    postRequirementActionMock.mockResolvedValue({ status: 200, body: { ok: true } })
    render(<RunsView runs={[KEPT_RUN]} requirements={[REQUIREMENT]} />)

    fireEvent.click(screen.getByRole('button', { name: 'Link orphan-run-1' }))

    expect(postRequirementActionMock).not.toHaveBeenCalled()
    expect(screen.getByText('Link orphan-run-1 to a requirement.')).toBeTruthy()

    chooseRequirement('Capture the onboarding outcome')
    fireEvent.click(screen.getByRole('button', { name: 'Link run' }))

    expect(postRequirementActionMock).toHaveBeenCalledTimes(1)
    expect(postRequirementActionMock.mock.calls[0]?.[0]).toBe('alpha:M1E1')
    expect(postRequirementActionMock.mock.calls[0]?.[1]).toBe('runs/link')
    expect(postRequirementActionMock.mock.calls[0]?.[2]).toEqual({ run_slug: 'orphan-run-1' })
    await waitFor(() => {
      expect(screen.queryByText('Link orphan-run-1 to a requirement.')).toBeNull()
    })

    cleanup()
    postRequirementActionMock.mockClear()
    render(<RunsView runs={[KEPT_RUN]} requirements={[REQUIREMENT]} />)

    fireEvent.click(screen.getByRole('button', { name: 'Link orphan-run-1' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(postRequirementActionMock).not.toHaveBeenCalled()
  })

  it('test_link_is_disabled_without_a_requirement', () => {
    postRequirementActionMock.mockResolvedValue({ status: 200, body: { ok: true } })
    render(<RunsView runs={[KEPT_RUN]} requirements={[]} />)

    fireEvent.click(screen.getByRole('button', { name: 'Link orphan-run-1' }))

    const link = screen.getByRole('button', { name: 'Link run' })
    expect(link).toBeDisabled()
    expect(screen.getByText('No requirement is available to link.')).toBeTruthy()

    fireEvent.click(link)
    expect(postRequirementActionMock).not.toHaveBeenCalled()
  })

  it('test_a_successful_link_asks_the_page_to_refresh', async () => {
    postRequirementActionMock.mockResolvedValue({ status: 200, body: { ok: true } })
    const onLinked = vi.fn()
    render(<RunsView runs={[KEPT_RUN]} requirements={[REQUIREMENT]} onLinked={onLinked} />)

    fireEvent.click(screen.getByRole('button', { name: 'Link orphan-run-1' }))
    chooseRequirement('Capture the onboarding outcome')
    fireEvent.click(screen.getByRole('button', { name: 'Link run' }))

    await waitFor(() => {
      expect(onLinked).toHaveBeenCalledTimes(1)
    })

    cleanup()
    onLinked.mockClear()
    postRequirementActionMock.mockClear()
    postRequirementActionMock.mockResolvedValue({ status: 409, body: { ok: false } })
    render(<RunsView runs={[KEPT_RUN]} requirements={[REQUIREMENT]} onLinked={onLinked} />)

    fireEvent.click(screen.getByRole('button', { name: 'Link orphan-run-1' }))
    chooseRequirement('Capture the onboarding outcome')
    fireEvent.click(screen.getByRole('button', { name: 'Link run' }))

    await waitFor(() => {
      expect(postRequirementActionMock).toHaveBeenCalledTimes(1)
    })
    expect(onLinked).not.toHaveBeenCalled()
    expect(screen.getByText('Link orphan-run-1 to a requirement.')).toBeTruthy()
  })
})
