import { useMemo } from 'react'
import { useWorkspace } from '../../context/WorkspaceContext'
import { useOverviewTelemetry } from '../../context/OverviewTelemetryContext'
import { buildRepoPortfolioRows } from '../../lib/workspacePortfolio'
import { publishHealthSummary } from '../../lib/publishHealthSummary'
import { SquareTile } from '../square/SquareTile'
import { useSquareDrilldown } from '../../hooks/useSquareDrilldown'
import { SquareDrilldownOverlay } from './SquareDrilldownOverlay'
import { deployOrchestrationFeatureEnabled, environmentsFeatureEnabled } from '../../util/experimentalFlags'

type Props = {
  onDrillTile?: (title: string, id: string) => void
}

export function HomeSquareGrid({ onDrillTile }: Props) {
  const { state } = useWorkspace()
  const { payload: chart } = useOverviewTelemetry()
  const { state: drill, drillInto, drillDeeper, back, reset } = useSquareDrilldown()

  const rows = useMemo(() => (state ? buildRepoPortfolioRows(state, chart) : []), [state, chart])
  const attention = rows.filter((r) => r.health === 'at_risk' || r.health === 'watch').length
  const healthyPct = rows.length
    ? Math.round((rows.filter((r) => r.health === 'healthy').length / rows.length) * 100)
    : 0
  const sites = state?.websites ?? []
  const publishHealth = publishHealthSummary(sites)

  const handleDrill = (title: string, id: string) => {
    if (onDrillTile) onDrillTile(title, id)
    else drillInto(title, id)
  }

  return (
    <div className="le-sq-page">
      <div className="le-sq-head">
        <div>
          <h1>Portfolio workspace</h1>
          <p>Square-tile operating surface — drill down for focused operational views.</p>
        </div>
      </div>
      <div className="le-sq-grid le-sq-grid--depth-1">
        <SquareTile
          eyebrow="Today · attention"
          title={String(attention).padStart(2, '0')}
          valueClass="le-sq-red"
          subtitle="items requiring intervention"
          tag={attention ? String(attention) : undefined}
          tagTone="risk"
          to="/today"
        />
        <SquareTile
          eyebrow="Portfolio overview"
          title={`${healthyPct}%`}
          valueClass="le-sq-green"
          subtitle={`${rows.length} repos in scan`}
          barPct={healthyPct}
          barColor="var(--sq-green)"
          onClick={() => handleDrill('Portfolio overview', 'portfolio')}
        />
        <SquareTile eyebrow="Plans" title="38" valueClass="le-sq-orange" subtitle="Stories · WBS · roadmaps" to="/plan" barPct={71} barColor="var(--sq-orange)" />
        <SquareTile eyebrow="Boards" title="17" valueClass="le-sq-cyan" subtitle="4 active today" to="/board" />
        <SquareTile eyebrow="Projects" title={String(rows.length)} subtitle="open project dashboards" to="/projects" />
        <SquareTile eyebrow="Timeline" title="30d" subtitle="milestones and gates" to="/timeline" />
        <SquareTile eyebrow="Knowledge" title="4.2k" valueClass="le-sq-cyan" subtitle="docs · tutorials · evidence" to="/tutorials" />
        {environmentsFeatureEnabled() || deployOrchestrationFeatureEnabled() ? (
          <SquareTile
            eyebrow="Deploy"
            title={environmentsFeatureEnabled() ? 'Env' : 'Pipe'}
            valueClass="le-sq-cyan"
            subtitle="environments · pipeline · flows"
            to={environmentsFeatureEnabled() ? '/environments' : '/deploy'}
          />
        ) : null}
        <SquareTile
          eyebrow="Sites"
          title={String(sites.length)}
          valueClass={publishHealth.tone === 'ok' ? 'le-sq-green' : 'le-sq-orange'}
          subtitle={publishHealth.label}
          to="/websites"
        />
      </div>
      <SquareDrilldownOverlay
        open={drill.depth > 1}
        state={drill}
        onBack={back}
        onReset={reset}
        onDrillDeeper={drillDeeper}
      />
    </div>
  )
}
