import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiPostJson } from '../../api/http'
import { nextElementReply } from '../../nav/destUxRoutes'
import { MarkdownBody } from '../MarkdownBody'

export type RequirementPanelId = 'spec' | 'breakdown' | 'agent' | 'evidence' | 'ship'

type StoryRow = { id: string; title?: string; task_count?: number }

type SizeGate = {
  has_proposal?: boolean
  has_spec?: boolean
  validate_strict_green?: boolean
  l4_hold?: boolean
  wiki_stale?: boolean
}

type DualWikiSide = {
  in_repo?: string
  handbook_shell?: string
  notes?: string
  fresh?: boolean
  skipped?: boolean
  reason?: string
  html_path?: string
  local_site_href?: string
  markdown_href?: string
}

type DualWiki = {
  stale?: boolean
  sides?: DualWikiSide[]
  reasons?: string[]
  refresh_allowed?: boolean
}

type ApplyRun = {
  request_path?: string
  workcell_result?: Record<string, unknown> | null
  workcell_unavailable?: boolean
  run_dir?: string
}

type Props = {
  hub: Record<string, unknown>
  epicId: string
  wbsP: string
  repo: string
  onRefreshComplete?: () => void
  activePanel?: RequirementPanelId | 'all'
  stories?: StoryRow[]
  elementRoom?: string
  linkedRunId?: string
  onLinkRun?: () => void
}

function resultText(record: Record<string, unknown> | null | undefined, key: string): string {
  const value = record?.[key]
  return typeof value === 'string' ? value : ''
}

function workspaceMdHref(inRepo: string, repo: string): string {
  const q = new URLSearchParams({ path: inRepo })
  if (repo) q.set('repo', repo)
  return `/workspace-md/view?${q.toString()}`
}

