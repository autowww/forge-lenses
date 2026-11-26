import { useState } from 'react'
import { LlmSettingsForm } from '../components/LlmSettingsForm'
import { useLensesCopilotPage } from '../hooks/useLensesCopilotPage'
import { AdvancedSurfaceFraming, PageHeader } from '../components/page'
import {
  ADMIN_INSPECT_COPY,
  ADVANCED_SURFACE_FRAMES,
  ROUTE_SUBTITLE,
  STUDIO_VOCAB,
} from '../nav/studioVisibleCopy'
import { lensesRibbonNavEnabled, lensesSettingsWorkspacesEnabled } from '../util/lensesStudioFlags'
import { AiSetupPackStages } from '../components/settings/AiSetupPackStages'

export function LlmSettingsPage() {
  useLensesCopilotPage({ route: 'llm-settings', defaultQuery: ADMIN_INSPECT_COPY.copilotLlmPreferencesPlain })
  const stagedWorkspaces = lensesSettingsWorkspacesEnabled()
  const packAiSetup = lensesRibbonNavEnabled()
  const [workspaceTab, setWorkspaceTab] = useState<'models' | 'workspaces'>('models')

  function renderForm() {
    if (packAiSetup) {
      return (
        <AiSetupPackStages>
          {() => <LlmSettingsForm />}
        </AiSetupPackStages>
      )
    }
    if (stagedWorkspaces) {
      return workspaceTab === 'models' ? (
        <LlmSettingsForm />
      ) : (
        <section className="le-cc-section" data-testid="llm-settings-workspaces-stub" style={{ marginTop: '1rem' }}>
          <h2 className="le-h1" style={{ fontSize: '1.1rem' }}>
            Staged workspaces
          </h2>
          <p className="forge-support">
            Fleet-linked model workspaces will land here — use Models for provider keys and routing today.
          </p>
        </section>
      )
    }
    return <LlmSettingsForm />
  }

  return (
    <>
      <PageHeader
        title={STUDIO_VOCAB.llmPreferences}
        purpose="Tell Studio which models may answer you on this computer, then sanity-check with Chat."
        subtitle={ROUTE_SUBTITLE.llmPreferencesUtility}
        secondaryMenuItems={[
          { key: 'fleet', to: '/settings/fleet', label: STUDIO_VOCAB.fleetPreferences },
          { key: 'agent', to: '/settings/agent-runtime', label: STUDIO_VOCAB.agentRuntimeInspect },
        ]}
      />
      <div style={{ marginBottom: '0.75rem' }}>
        <AdvancedSurfaceFraming frame={ADVANCED_SURFACE_FRAMES.llmPreferences} />
      </div>
      {stagedWorkspaces && !packAiSetup ? (
        <>
          <div className="le-settings-workspace-tabs" role="tablist" aria-label="AI Setup sections">
            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === 'models'}
              className={`le-btn le-btn--small${workspaceTab === 'models' ? ' le-btn--primary' : ''}`}
              onClick={() => setWorkspaceTab('models')}
            >
              Models
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === 'workspaces'}
              className={`le-btn le-btn--small${workspaceTab === 'workspaces' ? ' le-btn--primary' : ''}`}
              onClick={() => setWorkspaceTab('workspaces')}
            >
              Workspaces
            </button>
          </div>
          {renderForm()}
        </>
      ) : (
        renderForm()
      )}
    </>
  )
}
