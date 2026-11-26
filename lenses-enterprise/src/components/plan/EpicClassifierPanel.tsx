import { useCallback, useState } from 'react'
import { apiPostJson } from '../../api/http'
import { MarkdownBody } from '../MarkdownBody'

type Props = {
  epicId?: string
  wbsP: string
  repo: string
  initialRequest?: string
}

export function EpicClassifierPanel({ epicId, wbsP, repo, initialRequest = '' }: Props) {
  const [requestText, setRequestText] = useState(initialRequest)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Record<string, unknown> | null>(null)

  const handleClassify = useCallback(async () => {
    const text = requestText.trim()
    if (!text) {
      setError('Paste a request to classify.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const out = await apiPostJson<Record<string, unknown>>('/api/epic-classifier/intake', {
        request_text: text,
        epic_id: epicId || undefined,
        wbs_p: wbsP || undefined,
        repo: repo || undefined,
        append_traceability: true,
      })
      if (!out.ok) {
        setError(String(out.error || out.detail || 'Classification failed'))
        setResult(null)
        return
      }
      setResult(out)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Classification failed')
      setResult(null)
    } finally {
      setBusy(false)
    }
  }, [epicId, repo, requestText, wbsP])

  return (
    <section className="le-card" style={{ padding: '1rem', marginTop: '1rem' }} aria-labelledby="le-epic-classifier">
      <h3 id="le-epic-classifier" className="le-panel__title" style={{ fontSize: '0.95rem' }}>
        Classify request
      </h3>
      <p className="forge-support">
        Forge classifier intake — routes Ore, Epic, Spark, defect, and meta-requests. Appends a TRACEABILITY note;
        does not mint Charge Task rows.
      </p>
      <label className="le-form-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
        <span className="le-muted" style={{ fontSize: '0.8rem' }}>
          Request
        </span>
        <textarea
          className="le-input"
          rows={5}
          value={requestText}
          onChange={(e) => setRequestText(e.target.value)}
          placeholder="Paste operator request or WBS row context…"
        />
      </label>
      <button type="button" className="le-btn le-btn--secondary" disabled={busy} onClick={() => void handleClassify()}>
        {busy ? 'Classifying…' : 'Classify request'}
      </button>
      {error ? <p className="le-error">{error}</p> : null}
      {result?.classification ? (
        <div style={{ marginTop: '0.75rem' }}>
          {result.traceability_path ? (
            <p className="forge-support">
              TRACEABILITY appended: <code className="le-mono">{String(result.traceability_path)}</code>
            </p>
          ) : null}
          <MarkdownBody text={String(result.classification)} />
        </div>
      ) : null}
    </section>
  )
}
