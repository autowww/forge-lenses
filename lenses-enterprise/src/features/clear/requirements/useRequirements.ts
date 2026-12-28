import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchRequirements, type RequirementsList } from '../api/requirements'

export const REQUIREMENTS_POLL_MS = 60_000

export type RequirementsState = {
  status: 'loading' | 'ready' | 'error'
  data: RequirementsList | null
  error: string
  stale: boolean
  refreshing: boolean
  refresh: () => void
}

const GENERIC_ERROR = 'The requirements could not be loaded.'

function isAbortError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'name' in err && err.name === 'AbortError'
}

function messageFrom(err: unknown): string {
  if (err instanceof Error) return err.message
  return GENERIC_ERROR
}

export function useRequirements(): RequirementsState {
  const [status, setStatus] = useState<RequirementsState['status']>('loading')
  const [data, setData] = useState<RequirementsList | null>(null)
  const [error, setError] = useState('')
  const [stale, setStale] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const dataRef = useRef<RequirementsList | null>(null)
  const settledRef = useRef(false)
  // The controller of the request in flight, or null when none is. Unmount clears it,
  // so a request that outlives its effect can tell that its result is no longer wanted.
  const inFlightRef = useRef<AbortController | null>(null)

  const begin = useCallback(() => {
    if (inFlightRef.current) return
    const controller = new AbortController()
    inFlightRef.current = controller
    const isWanted = () => inFlightRef.current === controller

    void (async () => {
      try {
        const list = await fetchRequirements(controller.signal)
        if (!isWanted()) return
        inFlightRef.current = null
        dataRef.current = list
        settledRef.current = true
        setData(list)
        setStatus('ready')
        setError('')
        setStale(false)
        setRefreshing(false)
      } catch (err) {
        if (!isWanted()) return
        inFlightRef.current = null
        setRefreshing(false)
        // An abort is not a load failure: what is on screen stays as it is.
        if (isAbortError(err)) return
        settledRef.current = true
        const message = messageFrom(err)
        if (dataRef.current) {
          setStatus('ready')
          setError(message)
          setStale(true)
          return
        }
        setStatus('error')
        setData(null)
        setError(message)
        setStale(false)
      }
    })()
  }, [])

  const refresh = useCallback(() => {
    if (inFlightRef.current) return
    if (settledRef.current) setRefreshing(true)
    begin()
  }, [begin])

  useEffect(() => {
    begin()

    function poll() {
      if (document.visibilityState !== 'visible') return
      refresh()
    }

    function onVisibilityChange() {
      if (document.visibilityState !== 'visible') return
      refresh()
    }

    const intervalId = setInterval(poll, REQUIREMENTS_POLL_MS) // lc-timer-ok: polls the server for the current list
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      inFlightRef.current?.abort()
      inFlightRef.current = null
      clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [begin, refresh])

  return { status, data, error, stale, refreshing, refresh }
}
