import { Link } from 'react-router-dom'
import { useWorkspace } from '../../context/WorkspaceContext'
import { publishHealthSummary } from '../../lib/publishHealthSummary'
import { SquareTile } from './SquareTile'

export function SitesSquareLanding() {
  const { state } = useWorkspace()
  const sites = state?.websites ?? []
  const rollup = publishHealthSummary(sites)

  return (
    <div className="le-sq-page" style={{ paddingBottom: 0 }}>
      <div className="le-sq-head">
        <div>
          <h1>Sites</h1>
          <p>Forge sites from your workspace scan — health and browse.</p>
        </div>
        <Link to="/websites" className="le-section-tab le-section-tab--active">All sites</Link>
      </div>
      <div className="le-sq-grid le-sq-grid--depth-2" style={{ marginBottom: '1rem' }}>
        <SquareTile
          eyebrow="Portfolio health"
          title={rollup.label}
          valueClass={rollup.tone === 'ok' ? 'le-sq-green' : 'le-sq-orange'}
          subtitle={`${sites.length} published sites`}
        />
        {sites.slice(0, 5).map((site) => (
          <SquareTile
            key={site.name}
            eyebrow={site.name}
            title="OK"
            valueClass="le-sq-green"
            subtitle="workspace site"
            to={`/websites/browse/${encodeURIComponent(site.name)}`}
          />
        ))}
      </div>
    </div>
  )
}
