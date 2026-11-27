import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { fetchRequirements } from '../api/requirements'
import { Button } from '../ui/Button'
import { FocusButton } from '../ui/FocusButton'
import { StatePanel } from '../ui/StatePanel'
import { rowsOf, type RepoRow } from './repoList'
import '../styles/clear-page.css'

const DIRTY_SENTENCE = 'The repository has uncommitted changes.'

type Phase = 'loading' | 'ready' | 'error'

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

function PageHead() {
  return (
    <header className="lc-page-head">
      <div className="lc-page-head__text">
        <h1 className="lc-page-head__title">Repos</h1>
        <p className="lc-page-head__lead">
          Which repositories have open requirements, and which have uncommitted changes.
        </p>
      </div>
      <div className="lc-page-head__actions">
        <FocusButton />
      </div>
    </header>
  )
}

function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="lc-page">
      <PageHead />
      {children}
    </div>
  )
}

export function ReposPage() {
  const [phase, setPhase] = useState<Phase>('loading')
  const [rows, setRows] = useState<RepoRow[]>([])
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false
    setPhase('loading')
    setRows([])

    fetchRequirements(controller.signal)
      .then((list) => {
        if (cancelled) return
        setRows(rowsOf(list))
        setPhase('ready')
      })
      .catch((error: unknown) => {
        if (cancelled || isAbort(error)) return
        setRows([])
        setPhase('error')
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [attempt])

  if (phase === 'loading') {
    return <StatePanel variant="loading" title="Loading repositories" />
  }

  if (phase === 'error') {
    return (
      <StatePanel
        variant="error"
        title="The repositories could not be loaded."
        action={
          <Button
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

  if (rows.length === 0) {
    return (
      <PageFrame>
        <p>No repositories.</p>
      </PageFrame>
    )
  }

  return (
    <PageFrame>
      <ul>
        {rows.map((row) => (
          <li key={row.name}>
            <Link to={`/repos/${encodeURIComponent(row.name)}`}>{row.name}</Link>
            <span>Open {row.open}</span>
            {row.dirty ? <p>{DIRTY_SENTENCE}</p> : null}
          </li>
        ))}
      </ul>
    </PageFrame>
  )
}
