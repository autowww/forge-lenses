import { useId, useState } from 'react'
import { createRequirement, draftRequirement } from '../api/requirementActions'
import type { RepoSummary } from '../api/requirements'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'

const NOT_RETURNED = 'The draft was not returned.'
const NOT_RECORDED = 'The requirement was not created.'

type CreateRequirementDialogProps = {
  open: boolean
  repos: RepoSummary[]
  onClose: () => void
  onCreated: () => void
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function detailOf(body: unknown, fallback: string): string {
  if (isRecord(body) && typeof body.detail === 'string' && body.detail !== '') return body.detail
  return fallback
}

function criteriaOf(body: unknown): string[] | null {
  if (!isRecord(body) || !Array.isArray(body.criteria)) return null
  const lines = body.criteria.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
  if (lines.length === 0 || lines.length > 12) return null
  return lines
}

export function CreateRequirementDialog({
  open,
  repos,
  onClose,
  onCreated,
}: CreateRequirementDialogProps) {
  const titleId = useId()
  const outcomeId = useId()
  const [repo, setRepo] = useState(repos[0]?.name ?? '')
  const [title, setTitle] = useState('')
  const [outcome, setOutcome] = useState('')
  const [criteria, setCriteria] = useState<string[]>([''])
  const [notice, setNotice] = useState('')
  const [posting, setPosting] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const selected = repos.some((item) => item.name === repo) ? repo : (repos[0]?.name ?? '')
  const ready = selected !== '' && title.trim() !== '' && outcome.trim() !== '' && criteria.some((line) => line.trim() !== '')

  function closeAll() {
    setConfirmOpen(false)
    setNotice('')
    onClose()
  }

  function draft() {
    if (selected === '' || title.trim() === '' || posting) return
    setPosting(true)
    setNotice('')
    void draftRequirement({ repo: selected, title: title.trim() })
      .then((result) => {
        const body = result.body
        const lines = result.status === 200 && isRecord(body) && body.ok === true ? criteriaOf(body) : null
        const drafted = isRecord(body) && typeof body.outcome === 'string' ? body.outcome : ''
        if (lines === null || drafted.trim() === '') {
          setOutcome('')
          setCriteria([''])
          setNotice(detailOf(body, NOT_RETURNED))
          return
        }
        setOutcome(drafted)
        setCriteria(lines)
        setNotice('')
      })
      .catch(() => {
        setOutcome('')
        setCriteria([''])
        setNotice(NOT_RETURNED)
      })
      .finally(() => setPosting(false))
  }

  function create() {
    if (!ready || posting) return
    setPosting(true)
    setNotice('')
    void createRequirement({
      repo: selected,
      title: title.trim(),
      outcome: outcome.trim(),
      criteria: criteria.map((line) => line.trim()).filter((line) => line !== ''),
    })
      .then((result) => {
        const body = result.body
        if (result.status === 200 && isRecord(body) && body.ok === true) {
          setConfirmOpen(false)
          onCreated()
          return
        }
        setConfirmOpen(false)
        setNotice(detailOf(body, NOT_RECORDED))
      })
      .catch(() => {
        setConfirmOpen(false)
        setNotice(NOT_RECORDED)
      })
      .finally(() => setPosting(false))
  }

  return (
    <>
      <Dialog
        open={open}
        onClose={closeAll}
        title="New requirement"
        description="A requirement is one epic in the repository work breakdown."
        footer={
          <>
            <Button onClick={closeAll}>Cancel</Button>
            <Button disabled={selected === '' || title.trim() === '' || posting} onClick={draft}>
              Draft with Astra
            </Button>
            <Button variant="primary" disabled={!ready || posting} onClick={() => setConfirmOpen(true)}>
              Create requirement
            </Button>
          </>
        }
      >
        <div className="lc-create">
          {notice !== '' ? (
            <p className="lc-notice__text" role="alert">
              {notice}
            </p>
          ) : null}
          <label className="lc-field">
            <span className="lc-field__label">Repository</span>
            <select className="lc-select" value={selected} onChange={(event) => setRepo(event.target.value)}>
              {repos.length === 0 ? <option value="">No repository</option> : null}
              {repos.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="lc-field" htmlFor={titleId}>
            <span className="lc-field__label">Title</span>
            <input
              id={titleId}
              className="lc-select"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label className="lc-field" htmlFor={outcomeId}>
            <span className="lc-field__label">Outcome</span>
            <textarea
              id={outcomeId}
              className="lc-select"
              rows={3}
              value={outcome}
              onChange={(event) => setOutcome(event.target.value)}
            />
          </label>
          <fieldset className="lc-create">
            <legend className="lc-field__label">Acceptance criteria</legend>
            {criteria.map((line, index) => (
              <input
                key={index}
                className="lc-select"
                aria-label={`Criterion ${index + 1}`}
                value={line}
                onChange={(event) => {
                  const next = criteria.slice()
                  next[index] = event.target.value
                  setCriteria(next)
                }}
              />
            ))}
            <Button
              compact
              disabled={criteria.length >= 12}
              onClick={() => setCriteria((current) => (current.length >= 12 ? current : [...current, '']))}
            >
              Add criterion
            </Button>
          </fieldset>
        </div>
      </Dialog>
      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Create requirement"
        description={`This adds ${title.trim()} to ${selected}.`}
        footer={
          <>
            <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button variant="primary" disabled={posting} onClick={create}>
              Add the requirement
            </Button>
          </>
        }
      />
    </>
  )
}
