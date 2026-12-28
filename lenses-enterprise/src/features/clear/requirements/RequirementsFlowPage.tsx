import { useId, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import type { PhaseId, RepoSummary } from '../api/requirements'
import { Button } from '../ui/Button'
import { FocusButton } from '../ui/FocusButton'
import { StatePanel } from '../ui/StatePanel'
import { CreateRequirementDialog } from './CreateRequirementDialog'
import { filterCounts, requirementsInRepo, visibleRequirements } from './filters'
import { PhaseQueueDialog } from './PhaseQueueDialog'
import { RequirementFlow } from './RequirementFlow'
import { RequirementInspectDialog } from './RequirementInspectDialog'
import { RequirementTable } from './RequirementTable'
import { RequirementsToolbar } from './RequirementsToolbar'
import { useRequirements } from './useRequirements'
import { parseViewState, viewStateSearch, type ViewState } from './viewState'
import '../styles/clear-page.css'

type OpenDialog =
  | null
  | { kind: 'inspect'; key: string; returnTo: HTMLElement | null }
  | { kind: 'phase'; phase: PhaseId; opener: HTMLElement | null }

function focusedElement(): HTMLElement | null {
  const active = document.activeElement
  return active instanceof HTMLElement && active !== document.body ? active : null
}

function unreadSentence(errors: { repo: string }[]): string {
  const names = errors.map((entry) => entry.repo).join(', ')
  if (errors.length === 1) {
    return `1 repository could not be read: ${names}. Its requirements are not shown.`
  }
  return `${errors.length} repositories could not be read: ${names}. Their requirements are not shown.`
}

function showRepository(repoCount: number, view: ViewState): boolean {
  if (repoCount <= 1) return false
  if (view.repo !== '') return false
  if (view.view === 'flow' && view.lanes === 'repository') return false
  return true
}

function workingTrees(repos: RepoSummary[]): ReactNode {
  const dirty = repos.filter((repo) => repo.dirty)
  if (dirty.length === 0) {
    return 'All working trees are clean'
  }
  const pieces: ReactNode[] = ['Uncommitted changes in ']
  for (let index = 0; index < dirty.length; index += 1) {
    if (index > 0) {
      pieces.push(', ')
    }
    const repo = dirty[index]
    pieces.push(
      <Link key={repo.name} to={`/repos/${encodeURIComponent(repo.name)}`}>
        {repo.name}
      </Link>,
    )
  }
  return pieces
}

function PageShell({ children, onCreate }: { children: ReactNode; onCreate?: () => void }) {
  return (
    <div className="lc-page" data-testid="requirements-flow-page">
      <header className="lc-page-head">
        <div className="lc-page-head__text">
          <h1 className="lc-page-head__title">Requirements</h1>
          <p className="lc-page-head__lead">From outcome to delivery. See where the work stands.</p>
        </div>
        <div className="lc-page-head__actions">
          <FocusButton />
          {onCreate ? <Button onClick={onCreate}>New requirement</Button> : null}
        </div>
      </header>
      {children}
    </div>
  )
}

export function RequirementsFlowPage() {
  const { status, data, error, stale, refreshing, refresh } = useRequirements()
  const location = useLocation()
  const navigate = useNavigate()
  const staleId = useId()
  const [dialog, setDialog] = useState<OpenDialog>(null)
  const [createOpen, setCreateOpen] = useState(false)

  function changeView(next: ViewState) {
    navigate({ search: viewStateSearch(next, location.search) })
  }

  function openInspect(key: string) {
    // Opened from a phase queue, the row that was clicked goes away with the queue. Focus then
    // returns to whatever opened the queue. Opened from the page, the dialog returns it itself.
    setDialog((current) => ({
      kind: 'inspect',
      key,
      returnTo: current?.kind === 'phase' ? current.opener : null,
    }))
  }

  function openPhase(phase: PhaseId) {
    setDialog({ kind: 'phase', phase, opener: focusedElement() })
  }

  function closeInspect() {
    setDialog((current) => (current?.kind === 'inspect' ? null : current))
  }

  function closePhase() {
    setDialog((current) => (current?.kind === 'phase' ? null : current))
  }

  if (status === 'loading' || (status === 'ready' && data === null)) {
    return (
      <PageShell>
        <StatePanel
          variant="loading"
          title="Loading the flow"
          description="Reading the requirements of every repository in the workspace."
        />
      </PageShell>
    )
  }

  if (status === 'error' || data === null) {
    return (
      <PageShell>
        <StatePanel
          variant="error"
          title="The flow could not be loaded"
          description={error}
          action={<Button onClick={refresh}>Try again</Button>}
        />
      </PageShell>
    )
  }

  const view = parseViewState(
    location.search,
    data.repos.map((repo) => repo.name),
  )
  const blockedBy = stale ? staleId : undefined
  const visible = visibleRequirements(data.requirements, view)
  const repoShown = showRepository(data.repos.length, view)
  const inspected =
    dialog?.kind === 'inspect'
      ? (data.requirements.find((item) => item.key === dialog.key) ?? null)
      : null
  const phase =
    dialog?.kind === 'phase'
      ? (data.phases.find((entry) => entry.id === dialog.phase) ?? null)
      : null
  const queueItems = phase === null ? [] : visible.filter((item) => item.phase === phase.id)

  function clearFilters() {
    changeView({ ...view, filter: 'all', repo: '' })
  }

  return (
    <PageShell onCreate={() => setCreateOpen(true)}>
      {stale ? (
        <div className="lc-notice lc-notice--stale" role="status">
          <p className="lc-notice__text" id={staleId}>
            Refresh this flow before changing or approving work.
          </p>
          <Button compact disabled={refreshing} onClick={refresh}>
            Refresh
          </Button>
        </div>
      ) : null}
      {data.errors.length > 0 ? (
        <div className="lc-notice lc-notice--warning" role="status">
          <p className="lc-notice__text">{unreadSentence(data.errors)}</p>
        </div>
      ) : null}
      {data.requirements.length === 0 ? (
        <StatePanel
          variant="empty"
          title="Start with an outcome"
          description="This workspace has no requirements yet. A requirement starts as an outcome in a repository's work breakdown."
        />
      ) : (
        <>
          <RequirementsToolbar
            state={view}
            counts={filterCounts(requirementsInRepo(data.requirements, view.repo))}
            repos={data.repos}
            onChange={changeView}
          />
          {visible.length === 0 ? (
            <StatePanel
              variant="empty"
              title="No work matches these filters"
              action={<Button onClick={clearFilters}>Clear filters</Button>}
            />
          ) : view.view === 'list' ? (
            <RequirementTable
              items={visible}
              phases={data.phases}
              showRepo={repoShown}
              blockedBy={blockedBy}
              onInspect={openInspect}
            />
          ) : (
            <RequirementFlow
              phases={data.phases}
              items={visible}
              grouping={view.lanes}
              repos={data.repos}
              showRepo={repoShown}
              blockedBy={blockedBy}
              onInspect={openInspect}
              onOpenPhase={openPhase}
            />
          )}
          <footer className="lc-req-footer">
            <span className="lc-req-footer__count">
              {visible.length} of {data.requirements.length} requirements
            </span>
            <span className="lc-req-footer__trees">{workingTrees(data.repos)}</span>
          </footer>
        </>
      )}
      <RequirementInspectDialog
        item={inspected}
        phases={data.phases}
        blockedBy={blockedBy}
        returnFocusTo={dialog?.kind === 'inspect' ? dialog.returnTo : null}
        onClose={closeInspect}
      />
      <PhaseQueueDialog
        phase={phase}
        items={queueItems}
        showRepo={repoShown}
        blockedBy={blockedBy}
        onInspect={openInspect}
        onClose={closePhase}
      />
      <CreateRequirementDialog
        open={createOpen}
        repos={data.repos}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false)
          refresh()
        }}
      />
    </PageShell>
  )
}
