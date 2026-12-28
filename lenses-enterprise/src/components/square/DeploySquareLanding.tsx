import { SquareTile } from './SquareTile'
import { deployOrchestrationFeatureEnabled, environmentsFeatureEnabled, flowsFeatureEnabled } from '../../util/experimentalFlags'

export function DeploySquareLanding() {
  return (
    <div className="le-sq-page" style={{ paddingBottom: 0 }}>
      <div className="le-sq-head">
        <div>
          <h1>Deploy</h1>
          <p>Fleet environments, delivery pipeline, and infra flow scripts.</p>
        </div>
      </div>
      <div className="le-sq-grid le-sq-grid--depth-2" style={{ marginBottom: '1rem' }}>
        {environmentsFeatureEnabled() ? (
          <SquareTile eyebrow="Environments" title="Map" valueClass="le-sq-cyan" subtitle="compose stacks · health · versions" to="/environments" />
        ) : null}
        {deployOrchestrationFeatureEnabled() ? (
          <SquareTile eyebrow="Delivery" title="Pipe" valueClass="le-sq-orange" subtitle="promote · rollout · health" to="/deploy" />
        ) : null}
        {flowsFeatureEnabled() ? (
          <SquareTile eyebrow="Flow scripts" title="lmeta" valueClass="le-sq-green" subtitle="infra rollout catalog" to="/flows" />
        ) : null}
      </div>
    </div>
  )
}
