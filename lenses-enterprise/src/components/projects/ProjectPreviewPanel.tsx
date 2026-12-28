import { Link } from 'react-router-dom'
import type { RepoPortfolioRow } from '../../lib/workspacePortfolio'
import { STUDIO_VOCAB } from '../../nav/studioVisibleCopy'

type Props = {
  row: RepoPortfolioRow
  onClose: () => void
}

function healthLabel(health: RepoPortfolioRow['health']) {
  if (health === 'at_risk') return 'At risk'
  if (health === 'watch') return 'Watch'
  return 'Healthy'
}

/** Pack §6 — project preview drawer (selection does not silently change global scope). */
export function ProjectPreviewPanel({ row, onClose }: Props) {
  const base = `/projects/${encodeURIComponent(row.name)}`
  return (
    <aside className="le-project-preview" data-testid="project-preview-panel" aria-label="Project preview">
      <div className="le-project-preview__header">
        <h2 className="le-project-preview__title">{row.name}</h2>
        <button type="button" className="le-btn le-btn--small" onClick={onClose}>
          Close
        </button>
      </div>
      <dl className="le-chat-pack__meta">
        <div>
          <dt>Health</dt>
          <dd>{healthLabel(row.health)}</dd>
        </div>
        <div>
          <dt>Standards</dt>
          <dd>{row.standardsScore != null ? row.standardsScore : '—'}</dd>
        </div>
        <div>
          <dt>Evidence flags</dt>
          <dd>{row.evidenceFlags}</dd>
        </div>
        <div>
          <dt>Working tree</dt>
          <dd>{row.dirty ? 'Uncommitted changes' : 'Clean'}</dd>
        </div>
      </dl>
      <p className="forge-support">
        Set active project explicitly from the dashboard — preview does not change planning scope.
      </p>
      <nav className="le-project-preview__links">
        <Link className="le-btn le-btn--primary" to={base}>
          Dashboard
        </Link>
        <Link className="le-btn le-btn--secondary" to={`${base}/charts`}>
          Charts
        </Link>
        <Link className="le-btn le-btn--secondary" to={`${base}/strategy`}>
          Strategy
        </Link>
        <Link className="le-btn le-btn--secondary" to={`${base}/docs-health`}>
          Docs Health
        </Link>
        <Link className="le-btn le-btn--secondary" to="/workspace-md">
          {STUDIO_VOCAB.workspaceNotes}
        </Link>
      </nav>
    </aside>
  )
}
