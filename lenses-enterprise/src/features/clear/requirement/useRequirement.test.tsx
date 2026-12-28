import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/requirementActions', () => ({
  fetchRequirement: vi.fn(),
}))

import { fetchRequirement } from '../api/requirementActions'
import { useRequirement } from './useRequirement'

const fetchRequirementMock = vi.mocked(fetchRequirement)

function sampleRecord() {
  return {
    ok: true as const,
    key: 'alpha:M1E3',
    state: 'awaiting_plan_approval',
    phase: 'plan' as const,
    column: 'charged',
    next_action: {
      id: 'plan.approve',
      label: 'Approve the plan',
      enabled: true,
      blocked_reason: '',
      section: 'plan' as const,
    },
    requirement_revision: 'aa',
    plan_revision: 'bb',
    can_mutate: true,
    title: 'Ship the ledger',
    outcome: '',
    spec_excerpt: '',
    validate_ok: false,
    validate_summary: '',
    epic_id: 'M1E3',
    state_label: 'Awaiting approval',
    element_url: '',
    dual_wiki: { stale: false, sides: [] },
    sections: [],
    run: null,
  }
}

function deferred<T>() {
  let resolvePromise: (value: T) => void = () => {}
  const promise = new Promise<T>((resolve) => {
    resolvePromise = resolve
  })
  return { promise, resolve: resolvePromise }
}

beforeEach(() => {
  fetchRequirementMock.mockReset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useRequirement', () => {
  it('test_a_record_loads', async () => {
    const pending = deferred<ReturnType<typeof sampleRecord>>()
    const record = sampleRecord()
    fetchRequirementMock.mockReturnValue(pending.promise)

    const { result } = renderHook(() => useRequirement('alpha:M1E3'))

    expect(result.current.status).toBe('loading')
    expect(result.current.data).toBeNull()

    await act(async () => {
      pending.resolve(record)
      await pending.promise
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.data).toEqual(record)
  })

  it('test_an_empty_key_does_not_fetch', () => {
    const { result } = renderHook(() => useRequirement(null))

    expect(result.current.status).toBe('ready')
    expect(result.current.data).toBeNull()
    expect(fetchRequirementMock).not.toHaveBeenCalled()
  })

  it('test_unmount_drops_the_answer', async () => {
    const pending = deferred<ReturnType<typeof sampleRecord>>()
    fetchRequirementMock.mockReturnValue(pending.promise)
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      const { result, unmount } = renderHook(() => useRequirement('alpha:M1E3'))
      expect(result.current.status).toBe('loading')

      unmount()

      await act(async () => {
        pending.resolve(sampleRecord())
        await pending.promise
      })

      expect(result.current.status).toBe('loading')
      expect(result.current.data).toBeNull()
      expect(errorSpy).not.toHaveBeenCalled()
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('test_a_failed_refresh_keeps_the_record_and_marks_it_stale', async () => {
    const record = sampleRecord()
    fetchRequirementMock.mockResolvedValueOnce(record).mockRejectedValueOnce(new Error('refresh failed'))

    const { result } = renderHook(() => useRequirement('alpha:M1E3'))

    await waitFor(() => expect(result.current.status).toBe('ready'))
    const held = result.current.data

    act(() => {
      result.current.refresh()
    })

    await waitFor(() => expect(result.current.stale).toBe(true))
    expect(result.current.status).toBe('ready')
    expect(result.current.data).toBe(held)
    expect(result.current.error).toBe('refresh failed')
  })
})
