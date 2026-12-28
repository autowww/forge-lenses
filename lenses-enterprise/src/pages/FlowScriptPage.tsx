import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { apiGetJson, apiPostJson, ApiError } from '../api/http'
import { RolloutConflictNotice } from '../components/deploy/RolloutConflictNotice'
import { PageHeader, StatePanel } from '../components/page'
import { flowsFeatureEnabled } from '../util/experimentalFlags'

type FlowMeta = { id: string; title?: string; category?: string; description?: string }

export function FlowScriptPage() {
  const navigate = useNavigate()
  const { flowId: routeFlowId } = useParams()
  const [searchParams] = useSearchParams()
  const flowFromQuery = searchParams.get('flow')
  const [flows, setFlows] = useState<FlowMeta[]>([])
  const [selectedId, setSelectedId] = useState(routeFlowId ?? 'market-studio-rollout')
  const [flowDoc, setFlowDoc] = useState<Record<string, unknown> | null>(null)
  const [environment, setEnvironment] = useState('prod')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [conflictError, setConflictError] = useState<unknown>(null)

  const clientEnabled = flowsFeatureEnabled()

  const loadFlows = useCallback(async () => {
    const out = await apiGetJson<{ flows?: FlowMeta[] }>('/api/deploy/flows')
    setFlows(out.flows ?? [])
  }, [])

  const loadFlow = useCallback(async (fid: string) => {
    const out = await apiGetJson<{ flow?: Record<string, unknown> }>(
      `/api/deploy/flow_script?flow_id=${encodeURIComponent(fid)}`,
    )
    setFlowDoc(out.flow ?? null)
  }, [])

  useEffect(() => {
    void loadFlows().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }, [loadFlows])

  useEffect(() => {
    if (selectedId) void loadFlow(selectedId).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }, [selectedId, loadFlow])

  useEffect(() => {
    if (routeFlowId) setSelectedId(routeFlowId)
    else if (flowFromQuery) setSelectedId(flowFromQuery)
  }, [routeFlowId, flowFromQuery])

  const flowJson = useMemo(() => (flowDoc ? JSON.stringify(flowDoc, null, 2) : ''), [flowDoc])

  const onRun = async () => {
    setBusy(true)
    setConflictError(null)
    setError(null)
    try {
      const out = await apiPostJson<{ job_id?: string }>('/api/deploy/deploy', {
        project: 'forge-market',
        environment,
        flow_id: selectedId,
        inputs: { environment },
      })
      if (out.job_id) navigate(`../rollouts/${out.job_id}`)
    } catch (e: unknown) {
      if (e instanceof ApiError && e.status === 409) setConflictError(e)
      else setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  if (!clientEnabled) {
    return (
      <StatePanel
        variant="not_configured"
        title="Infra flows"
        description="Enable VITE_EXPERIMENTAL_FLOWS=1 or deploy orchestration."
      />
    )
  }

  return (
    <div className="le-page">
      <PageHeader title="Infra flow scripts" subtitle="View and run lmeta rollout/backup flows via Fleet." />
      {error ? <StatePanel variant="error" title="Error" description={error} /> : null}
      <RolloutConflictNotice error={conflictError} environment={environment} />
      <div style={{ display: 'grid', gridTemplateColumns: '16rem 1fr 14rem', gap: '1rem' }}>
        <aside className="le-card">
          <h3>Flows</h3>
          <ul>
            {flows.map((f) => (
              <li key={f.id}>
                <button type="button" className="fc-btn fc-btn--link" onClick={() => setSelectedId(f.id)}>
                  {f.title ?? f.id}
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <section className="le-card">
          <h3>{selectedId}</h3>
          <pre style={{ maxHeight: '28rem', overflow: 'auto', fontSize: '0.8rem' }}>{flowJson}</pre>
        </section>
        <aside className="le-card">
          <label>
            Environment
            <input value={environment} onChange={(e) => setEnvironment(e.target.value)} />
          </label>
          <button type="button" className="fc-btn fc-btn--primary" disabled={busy} onClick={() => void onRun()}>
            Run flow
          </button>
        </aside>
      </div>
    </div>
  )
}
