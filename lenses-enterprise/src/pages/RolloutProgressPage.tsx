import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiGetJson } from '../api/http'
import { AuditReportPanel } from '../components/deploy/AuditReportPanel'
import { PageHeader, StatePanel } from '../components/page'
import { flowsFeatureEnabled } from '../util/experimentalFlags'

type JobStatus = {
  status?: string
  epic_id?: string
  requirement_id?: string
  worker_progress?: { phase?: string; status?: string; phases?: Array<{ name?: string; status?: string }> }
  worker_result?: { ok?: boolean; result?: { last_output?: Record<string, unknown>; epic_id?: string } }
}

export function RolloutProgressPage() {
  const { jobId } = useParams()
  const [job, setJob] = useState<JobStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const clientEnabled = flowsFeatureEnabled()

  const load = useCallback(async () => {
    if (!jobId) return
    const out = await apiGetJson<JobStatus>(`/api/deploy/job_status?job_id=${encodeURIComponent(jobId)}`)
    setJob(out)
  }, [jobId])

  useEffect(() => {
    if (!jobId) return
    const tick = () => {
      void load().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
    }
    tick()
    const id = window.setInterval(tick, 3000)
    return () => window.clearInterval(id)
  }, [jobId, load])

  if (!clientEnabled) {
    return <StatePanel variant="not_configured" title="Rollout progress" description="Enable flows feature." />
  }

  const progress = job?.worker_progress
  const phases = progress?.phases ?? []
  const audit = (job?.worker_result?.result?.last_output as Record<string, unknown> | undefined) ?? null
  const requirementId = job?.epic_id || job?.requirement_id || job?.worker_result?.result?.epic_id || ''

  return (
    <div className="le-page">
      <PageHeader title="Rollout progress" subtitle={jobId ?? ''} />
      {error ? <StatePanel variant="error" title="Error" description={error} /> : null}
      <section className="le-card">
        <p>Status: <strong>{job?.status ?? 'loading…'}</strong></p>
        {requirementId ? (
          <p>
            Requirement:{' '}
            <Link to={`/requirements/${encodeURIComponent(requirementId)}`}>{requirementId}</Link>
          </p>
        ) : null}
        {progress?.phase ? <p>Current phase: {progress.phase} ({progress.status})</p> : null}
        <ul>
          {phases.map((ph) => (
            <li key={ph.name}>{ph.name}: {ph.status}</li>
          ))}
        </ul>
      </section>
      {job?.status === 'completed' && audit ? (
        <AuditReportPanel audit={audit as Parameters<typeof AuditReportPanel>[0]['audit']} />
      ) : null}
    </div>
  )
}
