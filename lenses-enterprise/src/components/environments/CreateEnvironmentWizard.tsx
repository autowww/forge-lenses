import { useCallback, useEffect, useRef, useState } from 'react'
import { apiGetJson, apiPostJson } from '../../api/http'

export type WizardStep = 'app' | 'name' | 'seed' | 'review' | 'provision'

type TemplateRow = {
  id: string
  app_id: string
  title: string
}

type EnvironmentRow = {
  id: string
  app_id: string
  env_id: string
  state: string
  gateway_slug?: string
}

type Props = {
  open: boolean
  onClose: () => void
  onComplete: () => void
}

const STEPS: WizardStep[] = ['app', 'name', 'seed', 'review', 'provision']

export function CreateEnvironmentWizard({ open, onClose, onComplete }: Props) {
  const [step, setStep] = useState<WizardStep>('app')
  const [templates, setTemplates] = useState<TemplateRow[]>([])
  const [environments, setEnvironments] = useState<EnvironmentRow[]>([])
  const [templateId, setTemplateId] = useState('forge_market_studio')
  const [envId, setEnvId] = useState('dev')
  const [seed, setSeed] = useState<'clean' | 'replicate'>('clean')
  const [replicateFrom, setReplicateFrom] = useState('')
  const [log, setLog] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const pollRef = useRef<number | null>(null)

  const selectedTemplate = templates.find((t) => t.id === templateId)

  const loadMeta = useCallback(async () => {
    const [tpl, envs] = await Promise.all([
      apiGetJson<{ templates?: TemplateRow[] }>('/api/environments/templates'),
      apiGetJson<{ environments?: EnvironmentRow[] }>('/api/environments'),
    ])
    setTemplates(tpl.templates ?? [])
    setEnvironments(envs.environments ?? [])
  }, [])

  useEffect(() => {
    if (!open) return
    void loadMeta().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
    setStep('app')
    setError(null)
    setLog('')
  }, [open, loadMeta])

  useEffect(() => {
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current)
    }
  }, [])

  const startProvision = async () => {
    if (!selectedTemplate) return
    setBusy(true)
    setError(null)
    setStep('provision')
    try {
      await apiPostJson('/api/environments', {
        app: selectedTemplate.app_id,
        env_id: envId,
        template_id: templateId,
        seed,
        replicate_from: seed === 'replicate' ? replicateFrom : undefined,
      })
      pollRef.current = window.setInterval(async () => {
        try {
          const out = await apiGetJson<{ log?: string }>('/api/environments/log')
          setLog(out.log ?? '')
        } catch {
          /* ignore poll errors */
        }
      }, 2000)
      window.setTimeout(() => {
        if (pollRef.current) window.clearInterval(pollRef.current)
        onComplete()
      }, 45000)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Provision failed')
      setBusy(false)
    }
  }

  if (!open) return null

  const stepIndex = STEPS.indexOf(step)

  return (
    <div className="le-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="env-wizard-title">
      <div className="le-modal le-modal--wide">
        <header className="le-modal__header">
          <h2 id="env-wizard-title">Create environment</h2>
          <button type="button" className="fc-btn fc-btn--ghost" onClick={onClose}>
            Close
          </button>
        </header>
        <ol className="le-wizard-steps">
          {STEPS.map((s, i) => (
            <li key={s} className={i <= stepIndex ? 'is-active' : ''}>
              {s}
            </li>
          ))}
        </ol>
        {error ? <p className="le-state-panel le-state-panel--error">{error}</p> : null}
        {step === 'app' ? (
          <div>
            <label htmlFor="env-template">Template</label>
            <select
              id="env-template"
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              className="le-input"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.app_id})
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {step === 'name' ? (
          <div>
            <label htmlFor="env-id">Environment id</label>
            <input
              id="env-id"
              className="le-input"
              value={envId}
              onChange={(e) => setEnvId(e.target.value.trim().toLowerCase())}
              placeholder="dev"
            />
          </div>
        ) : null}
        {step === 'seed' ? (
          <div>
            <fieldset>
              <legend>Seed mode</legend>
              <label>
                <input type="radio" checked={seed === 'clean'} onChange={() => setSeed('clean')} /> Clean (empty volumes)
              </label>
              <label>
                <input type="radio" checked={seed === 'replicate'} onChange={() => setSeed('replicate')} /> Replicate from
              </label>
            </fieldset>
            {seed === 'replicate' ? (
              <select
                className="le-input"
                value={replicateFrom}
                onChange={(e) => setReplicateFrom(e.target.value)}
              >
                <option value="">Select source…</option>
                {environments.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.id} ({e.state})
                  </option>
                ))}
              </select>
            ) : null}
          </div>
        ) : null}
        {step === 'review' ? (
          <dl className="le-dl">
            <dt>App</dt>
            <dd>{selectedTemplate?.app_id}</dd>
            <dt>Environment</dt>
            <dd>{envId}</dd>
            <dt>Template</dt>
            <dd>{templateId}</dd>
            <dt>Seed</dt>
            <dd>{seed}{seed === 'replicate' && replicateFrom ? ` from ${replicateFrom}` : ''}</dd>
          </dl>
        ) : null}
        {step === 'provision' ? (
          <div>
            <p>Provisioning on Fleet host…</p>
            <pre className="le-log-preview">{log || 'Waiting for log…'}</pre>
          </div>
        ) : null}
        <footer className="le-modal__footer">
          {stepIndex > 0 && step !== 'provision' ? (
            <button type="button" className="fc-btn fc-btn--ghost" onClick={() => setStep(STEPS[stepIndex - 1])}>
              Back
            </button>
          ) : null}
          {step === 'review' ? (
            <button type="button" className="fc-btn fc-btn--primary" disabled={busy} onClick={() => void startProvision()}>
              Provision
            </button>
          ) : step !== 'provision' ? (
            <button
              type="button"
              className="fc-btn fc-btn--primary"
              onClick={() => setStep(STEPS[Math.min(stepIndex + 1, STEPS.length - 1)])}
            >
              Next
            </button>
          ) : null}
        </footer>
      </div>
    </div>
  )
}
