import { useEffect, useState } from 'react'
import { ApiError, apiGetJson } from '../../../api/http'
import { legacyScopeFromRecord, type LegacyScope } from './legacyRecordScope'

export type LegacyKeyScope = {
  status: 'idle' | 'loading' | 'ready' | 'error'
  scope: LegacyScope | null
  error: string
}

const NOT_FOUND = 'This requirement could not be found.'
const UNREADABLE = 'The server returned a requirement this version of Studio cannot read.'
const GENERIC = 'The requirement could not be loaded.'

type SettledScope = {
  key: string
  status: 'ready' | 'error'
  scope: LegacyScope | null
  error: string
}

function isAbortError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'name' in err && err.name === 'AbortError'
}

function failureMessage(err: unknown): string {
  if (err instanceof ApiError && err.status === 404) return NOT_FOUND
  return GENERIC
}

export function useLegacyKeyScope(key: string | null): LegacyKeyScope {
  const [settled, setSettled] = useState<SettledScope | null>(null)

  useEffect(() => {
    if (key === null) return

    const controller = new AbortController()
    const requestedKey = key
    let active = true

    void (async () => {
      try {
        const body = await apiGetJson<unknown>('/api/requirements/' + encodeURIComponent(requestedKey), {
          signal: controller.signal,
        })
        if (!active) return

        let scope: LegacyScope
        try {
          scope = legacyScopeFromRecord(body)
        } catch {
          if (!active) return
          setSettled({
            key: requestedKey,
            status: 'error',
            scope: null,
            error: UNREADABLE,
          })
          return
        }

        if (!active) return
        setSettled({
          key: requestedKey,
          status: 'ready',
          scope,
          error: '',
        })
      } catch (err) {
        if (!active) return
        if (isAbortError(err)) return
        setSettled({
          key: requestedKey,
          status: 'error',
          scope: null,
          error: failureMessage(err),
        })
      }
    })()

    return () => {
      active = false
      controller.abort()
    }
  }, [key])

  if (key === null) {
    return { status: 'idle', scope: null, error: '' }
  }
  if (settled === null || settled.key !== key) {
    return { status: 'loading', scope: null, error: '' }
  }
  return {
    status: settled.status,
    scope: settled.scope,
    error: settled.error,
  }
}
