import { Link } from 'react-router-dom'

export type EvidencePackRow = {
  id: string
  title: string
  kind: 'evidence' | 'artifact' | 'pack' | 'packet'
  summary?: string
  href: string
}

export type EvidencePackRegistryProps = {
  rows: EvidencePackRow[]
  packCount: number
  artifactCount: number
  hitCount: number
}

/** Pack §11 — evidence-specific KPIs and unified list (no global workspace strip). */
export function EvidencePackRegistry({ rows, packCount, artifactCount, hitCount }: EvidencePackRegistryProps) {
  const linked = rows.length
  const stale = 0 // server does not expose freshness band yet — show 0, not invented
  const unlinked = Math.max(0, artifactCount - hitCount)

  return (
    <div className="le-pack-evidence" data-testid="evidence-pack-registry">
      <div className="le-home-pack__kpis" aria-label="Evidence summary">
        <Link className="le-home-pack__kpi" to="/knowledge/methodology/evidence">
          <span className="le-home-pack__kpi-label">Linked records</span>
          <span className="le-home-pack__kpi-value">{linked}</span>
          <span className="le-home-pack__kpi-hint">Proof packs and methodology rows</span>
        </Link>
        <div className="le-home-pack__kpi">
          <span className="le-home-pack__kpi-label">Review packs</span>
          <span className="le-home-pack__kpi-value">{packCount}</span>
          <span className="le-home-pack__kpi-hint">From orchestration graph</span>
        </div>
        <div className="le-home-pack__kpi">
          <span className="le-home-pack__kpi-label">Stale evidence</span>
          <span className="le-home-pack__kpi-value">{stale || '—'}</span>
          <span className="le-home-pack__kpi-hint">Unavailable until freshness API ships</span>
        </div>
        <Link className="le-home-pack__kpi" to="/knowledge/methodology/decisions">
          <span className="le-home-pack__kpi-label">Artifacts / gaps</span>
          <span className="le-home-pack__kpi-value">{unlinked}</span>
          <span className="le-home-pack__kpi-hint">Unlinked artifact estimate</span>
        </Link>
      </div>

      <div className="le-pack-evidence__toolbar">
        <h2 className="le-panel__title">Registry</h2>
        <span className="forge-support">List view — graph when orchestration UI is enabled</span>
      </div>

      <div className="le-table-wrap">
        <table className="le-table le-pack-sites-table">
          <thead>
            <tr>
              <th scope="col">Title</th>
              <th scope="col">Type</th>
              <th scope="col">Summary</th>
              <th scope="col" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.kind}-${r.id}`}>
                <td>
                  <Link to={r.href}>
                    <strong>{r.title}</strong>
                  </Link>
                </td>
                <td>{r.kind}</td>
                <td className="forge-support">{r.summary || '—'}</td>
                <td>
                  <Link className="le-btn le-btn--small" to={r.href}>
                    Open
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
