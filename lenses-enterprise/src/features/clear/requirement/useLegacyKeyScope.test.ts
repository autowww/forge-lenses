import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/http')>()
  return {
    ...actual,
    apiGetJson: vi.fn(),
  }
})

import { ApiError, apiGetJson } from '../../../api/http'
import { useLegacyKeyScope, type LegacyKeyScope } from './useLegacyKeyScope'

const apiGetJsonMock = vi.mocked(apiGetJson)

const NOT_FOUND = 'This requirement could not be found.'
const UNREADABLE = 'The server returned a requirement this version of Studio cannot read.'
const GENERIC = 'The requirement could not be loaded.'

const ALPHA_RECORD = {
  ok: true,
  key: 'alpha:M1E3',
  epic_id: 'M1E3',
  repo: 'alpha',
  wbs_rel: 'alpha/docs/requirements/WBS.md',
}

const ALPHA_SCOPE = {
  epicId: 'M1E3',
  repo: 'alpha',
  wbsP: 'alpha/docs/requirements/WBS.md',
}

function deferred<T>() {
  let resolvePromise: (value: T) => void = () => {}
  const promise = new Promise<T>((resolve) => {
    resolvePromise = resolve
  })
  return { promise, resolve: resolvePromise }
}

function record(repo: string, epicId: string, wbsRel: string) {
  return {
    ok: true,
    key: `${repo}:${epicId}`,
    epic_id: epicId,
    repo,
    wbs_rel: wbsRel,
  }
}

beforeEach(() => {
  apiGetJsonMock.mockReset()
})

