import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { apiGetJson, qs } from '../api/http'
import { PageHeader, StatePanel } from '../components/page'
import { SpecFlowBoard, type SpecFlowCard } from '../components/plan/SpecFlowBoard'
import { useWorkspace } from '../context/WorkspaceContext'
import { getStudioBuildTime } from '../util/studioBuildInfo'

type Board = {
  ok?: boolean
  profile?: string
  columns?: { id: string; label: string }[]
  cards?: SpecFlowCard[]
  error?: string
}

export function RequirementsPage() {
  const navigate = useNavigate()
  const { state } = useWorkspace()
  const [sp, setSp] = useSearchParams()
  const wbsList = state?.wbs ?? []
  const wbsP = sp.get('wbs_p') || wbsList[0]?.rel_path || ''
  const repo =
    sp.get('repo') || wbsList.find((item) => item.rel_path === wbsP)?.repo_hint || ''
  const linkRun = sp.get('linkRun') || ''
  const [board, setBoard] = useState<Board | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [studioStale, setStudioStale] = useState(false)

  useEffect(() => {
    if (sp.get('wbs_p') || !wbsList[0]?.rel_path) return
    const next = new URLSearchParams(sp)
    next.set('wbs_p', wbsList[0].rel_path)
    if (!next.get('repo') && wbsList[0].repo_hint) next.set('repo', wbsList[0].repo_hint)
    setSp(next, { replace: true })
  }, [sp, setSp, wbsList])

  useEffect(() => {
    const local = getStudioBuildTime()
    if (!local) return
    let cancelled = false
    void fetch(`/studio/studio-build-meta.json?_=${Date.now()}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { studioBuildTime?: string } | null) => {
        if (cancelled || !body?.studioBuildTime) return
        setStudioStale(body.studioBuildTime !== local)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!wbsP) {
      setBoard(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    const query = qs({ wbs_p: wbsP, repo: repo || undefined })
    void apiGetJson<Board>(`/api/epic-spec-board${query}`)
      .then((payload) => {
        if (!cancelled) setBoard(payload)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [repo, wbsP])

  const cards = board?.cards ?? []
  const blockers = useMemo(
    () => cards.filter((card) => (card.overlays ?? []).includes('blocked')),
    [cards],
  )

  const openRequirement = (id: string) => {
    const next = new URLSearchParams()
    if (wbsP) next.set('wbs_p', wbsP)
    if (repo) next.set('repo', repo)
    if (linkRun) next.set('linkRun', linkRun)
    const suffix = next.toString()
    navigate(`/requirements/${encodeURIComponent(id)}${suffix ? `?${suffix}` : ''}`)
  }

  return (
    <>
      <PageHeader
        title="Requirements"
        purpose="OpenSpec changes that need a person, plus blockers that are not a spec."
      />
      {linkRun ? (
        <p className="forge-support" role="status">
          Choose the OpenSpec change for run <code className="le-mono">{linkRun}</code>. Linking is stored in this
          browser.
        </p>
      ) : null}
      <section aria-label="Needs you">
        <h2 className="le-panel__title">Needs you</h2>
        <ul className="le-list">
          {blockers.map((card) => (
            <li key={card.epic_id}>
              <button type="button" className="le-btn le-btn--small" onClick={() => openRequirement(card.epic_id)}>
                {card.epic_id}
              </button>{' '}
              Unfinished gate
              {card.title ? ` — ${card.title}` : ''}
            </li>
          ))}
          {studioStale ? <li>Studio not reloaded — a newer build is on disk.</li> : null}
          {!blockers.length && !studioStale ? <li>No non-spec blockers in this WBS.</li> : null}
        </ul>
      </section>
      {error ? <StatePanel variant="error" title="Requirements could not be loaded" description={error} /> : null}
      {!wbsP && !loading ? (
        <StatePanel
          variant="empty"
          title="No WBS in this workspace"
          description="Requirements open from a WBS file. Scan the workspace, then return here."
        />
      ) : null}
      {loading ? <p className="forge-support">Loading the spec board…</p> : null}
      {board?.profile === 'epic' ? (
        <SpecFlowBoard
          columns={board.columns ?? []}
          cards={cards}
          wbsP={wbsP}
          repo={repo}
          onSelect={openRequirement}
          onTransitionComplete={() => {
            const query = qs({ wbs_p: wbsP, repo: repo || undefined })
            void apiGetJson<Board>(`/api/epic-spec-board${query}`).then(setBoard).catch(() => undefined)
          }}
        />
      ) : null}
      {board && board.profile && board.profile !== 'epic' && !loading ? (
        <p className="forge-support">
          This WBS is not on the Epic execution profile. Open <Link to="/plan?tab=plan">Plan</Link> for the Spark view.
        </p>
      ) : null}
    </>
  )
}
