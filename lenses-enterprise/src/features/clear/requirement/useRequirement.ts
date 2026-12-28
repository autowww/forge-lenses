import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchRequirement, type RequirementRecord } from '../api/requirementActions'

export type RequirementState = {
  status: 'loading' | 'ready' | 'error'
  data: RequirementRecord | null
  error: string
  stale: boolean
  refreshing: boolean
  refresh: () => void
}

const GENERIC_ERROR = 'The requirement could not be loaded.'

function isAbortError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'name' in err && err.name === 'AbortError'
}

function messageFrom(err: unknown): string {
  if (err instanceof Error) return err.message
  return GENERIC_ERROR
}

function isEmptyKey(key: string | null): key is null | '' {
  return key === null || key === ''
}

export function useRequirement(key: string | null): RequirementState {
  const [status, setStatus] = useState<RequirementState['status']>(isEmptyKey(key) ? 'ready' : 'loading')
  const [data, setData] = useState<RequirementRecord | null>(null)
  const [error, setError] = useState('')
  const [stale, setStale] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const dataRef = useRef<RequirementRecord | null>(null)
  const settledRef = useRef(false)
  // The controller of the request in flight, or null when none is. Unmount clears it,
  // so a request that outlives its effect can tell that its result is no longer wanted.
  const inFlightRef = useRef<AbortController | null>(null)
  const keyRef = useRef(key)
  keyRef.current = key

  const begin = useCallback(() => {
    const requested = keyRef.current
    if (isEmptyKey(requested)) return
    if (inFlightRef.current) return
    const controller = new AbortController()
    inFlightRef.current = controller
    const isWanted = () => inFlightRef.current === controller

    void (async () => {
      try {
        const record = await fetchRequirement(requested, controller.signal)
        if (!isWanted()) return
        inFlightRef.current = null
        dataRef.current = record
        settledRef.current = true
        setData(record)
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
    if (isEmptyKey(keyRef.current)) return
    if (inFlightRef.current) return
    if (settledRef.current) setRefreshing(true)
    begin()
  }, [begin])

  useEffect(() => {
    if (inFlightRef.current) {
      inFlightRef.current.abort()
      inFlightRef.current = null
    }

    if (isEmptyKey(key)) {
      dataRef.current = null
      settledRef.current = true
      setStatus('ready')
      setData(null)
      setError('')
      setStale(false)
      setRefreshing(false)
      return () => {
        inFlightRef.current?.abort()
        inFlightRef.current = null
      }
    }

    dataRef.current = null
    settledRef.current = false
    setStatus('loading')
    setData(null)
    setError('')
    setStale(false)
    setRefreshing(false)
    begin()

    return () => {
      inFlightRef.current?.abort()
      inFlightRef.current = null
    }
  }, [key, begin])

  return { status, data, error, stale, refreshing, refresh }
}
