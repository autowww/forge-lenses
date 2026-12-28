import type { ReactNode } from 'react'
import { Button } from '../ui/Button'
import { FocusButton } from '../ui/FocusButton'
import { StatePanel } from '../ui/StatePanel'
import { ProcessMap } from './ProcessMap'
import { RunsView } from './RunsView'
import { useAgentsProcess } from './useAgentsProcess'
import '../styles/clear-page.css'

function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="lc-page" data-testid="agents-process-page">
      <header className="lc-page-head">
        <div className="lc-page-head__text">
          <h1 className="lc-page-head__title">Agents</h1>
          <p className="lc-page-head__lead">Where the work moves, and which runs are not linked.</p>
        </div>
        <div className="lc-page-head__actions">
          <FocusButton />
        </div>
      </header>
      {children}
    </div>
  )
}

export function AgentsProcessPage() {
  const { status, model, requirements, error, refresh } = useAgentsProcess()

  if (model === null) {
    if (status === 'error') {
      return (
        <PageShell>
          <StatePanel
            variant="error"
            title="The process could not be loaded"
            description={error}
            action={<Button onClick={refresh}>Try again</Button>}
          />
        </PageShell>
      )
    }
    return (
      <PageShell>
        <StatePanel variant="loading" title="Loading the process" />
      </PageShell>
    )
  }

  return (
    <PageShell>
      {error !== '' ? (
        <div className="lc-notice lc-notice--stale" role="alert">
          <p className="lc-notice__text">{error}</p>
          <Button onClick={refresh}>Try again</Button>
        </div>
      ) : null}
      <ProcessMap model={model} />
      <RunsView runs={model.unlinked_runs ?? []} requirements={requirements} onLinked={refresh} />
    </PageShell>
  )
}
