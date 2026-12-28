import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiGetJson, apiPostJson, ApiError } from '../../api/http'
import { RolloutConflictNotice } from '../deploy/RolloutConflictNotice'

type VersionRow = {
  id: string
  schema_head?: string
  image_digest?: string
  git_ref?: string
  created_at?: number
  status?: string
}

export function EnvironmentVersionsDrawer({
  environmentId,
  open,
  onClose,
}: {
  environmentId: string
  open: boolean
  onClose: () => void
}) {
  const navigate = useNavigate()
  const [rows, setRows] = useState<VersionRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [conflictError, setConflictError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!environmentId) return
    try {
      const out = await apiGetJson<{ versions?: VersionRow[] }>(
        `/api/environments/${encodeURIComponent(environmentId)}/versions`,
      )
      setRows(out.versions ?? [])
      setError(null)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [environmentId])

  useEffect(() => {
    if (open) void load()
  }, [open, load])

  const onRollback = async (versionId: string) => {
    setBusy(true)
    setConflictError(null)
    try {
      const out = await apiPostJson<{ job_id?: string; id?: string }>(
        `/api/environments/${encodeURIComponent(environmentId)}/rollback`,
        { target_version: versionId },
      )
      const jobId = out.job_id ?? out.id
      if (jobId) navigate(`../rollouts/${jobId}`)
      onClose()
    } catch (e: unknown) {
      if (e instanceof ApiError && e.status === 409) setConflictError(e)
      else setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  if (!open) return null

  return (
    <div className="ks-modal-backdrop" role="dialog" aria-modal="true">
      <div className="ks-card" style={{ maxWidth: '42rem', margin: '4rem auto' }}>
        <h2>Version history — {environmentId}</h2>
        {error ? <p className="le-error">{error}</p> : null}
        <RolloutConflictNotice error={conflictError} environment={environmentId} />
        <table className="le-table">
          <thead>
            <tr>
              <th>Version</th>
              <th>Schema</th>
              <th>Digest</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.id.slice(0, 8)}</td>
                <td>{row.schema_head ?? '—'}</td>
                <td>{row.image_digest ? `${row.image_digest.slice(0, 12)}…` : '—'}</td>
                <td>{row.status ?? '—'}</td>
                <td>
                  {row.status !== 'active' ? (
                    <button
                      type="button"
                      className="fc-btn fc-btn--secondary"
                      disabled={busy}
                      onClick={() => void onRollback(row.id)}
                    >
                      Rollback
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" className="fc-btn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
