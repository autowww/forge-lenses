import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProcessModel } from '../api/processMap'
import { FocusModeContext } from '../shell/focusModeContext'
import { installDialogStandIn } from '../ui/testing/dialogStandIn'
import { AgentsProcessPage } from './AgentsProcessPage'

installDialogStandIn()

const testDir = dirname(fileURLToPath(import.meta.url))

type AgentsState = {
  status: 'loading' | 'ready' | 'error'
  model: ProcessModel | null
  requirements: { key: string; title: string }[]
  error: string
  refresh: () => void
}

const harness = vi.hoisted(() => {
  const refresh = vi.fn()
  return {
    refresh,
    current: null as AgentsState | null,
  }
})

vi.mock('./useAgentsProcess', () => ({
  useAgentsProcess: () => {
    if (harness.current === null) {
      throw new Error('agents state was not set')
    }
    return harness.current
  },
}))

const queueItem = {
  key: 'alpha:M1E1',
  title: 'Capture the onboarding outcome',
  repo: 'alpha',
  epic_id: 'M1E1',
  retries: 0,
  failed: false,
  request_path: '/secret/queue.json',
}

const READY_MODEL: ProcessModel = {
  lanes: [{ id: 'people', label: 'People' }],
  nodes: [
    {
      id: 'define',
      label: 'Define outcome',
      lane: 'people',
      queue: [queueItem],
    },
  ],
  edges: [],
  unlinked_runs: [
    {
      run_slug: 'orphan-run-1',
      run_id: 'run-orphan-run-1-1',
      verdict: 'pass',
      repo: 'alpha',
      commit: 'abc',
    },
  ],
}

function readyState(overrides: Partial<AgentsState> = {}): AgentsState {
  return {
    status: 'ready',
    model: READY_MODEL,
    requirements: [{ key: 'alpha:M1E1', title: 'Capture the onboarding outcome' }],
    error: '',
    refresh: harness.refresh,
    ...overrides,
  }
}

function renderPage(next: AgentsState = readyState()) {
  harness.current = next
  return render(<AgentsProcessPage />)
}

beforeEach(() => {
  harness.refresh.mockClear()
  harness.current = readyState()
})

describe('AgentsProcessPage', () => {
  it('test_the_page_names_agents_and_offers_focus', () => {
    renderPage()

    const headings = screen.getAllByRole('heading', { level: 1 })
    expect(headings).toHaveLength(1)
    expect(headings[0]).toHaveTextContent(/^Agents$/)
    expect(screen.getByText('Where the work moves, and which runs are not linked.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Focus' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Process' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Runs' })).toBeTruthy()

    const text = document.body.textContent ?? ''
    expect(text).toContain('Define outcome')
    expect(text).toContain('orphan-run-1')
    expect(text).not.toContain('/secret')
  })

  it('test_focus_toggles_from_the_agents_page', () => {
    const setFocused = vi.fn()
    harness.current = readyState()
    render(
      <FocusModeContext.Provider value={{ focused: false, setFocused }}>
        <AgentsProcessPage />
      </FocusModeContext.Provider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    expect(setFocused).toHaveBeenCalledWith(true)
  })

  it('test_loading_and_a_failed_load', () => {
    renderPage({
      status: 'loading',
      model: null,
      requirements: [],
      error: '',
      refresh: harness.refresh,
    })

    expect(screen.getByText('Loading the process')).toBeTruthy()
    cleanup()

    renderPage({
      status: 'error',
      model: null,
      requirements: [],
      error: 'The process could not be loaded.',
      refresh: harness.refresh,
    })

    expect(screen.getByText('The process could not be loaded.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(harness.refresh).toHaveBeenCalledTimes(1)
  })

  it('test_the_agents_route_uses_this_page_when_the_flag_is_on', () => {
    const source = readFileSync(join(testDir, '../../../App.tsx'), 'utf-8')
    expect(source).toMatch(
      /<Route\s+path="agents"\s+element=\{lensesClearUiEnabled\(\) \? <AgentsProcessPage \/> : <AgentsPage \/>\} \/>/,
    )
  })
})
