import { useId, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { postRequirementAction, type RequirementRecord } from '../api/requirementActions'
import { requirementPath, SECTION_IDS, type SectionId } from '../api/requirements'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { StatePanel } from '../ui/StatePanel'
import { BuildSection } from './BuildSection'
import { DefineSection } from './DefineSection'
import { PlanSection } from './PlanSection'
import { ReleaseSection } from './ReleaseSection'
import { ReviewSection } from './ReviewSection'
import { useRequirement } from './useRequirement'
import '../styles/clear-page.css'
import '../styles/clear-record.css'

const UNREADABLE = 'The server returned a requirement this version of Studio cannot read.'
const STALE_NOTICE = 'Refresh this requirement before changing or approving work.'
const NOT_RECORDED = 'The action was not recorded.'
const NOT_BUILT = 'This section is not built yet.'
const PREPARED = 'Lenses recorded that the reply was prepared.'
const COPIED = 'Lenses recorded that the reply was copied.'

const ACTION_ROUTES: Record<string, string> = {
  'plan.request': 'plan/request',
  'plan.approve': 'plan/approve',
  assign: 'assign',
  fix: 'fix',
  'docs.refresh': 'docs/refresh',
  'evidence.approve': 'evidence/approve',
  release: 'release',
}

const TEXT_ACTIONS = new Set(['plan.wait', 'run.follow', 'none'])

const CONFIRM_DIALOGS: Record<string, { title: string; description: string; confirm: string }> = {
  'plan.request': {
    title: 'Create a plan',
    description: 'This asks for a plan of the current requirement.',
    confirm: 'Request the plan',
  },
  'plan.approve': {
    title: 'Approve plan',
    description: 'This approves the current plan.',
    confirm: 'Approve the plan',
  },
  fix: {
    title: 'Request a fix',
    description: 'This asks for a fix of the current run.',
    confirm: 'Request the fix',
  },
  'docs.refresh': {
    title: 'Refresh documentation',
    description: 'This asks for the documentation to be refreshed.',
    confirm: 'Request the refresh',
  },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isSectionId(value: string): value is SectionId {
  return (SECTION_IDS as readonly string[]).includes(value)
}

function sectionsAreReadable(sections: { id: string }[] | undefined): boolean {
  if (!sections || sections.length !== SECTION_IDS.length) return false
  return SECTION_IDS.every((id, index) => sections[index]?.id === id)
}

function headingFor(record: RequirementRecord): string {
  if (record.title !== '') return record.title
  if (record.epic_id !== '') return record.epic_id
  return record.key
}

function currentSectionId(record: RequirementRecord): SectionId {
  const current = record.sections.find((section) => section.current)
  if (current && isSectionId(current.id)) return current.id
  return 'overview'
}

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="lc-page">
      <header className="lc-page-head">
        <h1 className="lc-page-head__title">{title}</h1>
      </header>
      {children}
    </div>
  )
}

