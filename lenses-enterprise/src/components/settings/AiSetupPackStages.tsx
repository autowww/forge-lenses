import { useState, type ReactNode } from 'react'

const STAGES = [
  { id: 'sources', label: 'Sources' },
  { id: 'models', label: 'Models & defaults' },
  { id: 'routing', label: 'Task routing' },
  { id: 'diagnostics', label: 'Diagnostics' },
] as const

export type AiSetupPackStage = (typeof STAGES)[number]['id']

type Props = {
  children: (stage: AiSetupPackStage) => ReactNode
}

/** Pack §9 — staged AI Setup tabs (does not split the underlying form). */
export function AiSetupPackStages({ children }: Props) {
  const [stage, setStage] = useState<AiSetupPackStage>('sources')

  return (
    <div className="le-ai-setup-pack" data-testid="ai-setup-pack-stages">
      <p className="forge-support le-ai-setup-pack__intro">
        Connect the model sources available to this workspace, choose defaults, and test routing before saving.
      </p>
      <div className="le-settings-workspace-tabs" role="tablist" aria-label="AI Setup stages">
        {STAGES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={stage === s.id}
            className={`le-btn le-btn--small${stage === s.id ? ' le-btn--primary' : ''}`}
            onClick={() => setStage(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="le-ai-setup-pack__stage" role="tabpanel">
        {stage === 'sources' ? (
          <p className="forge-support">Add and order cloud, custom gateway, and Ollama sources below.</p>
        ) : null}
        {stage === 'models' ? (
          <p className="forge-support">Pick default chat/code/vision models and use Try Chat to validate.</p>
        ) : null}
        {stage === 'routing' ? (
          <p className="forge-support">Configure task routing — smart tiering when multiple providers are connected.</p>
        ) : null}
        {stage === 'diagnostics' ? (
          <p className="forge-support">Connection tests, discovery logs, and routing history appear at the bottom of the form.</p>
        ) : null}
        {children(stage)}
      </div>
    </div>
  )
}
