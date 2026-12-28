import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sampleList } from './testing/sampleList'

vi.mock('../api/requirements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/requirements')>()
  return {
    ...actual,
    fetchRequirements: vi.fn(),
  }
})

import { fetchRequirements } from '../api/requirements'
import { REQUIREMENTS_POLL_MS, useRequirements } from './useRequirements'

const fetchRequirementsMock = vi.mocked(fetchRequirements)
const GENERIC = 'The requirements could not be loaded.'

function deferred<T>() {
  let resolvePromise: (value: T) => void = () => {}
  const promise = new Promise<T>((resolve) => {
    resolvePromise = resolve
  })
  return { promise, resolve: resolvePromise }
}

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  })
}

async function flushCall(callIndex = 0) {
  const pending = fetchRequirementsMock.mock.results[callIndex]
  expect(pending, `fetchRequirements call ${callIndex}`).toBeDefined()
  await act(async () => {
    await pending.value
    await Promise.resolve()
  })
}

beforeEach(() => {
  fetchRequirementsMock.mockReset()
  setVisibility('visible')
})

afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(document, 'visibilityState')
})

describe('useRequirements', () => {
  it('starts loading, then is ready with the data', async () => {
    const pending = deferred<ReturnType<typeof sampleList>>()
    const list = sampleList()
    fetchRequirementsMock.mockReturnValue(pending.promise)

    const { result } = renderHook(() => useRequirements())

    expect(result.current.status).toBe('loading')
    expect(result.current.data).toBeNull()
    expect(result.current.error).toBe('')
    expect(result.current.stale).toBe(false)

    await act(async () => {
      pending.resolve(list)
      await pending.promise
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.data).toEqual(list)
    expect(result.current.error).toBe('')
    expect(result.current.stale).toBe(false)
  })

  it('a first failure gives the error status and the message', async () => {
    fetchRequirementsMock.mockRejectedValue(new Error('offline'))

    const { result } = renderHook(() => useRequirements())

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.data).toBeNull()
    expect(result.current.error).toBe('offline')
  })

  it('a failure that is not an Error gives the generic message', async () => {
    fetchRequirementsMock.mockRejectedValue('nope')

    const { result } = renderHook(() => useRequirements())

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe(GENERIC)
    expect(result.current.data).toBeNull()
  })

  it('refresh after a first failure loads the data', async () => {
    const list = sampleList()
    fetchRequirementsMock.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(list)

    const { result } = renderHook(() => useRequirements())

    await waitFor(() => expect(result.current.status).toBe('error'))

    act(() => {
      result.current.refresh()
    })

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data).toEqual(list)
    expect(result.current.error).toBe('')
    expect(result.current.stale).toBe(false)
  })

  it('a failed refresh keeps the data and marks it stale', async () => {
    const list = sampleList()
    fetchRequirementsMock
      .mockResolvedValueOnce(list)
      .mockRejectedValueOnce(new Error('refresh failed'))

    const { result } = renderHook(() => useRequirements())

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

  it('the next successful refresh clears stale and the error', async () => {
    const list = sampleList()
    fetchRequirementsMock
      .mockResolvedValueOnce(list)
      .mockRejectedValueOnce(new Error('refresh failed'))
      .mockResolvedValueOnce(list)

    const { result } = renderHook(() => useRequirements())

    await waitFor(() => expect(result.current.status).toBe('ready'))

    act(() => {
      result.current.refresh()
    })
    await waitFor(() => expect(result.current.stale).toBe(true))
    expect(result.current.error).toBe('refresh failed')

    act(() => {
      result.current.refresh()
    })

    await waitFor(() => expect(result.current.stale).toBe(false))
    expect(result.current.status).toBe('ready')
    expect(result.current.error).toBe('')
    expect(result.current.data).toEqual(list)
  })

  it('refreshing is true only while a later request is in flight', async () => {
    const first = deferred<ReturnType<typeof sampleList>>()
    const list = sampleList()
    fetchRequirementsMock.mockReturnValue(first.promise)

    const { result } = renderHook(() => useRequirements())

    expect(result.current.status).toBe('loading')
    expect(result.current.refreshing).toBe(false)

    await act(async () => {
      first.resolve(list)
      await first.promise
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.refreshing).toBe(false)

    const second = deferred<ReturnType<typeof sampleList>>()
    fetchRequirementsMock.mockReturnValue(second.promise)

    act(() => {
      result.current.refresh()
    })

    expect(result.current.refreshing).toBe(true)
    expect(fetchRequirementsMock).toHaveBeenCalledTimes(2)

    await act(async () => {
      second.resolve(list)
      await second.promise
    })

    expect(result.current.refreshing).toBe(false)
    expect(result.current.status).toBe('ready')
  })

  it('refresh does nothing while a request is in flight', async () => {
    const pending = deferred<ReturnType<typeof sampleList>>()
    fetchRequirementsMock.mockReturnValue(pending.promise)

    const { result } = renderHook(() => useRequirements())

    expect(fetchRequirementsMock).toHaveBeenCalledTimes(1)

    act(() => {
      result.current.refresh()
    })

    expect(fetchRequirementsMock).toHaveBeenCalledTimes(1)
    expect(result.current.status).toBe('loading')

    await act(async () => {
      pending.resolve(sampleList())
      await pending.promise
    })
  })

  it('polls on the interval while the document is visible', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    setVisibility('visible')
    fetchRequirementsMock.mockResolvedValue(sampleList())

    renderHook(() => useRequirements())
    await flushCall(0)

    expect(fetchRequirementsMock).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(REQUIREMENTS_POLL_MS)
    })

    expect(fetchRequirementsMock).toHaveBeenCalledTimes(2)
  })

  it('does not poll while the document is hidden', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    setVisibility('hidden')
    fetchRequirementsMock.mockResolvedValue(sampleList())

    renderHook(() => useRequirements())
    await flushCall(0)

    expect(fetchRequirementsMock).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(REQUIREMENTS_POLL_MS)
    })

    expect(fetchRequirementsMock).toHaveBeenCalledTimes(1)
  })

  it('fetches again when the document becomes visible', async () => {
    setVisibility('hidden')
    fetchRequirementsMock.mockResolvedValue(sampleList())

    renderHook(() => useRequirements())
    await flushCall(0)

    expect(fetchRequirementsMock).toHaveBeenCalledTimes(1)

    setVisibility('visible')
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(fetchRequirementsMock).toHaveBeenCalledTimes(2)
  })

  it('unmount aborts the request and a late result changes nothing', async () => {
    const pending = deferred<ReturnType<typeof sampleList>>()
    let signal: AbortSignal | undefined
    fetchRequirementsMock.mockImplementation((next?: AbortSignal) => {
      signal = next
      return pending.promise
    })
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      const { result, unmount } = renderHook(() => useRequirements())
      expect(result.current.status).toBe('loading')

      unmount()

      expect(signal?.aborted).toBe(true)

      await act(async () => {
        pending.resolve(sampleList())
        await pending.promise
      })

      expect(result.current.status).toBe('loading')
      expect(result.current.data).toBeNull()
      expect(errorSpy).not.toHaveBeenCalled()
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('loads under StrictMode, where the first effect is torn down and run again', async () => {
    const list = sampleList()
    fetchRequirementsMock.mockResolvedValue(list)

    const { result } = renderHook(() => useRequirements(), { wrapper: StrictMode })

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data).toEqual(list)
    expect(fetchRequirementsMock.mock.calls[0]?.[0]?.aborted).toBe(true)
    expect(fetchRequirementsMock.mock.calls[1]?.[0]?.aborted).toBe(false)
  })

  it('an aborted request is not reported as a failure', async () => {
    const list = sampleList()
    fetchRequirementsMock.mockResolvedValueOnce(list)

    const { result } = renderHook(() => useRequirements())
    await flushCall(0)
    expect(result.current.status).toBe('ready')

    fetchRequirementsMock.mockRejectedValueOnce(
      new DOMException('The operation was aborted.', 'AbortError'),
    )

    act(() => {
      result.current.refresh()
    })

    expect(fetchRequirementsMock).toHaveBeenCalledTimes(2)

    await act(async () => {
      await fetchRequirementsMock.mock.results[1]?.value.catch(() => undefined)
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.stale).toBe(false)
    expect(result.current.error).toBe('')
    expect(result.current.data).toEqual(list)
  })
})