describe('useLegacyKeyScope', () => {
  it('with no key it is idle and asks for nothing', () => {
    const { result } = renderHook(() => useLegacyKeyScope(null))

    expect(result.current).toEqual({ status: 'idle', scope: null, error: '' })
    expect(apiGetJsonMock).not.toHaveBeenCalled()
  })

  it('asks for the record of the key, percent-encoded once, and passes a signal', async () => {
    apiGetJsonMock.mockResolvedValue(ALPHA_RECORD)

    const { result } = renderHook(() => useLegacyKeyScope('alpha:M1E3'))

    await waitFor(() => expect(result.current.status).toBe('ready'))

    expect(apiGetJsonMock).toHaveBeenCalledTimes(1)
    expect(apiGetJsonMock).toHaveBeenCalledWith(
      '/api/requirements/alpha%3AM1E3',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
  })

  it('is loading until the record arrives, then ready with the scope', async () => {
    const pending = deferred<typeof ALPHA_RECORD>()
    apiGetJsonMock.mockReturnValue(pending.promise)

    const { result } = renderHook(() => useLegacyKeyScope('alpha:M1E3'))

    expect(result.current.status).toBe('loading')
    expect(result.current.scope).toBeNull()
    expect(result.current.error).toBe('')

    await act(async () => {
      pending.resolve(ALPHA_RECORD)
      await pending.promise
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.scope).toEqual(ALPHA_SCOPE)
    expect(result.current.error).toBe('')
  })

  it('a 404 says the requirement could not be found', async () => {
    apiGetJsonMock.mockRejectedValue(new ApiError('requirement_not_found', 404))

    const { result } = renderHook(() => useLegacyKeyScope('alpha:M1E3'))

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.scope).toBeNull()
    expect(result.current.error).toBe(NOT_FOUND)
    expect(result.current.error).not.toContain('requirement_not_found')
  })

  it('an unreadable record says so', async () => {
    apiGetJsonMock.mockResolvedValue({ ok: true, epic_id: 'M1E3' })

    const { result } = renderHook(() => useLegacyKeyScope('alpha:M1E3'))

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.scope).toBeNull()
    expect(result.current.error).toBe(UNREADABLE)
  })

  it('any other failure gives the generic message', async () => {
    apiGetJsonMock.mockRejectedValueOnce(new Error('socket hang up'))

    const { result, rerender } = renderHook(({ key }: { key: string }) => useLegacyKeyScope(key), {
      initialProps: { key: 'alpha:M1E3' },
    })

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.scope).toBeNull()
    expect(result.current.error).toBe(GENERIC)
    expect(result.current.error).not.toContain('socket hang up')

    apiGetJsonMock.mockRejectedValueOnce('raw failure text')
    rerender({ key: 'beta:M2E1' })

    await waitFor(() => expect(result.current.error).toBe(GENERIC))
    expect(result.current.status).toBe('error')
    expect(result.current.scope).toBeNull()
    expect(result.current.error).not.toContain('raw failure text')
  })

  it('a new key is loading at once and shows the new scope when it arrives', async () => {
    const first = deferred<ReturnType<typeof record>>()
    const second = deferred<ReturnType<typeof record>>()
    apiGetJsonMock.mockImplementation((path: string) => {
      if (path === '/api/requirements/alpha%3AM1E3') return first.promise
      if (path === '/api/requirements/beta%3AM2E1') return second.promise
      return Promise.reject(new Error(`unexpected path ${path}`))
    })

    const betaRenders: LegacyKeyScope[] = []
    const { result, rerender } = renderHook(
      ({ key }: { key: string }) => {
        const value = useLegacyKeyScope(key)
        if (key === 'beta:M2E1') {
          betaRenders.push({ status: value.status, scope: value.scope, error: value.error })
        }
        return value
      },
      { initialProps: { key: 'alpha:M1E3' } },
    )

    await act(async () => {
      first.resolve(record('alpha', 'M1E3', 'alpha/docs/requirements/WBS.md'))
      await first.promise
    })
    expect(result.current.status).toBe('ready')

    rerender({ key: 'beta:M2E1' })

    expect(betaRenders[0]?.status).toBe('loading')
    expect(betaRenders[0]?.scope).toBeNull()
    expect(result.current.status).toBe('loading')
    expect(result.current.scope).toBeNull()

    await act(async () => {
      second.resolve(record('beta', 'M2E1', 'beta/docs/requirements/WBS.md'))
      await second.promise
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.scope).toEqual({
      epicId: 'M2E1',
      repo: 'beta',
      wbsP: 'beta/docs/requirements/WBS.md',
    })
  })

  it('an answer for a key that is no longer current changes nothing', async () => {
    const first = deferred<ReturnType<typeof record>>()
    const second = deferred<ReturnType<typeof record>>()
    let firstSignal: AbortSignal | undefined
    apiGetJsonMock.mockImplementation((path: string, init?: RequestInit) => {
      if (path === '/api/requirements/alpha%3AM1E3') {
        firstSignal = init?.signal ?? undefined
        return first.promise
      }
      if (path === '/api/requirements/beta%3AM2E1') return second.promise
      return Promise.reject(new Error(`unexpected path ${path}`))
    })

    const { result, rerender } = renderHook(({ key }: { key: string }) => useLegacyKeyScope(key), {
      initialProps: { key: 'alpha:M1E3' },
    })

    expect(result.current.status).toBe('loading')

    rerender({ key: 'beta:M2E1' })
    expect(result.current.status).toBe('loading')
    expect(result.current.scope).toBeNull()
    expect(firstSignal?.aborted).toBe(true)

    await act(async () => {
      first.resolve(record('alpha', 'M1E3', 'alpha/docs/requirements/WBS.md'))
      await first.promise
      await Promise.resolve()
    })

    expect(result.current.status).toBe('loading')
    expect(result.current.scope).toBeNull()
    expect(result.current.error).toBe('')

    await act(async () => {
      second.resolve(record('beta', 'M2E1', 'beta/docs/requirements/WBS.md'))
      await second.promise
    })

    expect(result.current.status).toBe('ready')
    expect(result.current.scope?.epicId).toBe('M2E1')
  })

  it('unmounting aborts the request', async () => {
    const pending = deferred<typeof ALPHA_RECORD>()
    let signal: AbortSignal | undefined
    apiGetJsonMock.mockImplementation((_path: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined
      return pending.promise
    })
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      const { result, unmount } = renderHook(() => useLegacyKeyScope('alpha:M1E3'))
      expect(result.current.status).toBe('loading')

      unmount()

      expect(signal?.aborted).toBe(true)

      await act(async () => {
        pending.resolve(ALPHA_RECORD)
        await pending.promise
      })

      expect(errorSpy).not.toHaveBeenCalled()
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('loads under StrictMode', async () => {
    apiGetJsonMock.mockResolvedValue(ALPHA_RECORD)

    const { result } = renderHook(() => useLegacyKeyScope('alpha:M1E3'), {
      wrapper: StrictMode,
    })

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.scope).toEqual(ALPHA_SCOPE)
    expect(result.current.error).toBe('')

    const firstSignal = apiGetJsonMock.mock.calls[0]?.[1]?.signal
    const secondSignal = apiGetJsonMock.mock.calls[1]?.[1]?.signal
    expect(firstSignal?.aborted).toBe(true)
    expect(secondSignal?.aborted).toBe(false)
  })
})
