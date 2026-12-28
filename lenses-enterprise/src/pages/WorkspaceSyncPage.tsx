import { useCallback, useEffect, useState } from 'react'
import { apiGetJson, apiPostJson } from '../api/http'
import { PageHeader, StatePanel } from '../components/page'

type SyncStep = {
  id?: string
  title?: string
  summary?: string
  status?: string
  confirm_required?: boolean
  blocked?: boolean
  block_reason?: string
  log_tail?: string
}

type SyncRun = {
  ok?: boolean
  id?: string
  title?: string
  status?: string
  dry_run?: boolean
  percent?: number
  current_step?: string
  fault_code?: string
  fault_summary?: string
  rollback_available?: boolean
  actions?: string[]
  steps?: SyncStep[]
  log_tail?: string
}

type ScanSummary = {
  repo_count?: number
  dirty_count?: number
  ahead_count?: number
  behind_count?: number
}

export function WorkspaceSyncPage() {
  const [scanSummary, setScanSummary] = useState<ScanSummary | null>(null)
  const [run, setRun] = useState<SyncRun | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const loadScan = useCallback(async () => {
    const data = await apiGetJson<{ summary?: ScanSummary }>('/api/workspace-sync/scan')
    setScanSummary(data.summary ?? null)
  }, [])

  const refreshRun = useCallback(async (runId: string) => {
    const data = await apiGetJson<SyncRun>(`/api/workspace-sync/runs/${encodeURIComponent(runId)}`)
    setRun(data)
  }, [])

  useEffect(() => {
    void loadScan().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }, [loadScan])

  useEffect(() => {
    if (!run?.id) return
    if (run.status !== 'running' && run.status !== 'rolling_back') return
    const id = window.setInterval(() => {
      void refreshRun(run.id as string).catch(() => undefined)
    }, 1500)
    return () => window.clearInterval(id)
  }, [run?.id, run?.status, refreshRun])

  async function startRun(dryRun: boolean) {
    if (!dryRun) {
      const ok = window.confirm(
        'Start a real sync? This will commit, push, merge where clean, and run deploy steps after you confirm each one.',
      )
      if (!ok) return
    }
    setBusy(true)
    setError(null)
    try {
      const created = await apiPostJson<SyncRun>('/api/workspace-sync/runs', { dry_run: dryRun })
      setRun(created)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function confirmStep() {
    if (!run?.id) return
    setBusy(true)
    setError(null)
    try {
      const next = await apiPostJson<SyncRun>(
        `/api/workspace-sync/runs/${encodeURIComponent(run.id)}/step`,
        { confirm: true, dry_run: run.dry_run !== false },
      )
      setRun(next)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function rollback() {
    if (!run?.id) return
    setBusy(true)
    setError(null)
    try {
      const next = await apiPostJson<SyncRun>(
        `/api/workspace-sync/runs/${encodeURIComponent(run.id)}/rollback`,
        { confirm: true },
      )
      setRun(next)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const actions = run?.actions ?? []
  const percent = run?.percent ?? 0

  return (
    <div className="le-page">
      <PageHeader
        title="Workspace sync"
        purpose="Watch a YAML-driven cleanup run: progress, faults, and rollback."
        subtitle="Steps and deploy recipes come from the server catalog. This page only shows run state."
      />
      {error ? <StatePanel variant="error" title="Workspace sync" description={error} /> : null}
      <section className="le-card">
        <p className="forge-support">
          Repos {scanSummary?.repo_count ?? '—'} · dirty {scanSummary?.dirty_count ?? '—'} · ahead{' '}
          {scanSummary?.ahead_count ?? '—'} · behind {scanSummary?.behind_count ?? '—'}
        </p>
        <div className="le-form-row">
          <button type="button" className="le-btn" disabled={busy} onClick={() => void loadScan()}>
            Scan
          </button>
          <button type="button" className="le-btn" disabled={busy} onClick={() => void startRun(true)}>
            {busy ? 'Working…' : 'Start dry-run'}
          </button>
          <button type="button" className="le-btn le-btn--primary" disabled={busy} onClick={() => void startRun(false)}>
            {busy ? 'Working…' : 'Start sync'}
          </button>
          <button
            type="button"
            className="le-btn"
            disabled={busy || !run?.id || !actions.includes('confirm')}
            onClick={() => void confirmStep()}
          >
            {busy ? 'Working…' : 'Confirm next step'}
          </button>
          <button
            type="button"
            className="le-btn"
            disabled={busy || !run?.rollback_available || !actions.includes('rollback')}
            onClick={() => void rollback()}
          >
            Rollback
          </button>
        </div>
      </section>
      {run ? (
        <section className="le-card" aria-label="Sync run progress">
          <p>
            <strong>{run.title}</strong> · {run.status} · {percent}% · {run.current_step || '—'}
          </p>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            style={{ height: 8, background: 'rgba(255,255,255,0.12)', borderRadius: 4 }}
          >
            <div style={{ width: `${percent}%`, height: 8, background: '#38bdf8', borderRadius: 4 }} />
          </div>
          {run.fault_summary ? (
            <StatePanel variant="error" title={run.fault_code || 'Fault'} description={run.fault_summary} />
          ) : null}
          <ol>
            {(run.steps ?? []).map((step) => (
              <li key={step.id}>
                {step.title || step.id} — {step.status}
                {step.summary ? <span className="forge-support"> · {step.summary}</span> : null}
              </li>
            ))}
          </ol>
          <pre className="forge-support" style={{ whiteSpace: 'pre-wrap' }}>
            {run.log_tail || ''}
          </pre>
        </section>
      ) : (
        <StatePanel
          variant="not_configured"
          title="No run yet"
          description="Start a dry-run to write a progress record and walk the catalog steps."
        />
      )}
    </div>
  )
}
