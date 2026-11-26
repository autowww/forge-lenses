import type { DocManagementSessionSummary } from '../../api/docManagement'

type Props = {
  sessions: DocManagementSessionSummary[]
}

/** Pack §14 — hub KPI strip from real session fields. */
export function DocManagementPackSummary({ sessions }: Props) {
  const active = sessions.filter((s) => s.status === 'active' || s.status === 'running').length
  const blocked = sessions.filter((s) => (s.workflow_stage || '').toLowerCase().includes('block')).length
  const draft = sessions.filter((s) => (s.workflow_stage || 'draft') === 'draft').length

  return (
    <div className="le-home-pack__kpis le-pack-doc-mgmt" data-testid="doc-management-pack-summary" aria-label="Session summary">
      <div className="le-home-pack__kpi">
        <span className="le-home-pack__kpi-label">Sessions</span>
        <span className="le-home-pack__kpi-value">{sessions.length}</span>
        <span className="le-home-pack__kpi-hint">Governed hydration runs</span>
      </div>
      <div className="le-home-pack__kpi">
        <span className="le-home-pack__kpi-label">Active</span>
        <span className="le-home-pack__kpi-value">{active}</span>
        <span className="le-home-pack__kpi-hint">Running or in progress</span>
      </div>
      <div className="le-home-pack__kpi">
        <span className="le-home-pack__kpi-label">Draft</span>
        <span className="le-home-pack__kpi-value">{draft}</span>
        <span className="le-home-pack__kpi-hint">Not yet promoted</span>
      </div>
      <div className="le-home-pack__kpi">
        <span className="le-home-pack__kpi-label">Blocked</span>
        <span className={`le-home-pack__kpi-value${blocked > 0 ? ' le-home-pack__kpi-value--warn' : ''}`}>{blocked}</span>
        <span className="le-home-pack__kpi-hint">Stage contains “block”</span>
      </div>
    </div>
  )
}
