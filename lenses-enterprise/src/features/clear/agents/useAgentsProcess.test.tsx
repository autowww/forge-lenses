import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/http')>()
  return {
    ...actual,
    apiGetJson: vi.fn(),
  }
})

import { apiGetJson } from '../../../api/http'
import { useAgentsProcess } from './useAgentsProcess'

const apiGetJsonMock = vi.mocked(apiGetJson)

const PROCESS = {
  ok: true,
  lanes: [{ id: 'people', label: 'People' }],
  nodes: [
    {
      id: 'define',
      label: 'Define outcome',
      lane: 'people',
      queue: [
        {
          key: 'alpha:M1E1',
          title: 'Capture the onboarding outcome',
          repo: 'alpha',
          epic_id: 'M1E1',
          retries: 0,
          failed: false,
          request_path: '/secret/queue.json',
        },
      ],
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

const REQUIREMENTS = {
  ok: true,
  phases: [],
  repos: [],
  requirements: [
    {
      key: 'alpha:M1E1',
      title: 'Capture the onboarding outcome',
      wbs_rel: '/secret/wbs.md',
    },
  ],
  can_mutate: true,
}

beforeEach(() => {
  apiGetJsonMock.mockReset()
  apiGetJsonMock.mockImplementation((path: string) => {
    if (path === '/api/agents/process') return Promise.resolve(PROCESS)
    if (path === '/api/requirements') return Promise.resolve(REQUIREMENTS)
    return Promise.reject(new Error(`unexpected ${path}`))
  })
})

describe('useAgentsProcess', () => {
  it('test_the_hook_reads_the_process_and_the_requirements', async () => {
    const { result } = renderHook(() => useAgentsProcess())

    await waitFor(() => expect(result.current.status).toBe('ready'))

    const queueItem = result.current.model?.nodes[0]?.queue[0]
    expect(queueItem).toBeTruthy()
    expect(queueItem).not.toHaveProperty('request_path')
    expect(result.current.model?.unlinked_runs?.[0]?.run_slug).toBe('orphan-run-1')
    expect(result.current.requirements).toEqual([
      { key: 'alpha:M1E1', title: 'Capture the onboarding outcome' },
    ])
  })

  it('test_a_failed_process_load_is_an_error', async () => {
    apiGetJsonMock.mockImplementation((path: string) => {
      if (path === '/api/agents/process') return Promise.reject(new Error('offline'))
      if (path === '/api/requirements') return Promise.resolve(REQUIREMENTS)
      return Promise.reject(new Error(`unexpected ${path}`))
    })

    const { result } = renderHook(() => useAgentsProcess())

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('The process could not be loaded.')
  })
})
