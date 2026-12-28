import type { PipelineDiagramModel } from './PipelineSchemaDiagram'

type Props = {
  open: boolean
  model: PipelineDiagramModel | null
  releaseId: string
  fromEnv: string
  toEnv: string
  busy: boolean
  error: string | null
  onClose: () => void
  onConfirm: () => void
}

export function PromoteDialog({
  open,
  model,
  releaseId,
  fromEnv,
  toEnv,
  busy,
  error,
  onClose,
  onConfirm,
}: Props) {
  if (!open) return null
  return (
    <div className="ks-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="promote-title">
      <div className="ks-card" style={{ maxWidth: 520, margin: '10vh auto', padding: '1.25rem' }}>
        <h2 id="promote-title">Promote release</h2>
        <p>
          Promote <code>{releaseId}</code> from <strong>{fromEnv}</strong> to <strong>{toEnv}</strong>.
          Required gates must pass and you must confirm human approval.
        </p>
        {model ? (
          <p className="ks-muted">
            Pipeline: {model.nodes.filter((n) => n.kind === 'gate').length} gates across{' '}
            {model.nodes.filter((n) => n.kind === 'environment').length} environments.
          </p>
        ) : null}
        {error ? <p className="ks-error">{error}</p> : null}
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
          <button type="button" className="ks-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="ks-btn ks-btn-primary" onClick={onConfirm} disabled={busy}>
            {busy ? 'Promoting…' : 'Confirm promotion'}
          </button>
        </div>
      </div>
    </div>
  )
}
