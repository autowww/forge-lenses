import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { apiGetJson, qs } from '../api/http'
import { EpicHubPanel, type RequirementPanelId } from '../components/plan/EpicHubPanel'
import { PageHeader, StatePanel } from '../components/page'
import { requirementPath } from '../features/clear/api/requirements'
import {
  isRequirementKey,
  legacyPanelForSection,
  sectionForLegacyPanel,
} from '../features/clear/requirement/legacyRecordScope'
import { useLegacyKeyScope } from '../features/clear/requirement/useLegacyKeyScope'
import { linkRunToRequirement } from '../nav/destUxRoutes'

const PANELS: { id: RequirementPanelId; label: string }[] = [
  { id: 'spec', label: 'Spec' },
  { id: 'breakdown', label: 'Breakdown' },
  { id: 'agent', label: 'Agent' },
  { id: 'evidence', label: 'Evidence' },
  { id: 'ship', label: 'Ship' },
]

type Milestone = {
  epic_key?: string
  title?: string
  stories?: { id: string; title?: string; task_count?: number }[]
}

export function RequirementPage() {
  const { id = '', section } = useParams()
  const routeId = decodeURIComponent(id)
  const keyForm = isRequirementKey(routeId)
  const keyScope = useLegacyKeyScope(keyForm ? routeId : null)
  const navigate = useNavigate()
  const [sp, setSp] = useSearchParams()
  const queryWbs = sp.get('wbs_p') || ''
  const queryRepo = sp.get('repo') || ''
  const linkRun = sp.get('linkRun') || ''
  const epicId = keyForm ? keyScope.scope?.epicId || '' : routeId
  const wbsP = keyForm ? queryWbs || keyScope.scope?.wbsP || '' : queryWbs
  const repo = keyForm ? queryRepo || keyScope.scope?.repo || '' : queryRepo
  const panelFromQuery = PANELS.find((item) => item.id === sp.get('panel'))?.id ?? null
  const panel: RequirementPanelId = panelFromQuery ?? legacyPanelForSection(section) ?? 'spec'
  const recordReady = !keyForm || keyScope.status === 'ready'
  const [hub, setHub] = useState<Record<string, unknown> | null>(null)
  const [stories, setStories] = useState<Milestone['stories']>([])
  const [elementRoom, setElementRoom] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [linked, setLinked] = useState(false)

  const load = useCallback(() => {
    if (!recordReady || !wbsP || !epicId) return
    const query = qs({ id: epicId, wbs_p: wbsP, repo: repo || undefined })
    void apiGetJson<Record<string, unknown>>(`/api/epic-hub${query}`)
      .then(setHub)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
    void apiGetJson<Record<string, unknown>>(`/api/plan-spine${qs({ wbs_p: wbsP, repo: repo || undefined })}`)
      .then((spine) => {
        const milestones = ((spine.plan as { milestones?: Milestone[] } | undefined)?.milestones ?? [])
        const match = milestones.find((item) => (item.epic_key || '').toUpperCase() === epicId.toUpperCase())
        setStories(match?.stories ?? [])
      })
      .catch(() => setStories([]))
    void apiGetJson<Record<string, unknown>>(`/api/epic-spec-board${qs({ wbs_p: wbsP, repo: repo || undefined })}`)
      .then((board) => {
        const cards = (board.cards as { epic_id?: string; element_url?: string }[] | undefined) ?? []
        const card = cards.find((item) => (item.epic_id || '').toUpperCase() === epicId.toUpperCase())
        setElementRoom(card?.element_url || '')
      })
      .catch(() => setElementRoom(''))
  }, [epicId, recordReady, repo, wbsP])

  useEffect(() => {
    load()
  }, [load])

  const scope = useMemo(() => {
    const next = new URLSearchParams()
    if (wbsP) next.set('wbs_p', wbsP)
    if (repo) next.set('repo', repo)
    if (linkRun && !linked) next.set('linkRun', linkRun)
    return next
  }, [linkRun, linked, repo, wbsP])

  const selectPanel = (next: RequirementPanelId) => {
    if (keyForm) {
      const params = new URLSearchParams(sp)
      params.delete('panel')
      const path = requirementPath(routeId, sectionForLegacyPanel(next))
      const search = params.toString()
      navigate(search ? `${path}?${search}` : path, { replace: true })
      return
    }
    const params = new URLSearchParams(scope)
    params.set('panel', next)
    setSp(params, { replace: true })
  }

  const requirementsHref = keyForm
    ? '/requirements'
    : `/requirements${scope.toString() ? `?${scope.toString()}` : ''}`

  return (
    <>
      <PageHeader
        title={epicId || 'Requirement'}
        purpose="One OpenSpec change across spec, breakdown, agent, evidence, and ship."
        preface={<Link to={requirementsHref}>← Requirements</Link>}
      />
      <nav aria-label="Requirement panels" className="le-form-row">
        {PANELS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`le-btn${panel === item.id ? ' le-btn--primary' : ''}`}
            onClick={() => selectPanel(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
      {keyForm && keyScope.status === 'loading' ? (
        <StatePanel variant="loading" title="Loading requirement" />
      ) : null}
      {!keyForm && !wbsP ? (
        <StatePanel
          variant="empty"
          title="Missing WBS scope"
          description="Open this requirement from the requirements inbox so the WBS and repository stay on the URL."
          actions={<Link to="/requirements">Requirements</Link>}
        />
      ) : null}
      {keyForm && keyScope.status === 'error' ? (
        <StatePanel variant="error" title="Requirement could not be loaded" description={keyScope.error} />
      ) : null}
      {error ? <StatePanel variant="error" title="Requirement could not be loaded" description={error} /> : null}
      {recordReady && wbsP && hub?.ok ? (
        <EpicHubPanel
          hub={hub}
          epicId={epicId}
          wbsP={wbsP}
          repo={repo}
          activePanel={panel}
          stories={stories}
          elementRoom={elementRoom}
          linkedRunId={linked ? '' : linkRun}
          onLinkRun={
            linkRun
              ? () => {
                  linkRunToRequirement(linkRun, epicId)
                  setLinked(true)
                }
              : undefined
          }
          onRefreshComplete={load}
        />
      ) : null}
      {recordReady && wbsP && hub && hub.ok === false ? (
        <StatePanel
          variant="error"
          title="Requirement not found"
          description={String(hub.error || 'The epic hub did not return this change.')}
        />
      ) : null}
    </>
  )
}