export function RequirementWorkspace() {
  const { id = '', section: sectionParam } = useParams()
  const key = decodeURIComponent(id)
  const { status, data, error, stale, refreshing, refresh } = useRequirement(key)
  const staleId = useId()
  const postingRef = useRef(false)
  const [posting, setPosting] = useState(false)
  const [refusal, setRefusal] = useState('')
  const [recorded, setRecorded] = useState('')
  const [assignOpen, setAssignOpen] = useState(false)
  const [evidenceOpen, setEvidenceOpen] = useState(false)
  const [releaseOpen, setReleaseOpen] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)

  if (status === 'loading' || (status === 'ready' && data === null)) {
    return (
      <Page title="Requirement">
        <StatePanel variant="loading" title="Loading the requirement" />
      </Page>
    )
  }

  if (status === 'error' || data === null) {
    return (
      <Page title="Requirement">
        <StatePanel
          variant="error"
          title="The requirement could not be loaded"
          description={error}
          action={<Button onClick={refresh}>Try again</Button>}
        />
      </Page>
    )
  }

  if (!sectionsAreReadable(data.sections)) {
    return (
      <Page title="Requirement">
        <StatePanel
          variant="error"
          title="The requirement could not be read"
          description={UNREADABLE}
          action={<Button onClick={refresh}>Try again</Button>}
        />
      </Page>
    )
  }

  const record = data
  const urlSection = sectionParam ?? ''
  if (!isSectionId(urlSection)) {
    return <Navigate to={requirementPath(key, currentSectionId(record))} replace />
  }

  const open = record.sections.find((section) => section.id === urlSection)
  const confirmCopy = confirmId === null ? null : (CONFIRM_DIALOGS[confirmId] ?? null)

  function submit() {
    if (postingRef.current) return
    const action = record.next_action
    if (stale || !record.can_mutate || !action.enabled) return
    if (TEXT_ACTIONS.has(action.id)) return
    const route = ACTION_ROUTES[action.id]
    if (!route) return
    postingRef.current = true
    setPosting(true)
    const body: Record<string, string> = {
      requirement_revision: record.requirement_revision,
      plan_revision: record.plan_revision,
    }
    if (action.id === 'evidence.approve') {
      body.run_id = record.run?.run_id ?? ''
      body.commit = record.run?.commit ?? ''
    }
    if (action.id === 'release') {
      body.commit = record.run?.commit ?? ''
    }
    void postRequirementAction(key, route, body)
      .then((result) => {
        const payload = result.body
        if (result.status === 200 && isRecord(payload) && payload.ok === true) {
          setRefusal('')
          refresh()
          return
        }
        const detail =
          isRecord(payload) && typeof payload.detail === 'string' ? payload.detail : NOT_RECORDED
        setRefusal(detail)
        if (result.status === 409) refresh()
      })
      .catch(() => {
        setRefusal(NOT_RECORDED)
      })
      .finally(() => {
        postingRef.current = false
        setPosting(false)
      })
  }

  function readyToConfirm(): boolean {
    const action = record.next_action
    return !stale && record.can_mutate && action.enabled && !postingRef.current
  }

  function onNext() {
    const action = record.next_action
    if (action.id in CONFIRM_DIALOGS) {
      if (!readyToConfirm()) return
      setConfirmId(action.id)
      return
    }
    if (action.id === 'assign') {
      if (!readyToConfirm()) return
      setAssignOpen(true)
      return
    }
    if (action.id === 'evidence.approve') {
      if (!readyToConfirm()) return
      setEvidenceOpen(true)
      return
    }
    if (action.id === 'release') {
      if (!readyToConfirm()) return
      setReleaseOpen(true)
      return
    }
    submit()
  }

  function confirmNamed() {
    submit()
    setConfirmId(null)
  }

  function confirmAssign() {
    submit()
    setAssignOpen(false)
  }

  function confirmEvidence() {
    submit()
    setEvidenceOpen(false)
  }

  function confirmRelease() {
    submit()
    setReleaseOpen(false)
  }

  function handoff(kind: 'prepared' | 'copied') {
    if (postingRef.current) return
    if (!record.can_mutate || record.run === null) return
    postingRef.current = true
    setPosting(true)
    void postRequirementAction(key, 'element/event', {
      kind,
      correlation_id: crypto.randomUUID(),
    })
      .then((result) => {
        const payload = result.body
        if (result.status === 200 && isRecord(payload) && payload.ok === true) {
          setRefusal('')
          setRecorded(kind === 'prepared' ? PREPARED : COPIED)
          refresh()
          return
        }
        const detail =
          isRecord(payload) && typeof payload.detail === 'string' ? payload.detail : NOT_RECORDED
        setRecorded('')
        setRefusal(detail)
      })
      .catch(() => {
        setRefusal(NOT_RECORDED)
      })
      .finally(() => {
        postingRef.current = false
        setPosting(false)
      })
  }

  return (
    <Page title={headingFor(record)}>
      {stale ? (
        <div className="lc-notice lc-notice--stale" role="status">
          <p className="lc-notice__text" id={staleId}>
            {STALE_NOTICE}
          </p>
          <Button compact disabled={refreshing} onClick={refresh}>
            Refresh
          </Button>
        </div>
      ) : null}
      {refusal !== '' ? (
        <div className="lc-notice lc-notice--warning" role="alert">
          <p className="lc-notice__text">{refusal}</p>
        </div>
      ) : null}
      {recorded !== '' ? (
        <div className="lc-notice" role="status">
          <p className="lc-notice__text">{recorded}</p>
        </div>
      ) : null}
      <nav aria-label="Requirement sections">
        <ol className="lc-record-nav">
          {record.sections.map((section) => (
            <li key={section.id}>
              <Link
                className="lc-record-nav__link"
                to={requirementPath(key, section.id as SectionId)}
                aria-current={section.id === urlSection ? 'page' : undefined}
              >
                {section.label}
              </Link>
            </li>
          ))}
        </ol>
      </nav>
      <section>
        <h2>{open?.label}</h2>
        {urlSection === 'overview' ? (
          <DefineSection outcome={record.outcome} />
        ) : urlSection === 'plan' ? (
          <PlanSection
            state={record.state}
            spec={record.spec_excerpt ?? ''}
            validateOk={record.validate_ok === true}
            validateSummary={record.validate_summary ?? ''}
            requirementRevision={record.requirement_revision}
            planRevision={record.plan_revision}
          />
        ) : urlSection === 'agent' ? (
          <BuildSection
            run={record.run}
            elementUrl={record.element_url ?? ''}
            canMutate={record.can_mutate}
            posting={posting}
            onHandoff={handoff}
          />
        ) : urlSection === 'evidence' ? (
          <ReviewSection run={record.run} wiki={record.dual_wiki} />
        ) : urlSection === 'release' ? (
          <ReleaseSection release={record.release ?? null} />
        ) : (
          <p>{NOT_BUILT}</p>
        )}
      </section>
      <NextStep
        record={record}
        stale={stale}
        posting={posting}
        staleId={staleId}
        onSubmit={onNext}
      />
      <Dialog
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign an agent"
        description="This starts a run for the current plan."
        footer={
          <>
            <Button onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={confirmAssign}>
              Start the run
            </Button>
          </>
        }
      />
      <Dialog
        open={evidenceOpen}
        onClose={() => setEvidenceOpen(false)}
        title="Record evidence"
        description={`This records evidence for ${record.run?.run_id ?? ''} at ${record.run?.commit ?? ''}.`}
        footer={
          <>
            <Button onClick={() => setEvidenceOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={confirmEvidence}>
              Record evidence
            </Button>
          </>
        }
      />
      <Dialog
        open={releaseOpen}
        onClose={() => setReleaseOpen(false)}
        title="Request release"
        description={`This requests a release of ${record.run?.commit ? record.run.commit : '(none)'}.`}
        footer={
          <>
            <Button onClick={() => setReleaseOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={confirmRelease}>
              Request release
            </Button>
          </>
        }
      />
      <Dialog
        open={confirmCopy !== null}
        onClose={() => setConfirmId(null)}
        title={confirmCopy?.title ?? ''}
        description={confirmCopy?.description}
        footer={
          confirmCopy === null ? undefined : (
            <>
              <Button onClick={() => setConfirmId(null)}>Cancel</Button>
              <Button variant="primary" onClick={confirmNamed}>
                {confirmCopy.confirm}
              </Button>
            </>
          )
        }
      />
    </Page>
  )
}

function NextStep({
  record,
  stale,
  posting,
  staleId,
  onSubmit,
}: {
  record: RequirementRecord
  stale: boolean
  posting: boolean
  staleId: string
  onSubmit: () => void
}) {
  const action = record.next_action
  if (TEXT_ACTIONS.has(action.id)) {
    return <p>{action.label}</p>
  }

  if (!(action.id in ACTION_ROUTES)) {
    return <p>{action.label}</p>
  }

  const refused = !action.enabled || !record.can_mutate
  const showReason = !stale && refused && action.blocked_reason !== ''
  return (
    <Button
      variant={refused || stale ? 'default' : 'primary'}
      disabled={refused || stale || posting}
      disabledReason={showReason ? action.blocked_reason : undefined}
      aria-describedby={stale ? staleId : undefined}
      onClick={onSubmit}
    >
      {action.label}
    </Button>
  )
}
