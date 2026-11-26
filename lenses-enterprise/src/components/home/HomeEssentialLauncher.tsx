import { Link } from 'react-router-dom'
import { PageHeader } from '../page'
import { STUDIO_VOCAB } from '../../nav/studioVisibleCopy'

const SPINE_LINKS = [
  { to: '/plan?tab=spec-board', label: 'Spec Flow', desc: 'OpenSpec board, Epic hub, workcells, Element' },
  { to: '/projects', label: STUDIO_VOCAB.projects, desc: 'Repos, branching, Forge runs' },
  { to: '/environments', label: 'Environments', desc: 'Fleet environment provisioning' },
  { to: '/deploy', label: 'Deploy pipeline', desc: 'Rollouts and delivery orchestration' },
  { to: '/settings/fleet', label: 'Fleet settings', desc: 'Nodes, tokens, container jobs' },
  { to: '/settings/agent-runtime', label: 'Agent runtime', desc: 'Workcell and agent inspection' },
] as const

export function HomeEssentialLauncher() {
  return (
    <>
      <PageHeader
        title={STUDIO_VOCAB.home}
        purpose="Agentic delivery spine — open a surface or enable more in Settings → Features."
        primaryAction={
          <Link className="le-btn le-btn--primary" to="/plan?tab=spec-board">
            Open Spec Flow
          </Link>
        }
        secondaryMenuItems={[
          { key: 'features', label: 'Studio features', to: '/settings/features' },
          { key: 'projects', label: STUDIO_VOCAB.projects, to: '/projects' },
        ]}
      />
      <ul className="le-list" style={{ display: 'grid', gap: '0.5rem', maxWidth: '40rem' }}>
        <li>
          <a href="/wizards" className="le-cc-link">
            <strong>Setup wizards</strong>
          </a>
          <span className="forge-support"> — GitHub, Open WebUI in Chrome and Edge, and the system agent</span>
        </li>
        {SPINE_LINKS.map((item) => (
          <li key={item.to}>
            <Link to={item.to} className="le-cc-link">
              <strong>{item.label}</strong>
            </Link>
            <span className="forge-support"> — {item.desc}</span>
          </li>
        ))}
      </ul>
    </>
  )
}