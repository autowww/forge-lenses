import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchRequirements, requirementPath, type RequirementItem } from '../api/requirements'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { StatePanel } from '../ui/StatePanel'
import { rowsOf, type RepoRow } from './repoList'
import '../styles/clear-page.css'

const DIRTY_SENTENCE = 'The repository has uncommitted changes.'
const CLEAN_SENTENCE = 'The working tree is clean.'
const DIALOG_TITLE = 'Uncommitted changes'
const DIALOG_DESCRIPTION = 'Review the working tree in the repository before starting another run.'

type Phase = 'loading' | 'ready' | 'error'

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

function requirementLinks(items: RequirementItem[], name: string) {
  const links: { key: string; label: string; href: string }[] = []
  for (const item of items) {
    if (item.repo !== name) continue
    if (typeof item.key !== 'string' || item.key === '') continue
    const label = typeof item.title === 'string' && item.title !== '' ? item.title : item.key
    links.push({ key: item.key, label, href: requirementPath(item.key) })
  }
  return links
}

export function RepoDetailPage() {
  const name = useParams().name ?? ''
  const [phase, setPhase] = useState<Phase>('loading')
  const [row, setRow] = useState<RepoRow | null>(null)
  const [requirements, setRequirements] = useState<RequirementItem[]>([])
  const [attempt, setAttempt] = useState(0)
  const [reviewOpen, setReviewOpen] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false
    setPhase('loading')
    setRow(null)
    setRequirements([])
    setReviewOpen(false)

    fetchRequirements(controller.signal)
      .then((list) => {
        if (cancelled) return
        const found = rowsOf(list).find((item) => item.name === name) ?? null
        setRow(found)
        setRequirements(found === null ? [] : list.requirements)
        setPhase('ready')
      })
      .catch((error: unknown) => {
        if (cancelled || isAbort(error)) return
        setRow(null)
        setRequirements([])
        setPhase('error')
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [attempt, name])

  if (phase === 'loading') {
    return <StatePanel variant="loading" title="Loading the repository" />
  }

  if (phase === 'error') {
    return (
      <StatePanel
        variant="error"
        title="The repository could not be loaded."
        action={
          <Button
            type="button"
            onClick={() => {
              setAttempt((current) => current + 1)
            }}
          >
            Try again
          </Button>
        }
      />
    )
  }

  if (row === null) {
    return (
      <div className="lc-page">
        <h1 className="lc-page-head__title">Repository not found</h1>
        <p>
          <Link to="/repos">Repos</Link>
        </p>
      </div>
    )
  }

  const links = requirementLinks(requirements, row.name)

  return (
    <div className="lc-page">
      <header className="lc-page-head">
        <div className="lc-page-head__text">
          <h1 className="lc-page-head__title">{row.name}</h1>
        </div>
      </header>
      <p>
        <Link to="/repos">Repos</Link>
      </p>
      {row.dirty ? (
        <p>
          {DIRTY_SENTENCE}{' '}
          <Button type="button" onClick={() => setReviewOpen(true)}>
            Review changes
          </Button>
        </p>
      ) : (
        <p>{CLEAN_SENTENCE}</p>
      )}
      <h2>Requirements</h2>
      {links.length === 0 ? (
        <p>No requirements.</p>
      ) : (
        <ul>
          {links.map((item) => (
            <li key={item.key}>
              <Link to={item.href}>{item.label}</Link>
            </li>
          ))}
        </ul>
      )}
      {row.dirty ? (
        <Dialog
          open={reviewOpen}
          onClose={() => setReviewOpen(false)}
          title={DIALOG_TITLE}
          description={DIALOG_DESCRIPTION}
          footer={
            <Button type="button" onClick={() => setReviewOpen(false)}>
              Close
            </Button>
          }
        />
      ) : null}
    </div>
  )
}
