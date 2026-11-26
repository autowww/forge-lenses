import type { EnvironmentRow, TopologyEnvironmentCard, TopologyServiceNode } from './environmentTopologyModel'

type Props = {
  card: TopologyEnvironmentCard | null
  env: EnvironmentRow | null
  service: TopologyServiceNode | null
  onVersions: () => void
  onStart: () => void
  onStop: () => void
  busy: boolean
}

function stateClass(state: string): string {
  const s = state.toLowerCase()
  if (s === 'running' || s === 'ready') return 'le-env-topology__state--ok'
  if (s === 'stopped' || s === 'exited') return 'le-env-topology__state--stopped'
  if (s === 'restarting' || s === 'unhealthy') return 'le-env-topology__state--warn'
  return 'le-env-topology__state--unknown'
}

export function EnvironmentDetailPanel({ card, env, service, onVersions, onStart, onStop, busy }: Props) {
  if (!card) {
    return (
      <aside className="le-env-detail le-env-detail--empty">
        <h2>Details</h2>
        <p className="le-muted">Select an environment or service on the map to inspect status and actions.</p>
      </aside>
    )
  }

  const digest = env?.deployment?.digest
  const schema = env?.deployment?.schema_head

  return (
    <aside className="le-env-detail">
      <h2>{service ? service.label : card.title}</h2>
      {service ? (
        <>
          <p className={`le-env-detail__state ${stateClass(service.state)}`}>
            {service.state}
            {service.health ? ` · health ${service.health}` : ''}
          </p>
          <p className="le-env-detail__desc">{service.description}</p>
          {service.port ? (
            <p className="le-env-detail__meta">
              Host port <code className="le-mono">{service.port}</code>
            </p>
          ) : null}
          {service.metrics ? <p className="le-env-detail__meta">{service.metrics}</p> : null}
        </>
      ) : (
        <>
          <p className="le-env-detail__meta">{card.subtitle}</p>
          <p className={`le-env-detail__state ${stateClass(card.state)}`}>
            {card.state} — {card.running}/{card.total} services running
          </p>
          {card.gatewaySlug ? (
            <p className="le-env-detail__meta">
              Gateway <code className="le-mono">{card.gatewaySlug}</code>
            </p>
          ) : null}
        </>
      )}

      <section className="le-env-detail__section">
        <h3>Services</h3>
        <ul className="le-env-detail__service-list">
          {card.services.map((svc) => (
            <li key={svc.id}>
              <span className={`le-env-topology__dot ${stateClass(svc.state)}`} aria-hidden />
              <strong>{svc.label}</strong>
              <span className="le-muted"> — {svc.state}</span>
              <p className="le-env-detail__svc-desc">{svc.description}</p>
            </li>
          ))}
        </ul>
      </section>

      {digest || schema ? (
        <section className="le-env-detail__section">
          <h3>Deployment</h3>
          {digest ? (
            <p className="le-env-detail__meta">
              Digest <code className="le-mono">{digest.slice(0, 24)}…</code>
            </p>
          ) : null}
          {schema ? (
            <p className="le-env-detail__meta">
              Schema <code className="le-mono">{schema}</code>
            </p>
          ) : null}
        </section>
      ) : null}

      <div className="le-env-detail__actions">
        <button type="button" className="fc-btn fc-btn--secondary" disabled={busy} onClick={onVersions}>
          Version history
        </button>
        <button type="button" className="fc-btn fc-btn--secondary" disabled={busy} onClick={onStart}>
          Start stack
        </button>
        <button type="button" className="fc-btn fc-btn--secondary" disabled={busy} onClick={onStop}>
          Stop stack
        </button>
      </div>
    </aside>
  )
}
