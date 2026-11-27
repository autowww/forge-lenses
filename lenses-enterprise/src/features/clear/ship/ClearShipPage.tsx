import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { apiGetJson } from '../../../api/http'
import { fetchRequirements, requirementPath } from '../api/requirements'
import { Button } from '../ui/Button'
import { StatePanel } from '../ui/StatePanel'
import { environmentsOf, type EnvironmentsView } from './environmentsOf'
import { flowsOf, type FlowsView } from './flowsOf'
import { pipelineRows, type PipelineRow } from './pipelineRows'
import '../styles/clear-page.css'

const PANELS = ['environments', 'pipeline', 'flows'] as const

type Panel = (typeof PANELS)[number]

const SECTIONS: { panel: Panel; label: string }[] = [
  { panel: 'environments', label: 'Environments' },
  { panel: 'pipeline', label: 'Pipeline' },
  { panel: 'flows', label: 'Flows' },
]

type Phase = 'loading' | 'ready' | 'error'

function isPanel(value: string | undefined): value is Panel {
  return (PANELS as readonly string[]).includes(value ?? '')
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

function ShipSections({ panel }: { panel: Panel }) {
  return (
    <nav aria-label="Ship sections">
      <ul>
        {SECTIONS.map((section) => (
          <li key={section.panel}>
            <Link
              to={`/ship/${section.panel}`}
              aria-current={section.panel === panel ? 'page' : undefined}
            >
              {section.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function EnvironmentsPanel({
  phase,
  view,
  onRetry,
}: {
  phase: Phase
  view: EnvironmentsView | null
  onRetry: () => void
}) {
  if (phase === 'loading') {
    return <StatePanel variant="loading" title="Loading environments" />
  }
  if (phase === 'error' || view == null) {
    return (
      <StatePanel
        variant="error"
        title="The environments could not be loaded."
        action={<Button onClick={onRetry}>Try again</Button>}
      />
    )
  }
  if (view.disabled) {
    return <p>Environments are turned off for this workspace.</p>
  }
  if (view.environments.length === 0) {
    return <p>No environments.</p>
  }
  return (
    <ul>
      {view.environments.map((card) => (
        <li key={card.id}>
          <h2>{card.id}</h2>
          {card.status !== '' ? <p>{card.status}</p> : null}
        </li>
      ))}
    </ul>
  )
}

function FlowsPanel() {
  const [phase, setPhase] = useState<Phase>('loading')
  const [view, setView] = useState<FlowsView | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false
    setPhase('loading')
    setView(null)

    apiGetJson<unknown>('/api/deploy/flows', { signal: controller.signal })
      .then((body) => {
        if (cancelled) return
        const parsed = flowsOf(body)
        if (parsed == null) {
          setView(null)
          setPhase('error')
          return
        }
        setView(parsed)
        setPhase('ready')
      })
      .catch((error: unknown) => {
        if (cancelled || isAbort(error)) return
        setView(null)
        setPhase('error')
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [attempt])

  if (phase === 'loading') {
    return <StatePanel variant="loading" title="Loading flows" />
  }
  if (phase === 'error' || view == null) {
    return (
      <StatePanel
        variant="error"
        title="The flows could not be loaded."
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
  if (view.kind === 'disabled') {
    return <p>Flows are turned off for this workspace.</p>
  }
  if (view.kind === 'unconfigured') {
    return <p>Flows are not configured for this workspace.</p>
  }
  if (view.flows.length === 0) {
    return <p>No flows.</p>
  }
  return (
    <ul>
      {view.flows.map((flow) => (
        <li key={flow.id}>
          <h2>{flow.id}</h2>
          {flow.name !== '' && flow.name !== flow.id ? <p>{flow.name}</p> : null}
        </li>
      ))}
    </ul>
  )
}

function PipelinePanel() {
  const [phase, setPhase] = useState<Phase>('loading')
  const [rows, setRows] = useState<PipelineRow[]>([])
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false
    setPhase('loading')
    setRows([])

    fetchRequirements(controller.signal)
      .then((list) => {
        if (cancelled) return
        setRows(pipelineRows(list))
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
    return <StatePanel variant="loading" title="Loading the pipeline" />
  }
  if (phase === 'error') {
    return (
      <StatePanel
        variant="error"
        title="The pipeline could not be loaded."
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
    return <p>No requirement is in the pipeline.</p>
  }
  return (
    <ul>
      {rows.map((row) => {
        const name = row.title !== '' ? row.title : row.key
        return (
          <li key={row.key}>
            <Link to={requirementPath(row.key)}>{name}</Link>
            <span>{row.key}</span>
            {row.repo !== '' ? <span>{row.repo}</span> : null}
          </li>
        )
      })}
    </ul>
  )
}

export function ClearShipPage() {
  const { panel: rawPanel } = useParams()
  const panel = isPanel(rawPanel) ? rawPanel : null
  const [phase, setPhase] = useState<Phase>('loading')
  const [view, setView] = useState<EnvironmentsView | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (panel !== 'environments') return
    const controller = new AbortController()
    let cancelled = false
    setPhase('loading')
    setView(null)

    apiGetJson<unknown>('/api/environments', { signal: controller.signal })
      .then((body) => {
        if (cancelled) return
        const parsed = environmentsOf(body)
        if (parsed == null) {
          setView(null)
          setPhase('error')
          return
        }
        setView(parsed)
        setPhase('ready')
      })
      .catch((error: unknown) => {
        if (cancelled || isAbort(error)) return
        setView(null)
        setPhase('error')
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [panel, attempt])

  if (panel == null) {
    return <Navigate to="/ship/environments" replace />
  }

  return (
    <div className="lc-page">
      <header className="lc-page-head">
        <h1 className="lc-page-head__title">Ship</h1>
      </header>
      <ShipSections panel={panel} />
      {/* The pipeline is not on this page yet. */}
      {panel === 'pipeline' ? <PipelinePanel /> : null}
      {/* Flows are not on this page yet. */}
      {panel === 'flows' ? <FlowsPanel /> : null}
      {panel === 'environments' ? (
        <EnvironmentsPanel
          phase={phase}
          view={view}
          onRetry={() => {
            setAttempt((current) => current + 1)
          }}
        />
      ) : null}
    </div>
  )
}
