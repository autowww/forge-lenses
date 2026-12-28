import { Link } from 'react-router-dom'
import type { OverviewChartPayload } from '../../api/chartOverview'
import { sumCommitDailySevenDay } from '../../api/chartOverview'
import type { WorkspaceState } from '../../api/workspace'
import type { RepoPortfolioRow } from '../../lib/workspacePortfolio'
import { PageHeader, type PageHeaderStatusChip, StatePanel } from '../page'
import { PortfolioAttentionStrip } from './PortfolioAttentionStrip'
import { STUDIO_VOCAB } from '../../nav/studioVisibleCopy'
import '../../styles/studio-shell-v2.css'

type Props = {
  state: WorkspaceState
  rows: RepoPortfolioRow[]
  chart: OverviewChartPayload | null
  chartError: boolean
  chartLoading: boolean
  hasCharge: boolean
  scanLabel: string
}

function countAttention(rows: RepoPortfolioRow[]) {
  return rows.filter((r) => r.health === 'at_risk' || r.health === 'watch').length
}

function KpiCard({
  label,
  value,
  hint,
  to,
  tone,
}: {
  label: string
  value: string | number
  hint: string
  to?: string
  tone?: 'warn' | 'ok' | 'muted'
}) {
  const inner = (
    <>
      <span className="le-home-pack__kpi-label">{label}</span>
      <span className={`le-home-pack__kpi-value${tone ? ` le-home-pack__kpi-value--${tone}` : ''}`}>{value}</span>
      <span className="le-home-pack__kpi-hint">{hint}</span>
    </>
  )
  if (to) {
    return (
      <Link className="le-home-pack__kpi" to={to}>
        {inner}
      </Link>
    )
  }
  return <div className="le-home-pack__kpi">{inner}</div>
}

/**
 * Pack-aligned Home (04-spec §1) — decision dashboard behind LENSES_HOME_DECISION_DASHBOARD.
 * Decomposes the legacy long-scroll overview; deep bands live on Projects, Publish, and Knowledge routes.
 */
export function HomePackOverview({
  state,
  rows,
  chart,
  chartError,
  chartLoading,
  hasCharge,
  scanLabel,
}: Props) {
  const sitesCount = state.websites?.length ?? 0
  const repoCount = rows.length
  const attention = countAttention(rows)
  const commits7d = chart && !chartError ? sumCommitDailySevenDay(chart) : null

  const statusChips: PageHeaderStatusChip[] = []
  if (!state.resolved_at) {
    statusChips.push({ label: 'No scan recorded', tone: 'warn' })
  } else if (chartError) {
    statusChips.push({ label: 'Charts partial', tone: 'warn' })
  } else if (chartLoading) {
    statusChips.push({ label: 'Loading signals…', tone: 'muted' })
  } else {
    statusChips.push({ label: 'Signals ready', tone: 'ok' })
  }

  const noScan = !state.resolved_at

  return (
    <div className="le-home-pack" data-testid="home-pack-overview">
      <PageHeader
        title="Workspace overview"
        purpose="Is the workspace healthy, what needs attention, and where should you go next?"
        freshness={
          state.resolved_at ? (
            <>
              Last scan: <time dateTime={state.resolved_at}>{scanLabel}</time>
            </>
          ) : (
            'Last scan: not recorded'
          )
        }
        statusChips={statusChips}
        primaryAction={
          <Link className="le-btn le-btn--primary" to="/plan?tab=today">
            Open {STUDIO_VOCAB.today}
          </Link>
        }
        secondaryMenuItems={[
          { key: 'projects', label: STUDIO_VOCAB.projects, to: '/projects' },
          { key: 'docs-health', label: 'Docs Health (per project)', to: '/projects' },
          { key: 'portfolio', label: 'Portfolio report', to: '/overview/charts' },
        ]}
      />

      {noScan ? (
        <StatePanel
          variant="empty"
          title="Workspace not scanned yet"
          description="Metrics and attention queues need a successful workspace scan before they can surface here."
          actions={
            <Link className="le-btn le-btn--primary" to="/projects">
              Open {STUDIO_VOCAB.projects}
            </Link>
          }
        />
      ) : null}

      <div className="le-home-pack__kpis" aria-label="Executive KPIs">
        <KpiCard
          label="Repositories"
          value={repoCount}
          hint="Tracked git roots in this workspace"
          to="/projects"
        />
        <KpiCard
          label="Published sites"
          value={sitesCount}
          hint="Static or Firebase sites indexed"
          to="/websites"
        />
        <KpiCard
          label="Commits (7d)"
          value={commits7d != null ? commits7d : chartError ? '—' : '…'}
          hint={chartError ? 'Chart data unavailable' : 'Across indexed repositories'}
          to="/overview/charts"
        />
        <KpiCard
          label="Needs attention"
          value={attention}
          hint={attention > 0 ? 'At risk or watch' : 'No critical issues'}
          to={attention > 0 ? '/projects?filter=attention' : '/projects'}
          tone={attention > 0 ? 'warn' : 'ok'}
        />
      </div>

      <div className="le-home-pack__split">
        <div className="le-home-pack__attention">
          {attention > 0 ? (
            <PortfolioAttentionStrip rows={rows} />
          ) : (
            <section className="le-panel le-home-pack__healthy" aria-label="Attention queue">
              <h2 className="le-panel__title">Attention queue</h2>
              <p className="forge-support">No critical issues from the latest scan.</p>
            </section>
          )}
        </div>
        <aside className="le-home-pack__activity" aria-label="Recent activity">
          <h2 className="le-panel__title">Recent activity</h2>
          <ul className="le-home-pack__activity-list">
            <li>
              <strong>Workspace scan</strong>
              <span>{scanLabel}</span>
            </li>
            {hasCharge ? (
              <li>
                <strong>Charge artifact</strong>
                <span>
                  <Link to="/plan?tab=today">Open {STUDIO_VOCAB.today}</Link>
                </span>
              </li>
            ) : null}
            {sitesCount > 0 ? (
              <li>
                <strong>Published sites</strong>
                <span>
                  {sitesCount} indexed — <Link to="/websites">Sites hub</Link>
                </span>
              </li>
            ) : null}
            <li>
              <strong>Documentation health</strong>
              <span>
                Per-project — open a project&apos;s <Link to="/projects">Docs Health</Link> from Explore.
              </span>
            </li>
          </ul>
        </aside>
      </div>

      <nav className="le-home-pack__quick" aria-label="Quick actions">
        <Link className="le-btn le-btn--secondary" to="/plan?tab=today">
          {STUDIO_VOCAB.today}
        </Link>
        <Link className="le-btn le-btn--secondary" to="/board">
          {STUDIO_VOCAB.boards}
        </Link>
        <Link className="le-btn le-btn--secondary" to="/projects">
          {STUDIO_VOCAB.projects}
        </Link>
        <Link className="le-btn le-btn--secondary" to="/websites">
          Sites
        </Link>
      </nav>

      <details className="le-home-pack__portfolio-details">
        <summary>Portfolio summary (expanded report)</summary>
        <p className="forge-support">
          Full repository-health tables, standards coverage, and historical charts live on dedicated routes — not on
          this overview.
        </p>
        <p>
          <Link to="/overview/charts">Open portfolio charts</Link>
          {' · '}
          <Link to="/projects">Open {STUDIO_VOCAB.projects}</Link>
          {' · '}
          <Link to="/knowledge/methodology/evidence">{STUDIO_VOCAB.methodologyEvidenceRegistry}</Link>
        </p>
      </details>
    </div>
  )
}
