import { useEffect, useMemo, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { apiGetJson } from '../api/http'
import { NestedRoadmapWorkspaceFrame, PlanningClusterLocalNav, PlanningClusterPageHeader, RoadmapSectionPreview } from '../components/plan'
import { useNavigationMode } from '../nav/useNavigationMode'
import { getPlanningClusterPageIdentity } from '../nav/planningClusterPageIdentity'
import { useLensesCopilotPage } from '../hooks/useLensesCopilotPage'

type RoadmapSectionPayload = {
  ok?: boolean
  title?: string
  section_id?: string
  body_lines?: string[]
}

export function RoadmapSectionPage() {
  useLensesCopilotPage({ route: 'roadmap-section' })
  const location = useLocation()
  const { mode } = useNavigationMode()
  const pageIdentity = useMemo(
    () => getPlanningClusterPageIdentity(location.pathname, location.search, mode),
    [location.pathname, location.search, mode],
  )
  const [sp] = useSearchParams()
  const p = sp.get('p') || ''
  const section = sp.get('section') || ''
  const [payload, setPayload] = useState<RoadmapSectionPayload | null>(null)

  useEffect(() => {
    if (!p || !section) {
      setPayload(null)
      return
    }
    apiGetJson<RoadmapSectionPayload>(
      `/api/roadmap-section?p=${encodeURIComponent(p)}&section=${encodeURIComponent(section)}`,
    )
      .then(setPayload)
      .catch(() => setPayload(null))
  }, [p, section])

  return (
    <>
      <PlanningClusterLocalNav />
      <PlanningClusterPageHeader
        identity={pageIdentity}
        purpose="Structured section body from the roadmap file for the scope in the URL."
      />
      <section className="le-roadmap-section-horizon" aria-label="Roadmap horizon">
        <h2 className="le-plan-section__title">Roadmap horizon</h2>
        <p className="forge-support le-plan-section__lead">
          When <code>p</code> points at a roadmap file, the horizon view uses it as the focused roadmap; merge other
          scope params from the URL when present.
        </p>
        <NestedRoadmapWorkspaceFrame frameMinHeight="min(44vh, 24rem)" />
      </section>
      {payload?.ok ? (
        <RoadmapSectionPreview
          title={payload.title ?? section}
          bodyLines={payload.body_lines ?? []}
          sectionId={payload.section_id ?? section}
        />
      ) : null}
    </>
  )
}