export function EpicHubPanel({
  hub,
  epicId,
  wbsP,
  repo,
  onRefreshComplete,
  activePanel = 'all',
  stories = [],
  elementRoom = '',
  linkedRunId = '',
  onLinkRun,
}: Props) {
  const proposal = String(hub.proposal_excerpt || '')
  const spec = String(hub.spec_excerpt || '')
  const validateSummary = String(hub.validate_summary || '')
  const column = String(hub.column || '')
  const changeSlug = String(hub.change_slug || '')
  const gate = (hub.size_gate || {}) as SizeGate
  const dualWiki = (hub.dual_wiki || {}) as DualWiki
  const applyRun = (hub.apply_run || null) as ApplyRun | null
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState('')
  const [proposeBusy, setProposeBusy] = useState(false)
  const [proposeError, setProposeError] = useState('')
  const [proposeOk, setProposeOk] = useState('')

  const [dialogMode, setDialogMode] = useState('ask')
  const [dialogMessage, setDialogMessage] = useState('')
  const [dialogReply, setDialogReply] = useState('')
  const [dialogError, setDialogError] = useState('')
  const [dialogBusy, setDialogBusy] = useState(false)
  const [allocateNext, setAllocateNext] = useState(false)
  const [allocatedEpic, setAllocatedEpic] = useState('')
  const [allocatedSlug, setAllocatedSlug] = useState('')
  const allocatedEpicRef = useRef('')
  const allocatedSlugRef = useRef('')
  const dialogModes = Array.isArray(hub.dialog_modes)
    ? (hub.dialog_modes as string[])
    : ['classify', 'ask', 'plan', 'apply', 'debug', 'verify']

  const sendDialog = useCallback(
    async (action?: 'accept_plan') => {
      setDialogBusy(true)
      setDialogError('')
      try {
        const acceptEpic = action === 'accept_plan' ? allocatedEpicRef.current || epicId : epicId
        const res = await apiPostJson<Record<string, unknown>>('/api/epic-hub/dialog', {
          epic_id: acceptEpic,
          wbs_p: wbsP,
          repo: repo || undefined,
          change_slug:
            action === 'accept_plan'
              ? allocatedSlugRef.current || changeSlug || undefined
              : changeSlug || undefined,
          dialog_mode: dialogMode,
          message: dialogMessage,
          allocate_next: dialogMode === 'plan' && allocateNext,
          action,
        })
        if (!res.ok) {
          setDialogError(String(res.error || 'Dialog failed'))
          return
        }
        if (typeof res.allocated_epic_id === 'string' && res.allocated_epic_id) {
          allocatedEpicRef.current = res.allocated_epic_id
          setAllocatedEpic(res.allocated_epic_id)
        }
        if (typeof res.allocated_change_slug === 'string' && res.allocated_change_slug) {
          allocatedSlugRef.current = res.allocated_change_slug
          setAllocatedSlug(res.allocated_change_slug)
        }
        const shown = [res.reply, res.answer, res.card_path ? `Evidence card: ${res.card_path}` : '']
          .filter((part) => typeof part === 'string' && part)
          .join('\n')
        setDialogReply(shown || (res.charged ? `Charge planned for ${acceptEpic}` : ''))
      } catch (e) {
        setDialogError(e instanceof Error ? e.message : 'Dialog failed')
      } finally {
        setDialogBusy(false)
      }
    },
    [allocateNext, changeSlug, dialogMessage, dialogMode, epicId, repo, wbsP],
  )

  const handleRefresh = useCallback(async () => {
    setRefreshing(true)
    setRefreshError('')
    try {
      const res = await apiPostJson<Record<string, unknown>>('/api/epic-spec-board/dual-wiki-refresh', {
        epic_id: epicId,
        wbs_p: wbsP,
        repo: repo || undefined,
        change_slug: changeSlug || undefined,
      })
      if (!res.ok) {
        setRefreshError(String(res.error || res.detail || 'Refresh failed'))
        return
      }
      onRefreshComplete?.()
    } catch (e) {
      setRefreshError(e instanceof Error ? e.message : 'Refresh failed')
    } finally {
      setRefreshing(false)
    }
  }, [changeSlug, epicId, onRefreshComplete, repo, wbsP])

  const handleProposeDev = useCallback(async () => {
    if (!repo.trim()) {
      setProposeError('Set repository hint in scope bar.')
      return
    }
    setProposeBusy(true)
    setProposeError('')
    setProposeOk('')
    try {
      const res = await apiPostJson<Record<string, unknown>>('/api/epic-spec-board/propose-dev', {
        epic_id: epicId,
        repo: repo.trim(),
        confirm_human_approval: true,
      })
      if (!res.ok) {
        setProposeError(String(res.error || res.detail || 'Propose DEV failed'))
        return
      }
      setProposeOk('DEV promotion submitted — track rollout in Delivery pipeline.')
    } catch (e) {
      setProposeError(e instanceof Error ? e.message : 'Propose DEV failed')
    } finally {
      setProposeBusy(false)
    }
  }, [epicId, repo])

  const sides = dualWiki.sides ?? []
  const showProposeDev = column === 'verify'
  const show = (id: RequirementPanelId) => activePanel === 'all' || activePanel === id
  const overlays = Array.isArray(hub.overlays) ? (hub.overlays as string[]) : []
  const reply = nextElementReply({
    column,
    overlays,
    workcellResult: applyRun?.workcell_result ?? null,
  })
  const room = elementRoom || String(hub.element_url || '')
  const verdict =
    resultText(applyRun?.workcell_result, 'verdict') ||
    resultText(applyRun?.workcell_result, 'status') ||
    column ||
    '—'
  const rolloutJob =
    resultText(applyRun?.workcell_result, 'job_id') ||
    resultText(applyRun?.workcell_result, 'rollout_job_id')

  return (
    <div className="le-epic-hub-panel le-card" style={{ padding: '1rem', marginTop: '1rem' }}>
      {activePanel === 'all' ? (
      <header>
        <p className="le-muted" style={{ fontSize: '0.75rem', margin: 0 }}>
          Epic hub · OpenSpec operator cockpit
        </p>
        <h2 className="le-panel__title" style={{ marginTop: '0.25rem' }}>
          {epicId}
        </h2>
        {changeSlug ? (
          <p className="forge-support">
            Change <code className="le-mono">{changeSlug}</code>
            {column ? <> · column <strong>{column}</strong></> : null}
          </p>
        ) : (
          <p className="forge-support">No OpenSpec change yet — move from Intent to Specify on the board.</p>
        )}
        <p className="forge-support" style={{ marginTop: '0.35rem' }}>
          Archive closes the OpenSpec change folder only — <strong>Archive ≠ Released</strong>. Released is Assay at
          Product Spark plus Fleet promote. Foundry L1 nested runs:{' '}
          <Link to="/foundry">open Foundry</Link> (not Epic Apply).
        </p>
      </header>
      ) : (
        <header>
          <h2 className="le-panel__title" style={{ marginTop: 0 }}>
            {epicId}
          </h2>
          <p className="forge-support">
            {changeSlug ? (
              <>
                Change <code className="le-mono">{changeSlug}</code>
              </>
            ) : (
              'No OpenSpec change yet'
            )}
            {column ? <> · column <strong>{column}</strong></> : null}
            {repo ? <> · repo <strong>{repo}</strong></> : null}
          </p>
        </header>
      )}

      {show('spec') ? (
      <>
      <section style={{ marginTop: '1rem' }} aria-labelledby="le-epic-dialog">
        <h3 id="le-epic-dialog" className="le-panel__title" style={{ fontSize: '0.95rem' }}>
          Epic dialog
        </h3>
        <p className="forge-support">
          One thread on this hub. OpenSpec stays the record. Saying “looks good” does not Charge.
        </p>
        <label className="forge-support" htmlFor="le-epic-dialog-mode">
          Mode
          <select
            id="le-epic-dialog-mode"
            value={dialogMode}
            onChange={(e) => setDialogMode(e.target.value)}
            style={{ marginLeft: '0.5rem' }}
          >
            {dialogModes.map((mode) => (
              <option key={mode} value={mode}>
                {mode}
              </option>
            ))}
          </select>
        </label>
        {dialogMode === 'plan' ? (
          <label className="forge-support" style={{ display: 'block', marginTop: '0.5rem' }}>
            <input
              type="checkbox"
              checked={allocateNext}
              onChange={(e) => setAllocateNext(e.target.checked)}
            />{' '}
            Allocate the next epic id
          </label>
        ) : null}
        <textarea
          aria-label="Epic dialog message"
          value={dialogMessage}
          onChange={(e) => setDialogMessage(e.target.value)}
          rows={3}
          style={{ display: 'block', width: '100%', marginTop: '0.5rem' }}
        />
        <button
          type="button"
          className="le-btn"
          style={{ marginTop: '0.5rem' }}
          disabled={dialogBusy}
          onClick={() => void sendDialog()}
        >
          {dialogBusy ? 'Sending…' : 'Send'}
        </button>
        <button
          type="button"
          className="le-btn le-btn--secondary"
          style={{ marginTop: '0.5rem', marginLeft: '0.5rem' }}
          disabled={dialogBusy || !(changeSlug || allocatedSlug)}
          onClick={() => void sendDialog('accept_plan')}
        >
          Accept plan{allocatedEpic ? ` ${allocatedEpic}` : ''}
        </button>
        {dialogReply ? (
          <p className="forge-support" style={{ whiteSpace: 'pre-wrap' }}>
            {dialogReply}
          </p>
        ) : null}
        {dialogError ? <p className="le-error">{dialogError}</p> : null}
      </section>

      <section style={{ marginTop: '1rem' }} aria-labelledby="le-epic-gate">
        <h3 id="le-epic-gate" className="le-panel__title" style={{ fontSize: '0.95rem' }}>
          Size gate checklist
        </h3>
        <ul className="le-list" style={{ fontSize: '0.9rem' }}>
          <li>{gate.has_proposal ? '✓' : '○'} Proposal present</li>
          <li>{gate.has_spec ? '✓' : '○'} Lite spec scenarios present</li>
          <li>{gate.validate_strict_green ? '✓' : '○'} `openspec validate --strict` green</li>
          <li>{gate.l4_hold ? '⚠ L4.2 / cross-repo hold' : '○ No L4.2 hold flagged'}</li>
          <li>{gate.wiki_stale ? '⚠' : '✓'} Local handbook HTML fresh (dual wiki)</li>
        </ul>
        <p className="forge-support">{validateSummary}</p>
      </section>

      {proposal ? (
        <section style={{ marginTop: '1rem' }} aria-labelledby="le-epic-proposal">
          <h3 id="le-epic-proposal" className="le-panel__title" style={{ fontSize: '0.95rem' }}>
            Proposal
          </h3>
          <MarkdownBody text={proposal} topHeadingLevel={4} />
        </section>
      ) : null}

      {spec ? (
        <section style={{ marginTop: '1rem' }} aria-labelledby="le-epic-spec">
          <h3 id="le-epic-spec" className="le-panel__title" style={{ fontSize: '0.95rem' }}>
            Lite spec (excerpt)
          </h3>
          <MarkdownBody text={spec} topHeadingLevel={4} />
        </section>
      ) : null}
      </>
      ) : null}

      {activePanel === 'evidence' && !(dualWiki.sides || dualWiki.stale !== undefined) ? (
        <p className="forge-support">No dual-wiki sides on this requirement yet.</p>
      ) : null}
      {show('evidence') && (dualWiki.sides || dualWiki.stale !== undefined) ? (
        <section style={{ marginTop: '1rem' }} aria-labelledby="le-dual-wiki">
          <h3 id="le-dual-wiki" className="le-panel__title" style={{ fontSize: '0.95rem' }}>
            Dual wiki (staged availability)
          </h3>
          <p className="forge-support">
            Author Markdown is always readable. Local handbook HTML updates after Refresh. Public forgesdlc.com /
            blueprints.forgesdlc.com update only when you run website propagate — not from Archive or Spec Flow drag.
          </p>
          {sides.length ? (
            <ul className="le-list" style={{ fontSize: '0.9rem' }}>
              {sides.map((side, i) => (
                <li key={`${side.in_repo}-${i}`}>
                  {side.skipped ? (
                    <>○ <code className="le-mono">{side.in_repo || '—'}</code> — shell absent (skipped)</>
                  ) : side.fresh ? (
                    <>
                      ✓ <code className="le-mono">{side.in_repo}</code> → {side.handbook_shell}
                    </>
                  ) : (
                    <>
                      ⚠ <code className="le-mono">{side.in_repo}</code> — {side.reason || 'stale'}
                    </>
                  )}
                  {side.in_repo ? (
                    <span style={{ marginLeft: '0.5rem' }}>
                      <a
                        className="le-btn le-btn--small"
                        href={side.markdown_href || workspaceMdHref(side.in_repo, repo)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open Markdown
                      </a>
                      {side.local_site_href ? (
                        <a
                          className="le-btn le-btn--small"
                          href={`/view${side.local_site_href}`}
                          target="_blank"
                          rel="noreferrer"
                          style={{ marginLeft: '0.35rem' }}
                        >
                          Open local handbook
                        </a>
                      ) : null}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="forge-support">No handbook-bound surfaces declared on the proposal yet.</p>
          )}
          {(dualWiki.reasons?.length ?? 0) > 0 ? (
            <p className="forge-support">{dualWiki.reasons?.join(' · ')}</p>
          ) : null}
          <button
            type="button"
            className="le-btn le-btn--secondary"
            style={{ marginTop: '0.5rem' }}
            disabled={refreshing}
            onClick={() => void handleRefresh()}
          >
            {refreshing ? 'Refreshing…' : 'Refresh local handbooks'}
          </button>
          <p className="forge-support" style={{ marginTop: '0.35rem' }}>
            Rebuilds local handbook HTML only — does not publish to Firebase.
          </p>
          {refreshError ? <p className="le-error">{refreshError}</p> : null}
        </section>
      ) : null}

      {show('agent') ? (
        <section style={{ marginTop: '1rem' }} aria-labelledby="le-apply-run">
          <h3 id="le-apply-run" className="le-panel__title" style={{ fontSize: '0.95rem' }}>
            Agent
          </h3>
          <p className="forge-support">
            Verdict <strong>{verdict || '—'}</strong>
            {reply ? (
              <>
                {' '}
                · next reply in Element <strong>{reply}</strong>
              </>
            ) : (
              ' · no Element reply yet'
            )}
          </p>
          {room ? (
            <p className="forge-support">
              Element room:{' '}
              <a href={room} target="_blank" rel="noreferrer">
                {room}
              </a>
            </p>
          ) : (
            <p className="forge-support">No Element room on this requirement yet.</p>
          )}
          {linkedRunId ? (
            <p className="forge-support">
              Run <code className="le-mono">{linkedRunId}</code> is not on this requirement yet.
              {onLinkRun ? (
                <>
                  {' '}
                  <button type="button" className="le-btn le-btn--secondary" onClick={onLinkRun}>
                    Link this run
                  </button>
                </>
              ) : null}
            </p>
          ) : null}
          {applyRun?.request_path ? (
            <p className="forge-support">
              Request: <code className="le-mono">{applyRun.request_path}</code>
            </p>
          ) : null}
          {applyRun?.workcell_unavailable ? (
            <p className="forge-support">forge-workcells CLI not found — operator can run from saved request JSON.</p>
          ) : null}
          {applyRun?.workcell_result ? (
            <pre className="le-preview le-json" style={{ fontSize: '0.8rem' }}>
              {JSON.stringify(applyRun.workcell_result, null, 2)}
            </pre>
          ) : (
            <p className="forge-support">No workcell result yet — move Charged → Apply on the board.</p>
          )}
        </section>
      ) : null}

      {show('ship') ? (
        <section style={{ marginTop: '1rem' }} aria-labelledby="le-propose-dev">
          <h3 id="le-propose-dev" className="le-panel__title" style={{ fontSize: '0.95rem' }}>
            Ship
          </h3>
          <p className="forge-support">
            <Link to="/ship">Open environments, pipeline, and flows</Link>
            {rolloutJob ? (
              <>
                {' '}
                · <Link to={`/rollouts/${encodeURIComponent(rolloutJob)}`}>Rollout {rolloutJob}</Link>
              </>
            ) : null}
          </p>
          {showProposeDev ? (
            <>
              <p className="forge-support">
                Human-confirmed promotion to DEV via Delivery orchestrator — requires{' '}
                <code className="le-mono">LENSES_EXPERIMENTAL_DEPLOY_ORCHESTRATION=1</code>.
              </p>
              <button
                type="button"
                className="le-btn le-btn--primary"
                disabled={proposeBusy}
                onClick={() => void handleProposeDev()}
              >
                {proposeBusy ? 'Submitting…' : 'Propose DEV (confirm)'}
              </button>
              {proposeError ? <p className="le-error">{proposeError}</p> : null}
              {proposeOk ? <p className="forge-support">{proposeOk}</p> : null}
            </>
          ) : (
            <p className="forge-support">Propose DEV is available when this change is in Verify.</p>
          )}
        </section>
      ) : null}

      {show('breakdown') ? (
        <section style={{ marginTop: '1rem' }} aria-labelledby="le-requirement-breakdown">
          <h3 id="le-requirement-breakdown" className="le-panel__title" style={{ fontSize: '0.95rem' }}>
            Breakdown
          </h3>
          {stories.length ? (
            <ul className="le-list" style={{ fontSize: '0.9rem' }}>
              {stories.map((story) => (
                <li key={story.id}>
                  <code className="le-mono">{story.id}</code>
                  {story.title ? ` — ${story.title}` : ''}
                  {typeof story.task_count === 'number' ? ` · ${story.task_count} tasks` : ''}
                </li>
              ))}
            </ul>
          ) : (
            <p className="forge-support">No stories for this change in the WBS yet.</p>
          )}
        </section>
      ) : null}
    </div>
  )
}
