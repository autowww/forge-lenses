import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { apiGetJson } from '../api/http'
import { PageHeader, StatePanel } from '../components/page'

type WikiHealth = {
  enabled?: boolean
  sidecar_up?: boolean
  port?: number
  detail?: string
}

export function WikiPage() {
  const [sp] = useSearchParams()
  const repo = sp.get('repo') || ''
  const [health, setHealth] = useState<WikiHealth | null>(null)
  const [loadErr, setLoadErr] = useState('')

  useEffect(() => {
    apiGetJson<WikiHealth>('/api/wikijs/health')
      .then(setHealth)
      .catch((e) => setLoadErr(e instanceof Error ? e.message : String(e)))
  }, [])

  const iframeSrc = repo
    ? `/api/wikijs/?repo=${encodeURIComponent(repo)}`
    : '/api/wikijs/'

  if (health && health.enabled === false) {
    return (
      <StatePanel
        variant="not_configured"
        title="Wiki vault (Wiki.js)"
        description="Set LENSES_EXPERIMENTAL_WIKIJS=1 on the Lenses host and install forge-lenses-wikijs.service."
      />
    )
  }

  if (health && health.enabled && !health.sidecar_up) {
    return (
      <StatePanel
        variant="not_configured"
        title="Wiki.js sidecar offline"
        description={
          health.detail ||
          `Start the user unit: systemctl --user start forge-lenses-wikijs.service (port ${health.port ?? 9788}).`
        }
      />
    )
  }

  return (
    <>
      <PageHeader
        title="Wiki vault"
        subtitle="Per-repo wiki/ rendered by Wiki.js (sidecar). Markdown on disk remains source of truth."
      />
      <p className="forge-support">
        {repo ? (
          <>
            Repository <strong>{repo}</strong> ·{' '}
          </>
        ) : null}
        <Link to="/plan">Back to Plan</Link>
        {' · '}
        Author pages live under <code className="le-mono">&lt;repo&gt;/wiki/</code> — not OpenSpec or public Firebase
        handbooks.
      </p>
      {loadErr ? <p className="le-error">{loadErr}</p> : null}
      {health?.sidecar_up ? (
        <iframe
          title="Wiki.js"
          src={iframeSrc}
          style={{ width: '100%', minHeight: 'min(80vh, 56rem)', border: '1px solid var(--ks-border, #ddd)' }}
        />
      ) : (
        <p className="forge-support">Loading Wiki.js health…</p>
      )}
    </>
  )
}
