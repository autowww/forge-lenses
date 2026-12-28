import { useCallback, useEffect, useRef, useState } from 'react'
import { apiGetJson } from '../../../api/http'
import { processOf, type ProcessModel } from '../api/processMap'
import { fetchRequirements, type RequirementsList } from '../api/requirements'

const AGENTS_PROCESS_POLL_MS = 60_000

export type AgentRequirement = {
  key: string
  title: string
}

export type AgentsProcessState = {
  status: 'loading' | 'ready' | 'error'
  model: ProcessModel | null
  requirements: AgentRequirement[]
  error: string
  refresh: () => void
}

const GENERIC_ERROR = 'The process could not be loaded.'

function isAbortError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'name' in err && err.name === 'AbortError'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requirementsOf(list: RequirementsList): AgentRequirement[] {
  const items: AgentRequirement[] = []
  for (const item of list.requirements) {
    if (item == null || typeof item.key !== 'string' || item.key === '') continue
    items.push({
      key: item.key,
      title: typeof item.title === 'string' ? item.title : '',
    })
  }
  return items
}

export function useAgentsProcess(): AgentsProcessState {
  const [status, setStatus] = useState<AgentsProcessState['status']>('loading')
  const [model, setModel] = useState<ProcessModel | null>(null)
  const [requirements, setRequirements] = useState<AgentRequirement[]>([])
  const [error, setError] = useState('')

  const modelRef = useRef<ProcessModel | null>(null)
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
        const [body, list] = await Promise.all([
          apiGetJson<unknown>('/api/agents/process', { signal: controller.signal }),
          fetchRequirements(controller.signal),
        ])
        if (!isWanted()) return
        if (!isRecord(body) || body.ok !== true) {
          throw new Error(GENERIC_ERROR)
        }
        const nextModel = processOf(body)
        const nextRequirements = requirementsOf(list)
        inFlightRef.current = null
        modelRef.current = nextModel
        setModel(nextModel)
        setRequirements(nextRequirements)
        setStatus('ready')
        setError('')
      } catch (err) {
        if (!isWanted()) return
        inFlightRef.current = null
        // An abort is not a load failure: what is on screen stays as it is.
        if (isAbortError(err)) return
        if (modelRef.current) {
          setStatus('ready')
          setError(GENERIC_ERROR)
          return
        }
        setStatus('error')
        setModel(null)
        setRequirements([])
        setError(GENERIC_ERROR)
      }
    })()
  }, [])

  const refresh = useCallback(() => {
    if (inFlightRef.current) return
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

    const intervalId = setInterval(poll, AGENTS_PROCESS_POLL_MS) // lc-timer-ok: polls the server so Trace follows a requirement that moved
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      inFlightRef.current?.abort()
      inFlightRef.current = null
      clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [begin, refresh])

  return { status, model, requirements, error, refresh }
}
