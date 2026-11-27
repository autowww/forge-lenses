import { useEffect, useId, useLayoutEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchRequirements, type RequirementsList } from '../api/requirements'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { searchHits, type SearchHit } from './searchHits'
import '../styles/clear-requirements.css'

const LOADING = 'Loading search.'
const FAILED = 'The requirements could not be loaded.'
const EMPTY = 'Type a requirement, repository, or page.'
const NONE = 'No results.'

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

function hitKey(hit: SearchHit): string {
  if (hit.kind === 'requirement') return `requirement:${hit.key}`
  return `${hit.kind}:${hit.href}`
}

export function GlobalSearch() {
  const fieldId = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading')
  const [list, setList] = useState<RequirementsList | null>(null)

  useLayoutEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.shiftKey) return
      if (event.key !== 'k' && event.key !== 'K') return
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      event.stopImmediatePropagation()
      setOpen(true)
    }

    window.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    let cancelled = false
    setPhase('loading')
    setList(null)

    fetchRequirements(controller.signal)
      .then((next) => {
        if (cancelled) return
        setList(next)
        setPhase('ready')
      })
      .catch((error: unknown) => {
        if (cancelled || isAbort(error)) return
        setList(null)
        setPhase('error')
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [open])

  function close() {
    setOpen(false)
    setQuery('')
  }

  const trimmed = query.trim()
  const hits = phase === 'loading' ? [] : searchHits(query, list)

  return (
    <>
      <Button compact onClick={() => setOpen(true)}>
        Search
      </Button>
      <Dialog open={open} onClose={close} title="Search">
        {phase === 'loading' ? (
          <p>{LOADING}</p>
        ) : (
          <>
            {phase === 'error' ? <p>{FAILED}</p> : null}
            <label className="lc-field" htmlFor={fieldId}>
              <span className="lc-field__label">Search</span>
              <input id={fieldId} className="lc-select" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            {trimmed === '' ? (
              <p>{EMPTY}</p>
            ) : hits.length === 0 ? (
              <p>{NONE}</p>
            ) : (
              <ul>
                {hits.map((hit) => (
                  <li key={hitKey(hit)}>
                    <Link to={hit.href} onClick={close}>
                      {hit.label}
                      {hit.kind === 'requirement' ? <span aria-hidden="true">{` ${hit.key}`}</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Dialog>
    </>
  )
}
