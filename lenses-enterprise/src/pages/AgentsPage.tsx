import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiGetJson, qs } from '../api/http'
import { AgentRuntimeInspectPage } from './AgentRuntimeInspectPage'
import { NestedPageContext, PageHeader, StatePanel } from '../components/page'
import { useWorkspace } from '../context/WorkspaceContext'
import { nextElementReply, readLinkedRuns, requirementIdFromRecord } from '../nav/destUxRoutes'

type Card = {
  epic_id?: string
  title?: string
  column?: string
  change_slug?: string
  overlays?: string[]
  element_url?: string
  validate_ok?: boolean
}

type AgentRow = {
  key: string
  run: string
  requirementId: string
  verdict: string
  needsApproval: boolean
  elementRoom: string
  nextReply: string
  repo: string
  kind: 'openspec' | 'blocker' | 'unlinked'
}

export function AgentsPage() {
  const { state } = useWorkspace()
  const [rows, setRows] = useState<AgentRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const wbs = (state?.wbs ?? []).slice(0, 8)
    const projects = (state?.children ?? []).filter((child) => child.is_git !== false).slice(0, 8)
    if (!state) return

    setLoading(true)
    const boardCalls = wbs.map(async (item) => {
      const repo = item.repo_hint || ''
      const board = await apiGetJson<{ cards?: Card[] }>(
        `/api/epic-spec-board${qs({ wbs_p: item.rel_path, repo: repo || undefined })}`,
      )
      return (board.cards ?? []).map((card): AgentRow => {
        const overlays = card.overlays ?? []
        const blocked = overlays.includes('blocked')
        const requirementId = card.epic_id || ''
        return {
          key: `${repo}:${requirementId}`,
          run: card.change_slug || requirementId,
          requirementId,
          verdict: blocked ? 'blocked' : card.validate_ok ? 'green' : card.column || '—',
          needsApproval: card.column === 'charged',
          elementRoom: card.element_url || '',
          nextReply: nextElementReply({ column: card.column, overlays }),
          repo,
          kind: blocked ? 'blocker' : 'openspec',
        }
      })
    })
    const runCalls = projects.map(async (child) => {
      const name = child.name
      const payload = await apiGetJson<{ runs?: { forge_run_id?: string; forge_run?: Record<string, unknown> | null }[] }>(
        `/api/project/${encodeURIComponent(name)}/forge-runs`,
      )
      const linked = readLinkedRuns()
      return (payload.runs ?? []).map((run): AgentRow => {
        const record = run.forge_run ?? null
        const stored = run.forge_run_id ? linked[run.forge_run_id] : ''
        const requirementId = stored || requirementIdFromRecord(record)
        const status = String(record?.status || record?.decision_state || '')
        return {
          key: `${name}:${run.forge_run_id || 'run'}`,
          run: run.forge_run_id || 'run',
          requirementId,
          verdict: status || '—',
          needsApproval: status === 'proposed' || status === 'pending',
          elementRoom: record && typeof record.element_url === 'string' ? record.element_url : '',
          nextReply: nextElementReply({
            column: status === 'approved' ? 'verify' : status,
            workcellResult: record,
          }),
          repo: name,
          kind: requirementId ? 'openspec' : 'unlinked',
        }
      })
    })

    void Promise.all([...boardCalls, ...runCalls].map((call) => call.catch(() => [] as AgentRow[])))
      .then((groups) => {
        if (cancelled) return
        setRows(groups.flat())
        setError(null)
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
  }, [state])

  return (
    <>
      <PageHeader
        title="Agents"
        purpose="Workcell runs, verdicts, and the next reply to send in Element. Model setup stays in Settings."
        secondaryMenuItems={[
          { key: 'llm', to: '/settings/llm', label: 'LLM' },
          { key: 'fleet', to: '/settings/fleet', label: 'Fleet' },
        ]}
      />
      {error ? <StatePanel variant="error" title="Agents could not be loaded" description={error} /> : null}
      {loading ? <p className="forge-support">Loading runs…</p> : null}
      {!loading && !rows.length ? (
        <StatePanel variant="empty" title="No runs yet" description="Open a requirement and move it to Apply, or start a Forge run from a repo." />
      ) : null}
      {rows.length ? (
        <div className="le-table-wrap" style={{ overflowX: 'auto' }}>
          <table className="le-table">
            <thead>
              <tr>
                <th scope="col">Run</th>
                <th scope="col">Requirement</th>
                <th scope="col">Verdict</th>
                <th scope="col">Needs approval</th>
                <th scope="col">Element room</th>
                <th scope="col">Next reply</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <td>{row.run}</td>
                  <td>
                    {row.requirementId ? (
                      <Link to={`/requirements/${encodeURIComponent(row.requirementId)}?repo=${encodeURIComponent(row.repo)}`}>
                        {row.requirementId}
                      </Link>
                    ) : (
                      <Link to={`/requirements?linkRun=${encodeURIComponent(row.run)}&repo=${encodeURIComponent(row.repo)}`}>
                        Link a requirement
                      </Link>
                    )}
                  </td>
                  <td>{row.verdict}</td>
                  <td>{row.needsApproval ? 'yes' : 'no'}</td>
                  <td>
                    {row.elementRoom ? (
                      <a href={row.elementRoom} target="_blank" rel="noreferrer">
                        Room
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>{row.nextReply || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <NestedPageContext value={true}>
        <AgentRuntimeInspectPage />
      </NestedPageContext>
    </>
  )
}
