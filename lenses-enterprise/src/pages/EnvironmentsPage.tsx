import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiGetJson, apiPostJson } from '../api/http'
import { PageHeader, StatePanel } from '../components/page'
import { CreateEnvironmentWizard } from '../components/environments/CreateEnvironmentWizard'
import { EnvironmentDetailPanel } from '../components/environments/EnvironmentDetailPanel'
import { EnvironmentTopologyCanvas } from '../components/environments/EnvironmentTopologyCanvas'
import { EnvironmentVersionsDrawer } from '../components/environments/EnvironmentVersionsDrawer'
import {
  buildEnvironmentCards,
  loadSavedPositions,
  type EnvironmentRow,
  type SavedPositions,
  type TelemetryRow,
  type TemplateRow,
  savePositions,
} from '../components/environments/environmentTopologyModel'
import { environmentsFeatureEnabled, squareUiEnabled } from '../util/experimentalFlags'
import { DeploySquareLanding } from '../components/square/DeploySquareLanding'

type ViewMode = 'map' | 'table'

export function EnvironmentsPage() {
  const clientEnabled = environmentsFeatureEnabled()
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [rows, setRows] = useState<EnvironmentRow[]>([])
  const [telemetry, setTelemetry] = useState<TelemetryRow[]>([])
  const [templates, setTemplates] = useState<TemplateRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [versionsEnvId, setVersionsEnvId] = useState<string | null>(null)
  const [view, setView] = useState<ViewMode>('map')
  const [positions, setPositions] = useState<SavedPositions>(() => loadSavedPositions())
  const [selectedEnvId, setSelectedEnvId] = useState<string | null>(null)
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [en, list, tel, tpl] = await Promise.all([
      apiGetJson<{ enabled?: boolean }>('/api/environments/enabled'),
      apiGetJson<{ environments?: EnvironmentRow[] }>('/api/environments'),
      apiGetJson<{ telemetry?: TelemetryRow[] }>('/api/environments/telemetry'),
      apiGetJson<{ templates?: TemplateRow[] }>('/api/environments/templates'),
    ])
    setEnabled(Boolean(en.enabled))
    setRows(list.environments ?? [])
    setTelemetry(tel.telemetry ?? [])
    setTemplates(tpl.templates ?? [])
    setError(null)
  }, [])

  useEffect(() => {
    void load().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
    const id = window.setInterval(() => {
      void load().catch(() => undefined)
    }, 30_000)
    return () => window.clearInterval(id)
  }, [load])

  const cards = useMemo(
    () => buildEnvironmentCards(rows, telemetry, templates),
    [rows, telemetry, templates],
  )

  const selectedCard = useMemo(
    () => cards.find((c) => c.id === selectedEnvId) ?? null,
    [cards, selectedEnvId],
  )
  const selectedEnv = useMemo(
    () => rows.find((r) => r.id === selectedEnvId) ?? null,
    [rows, selectedEnvId],
  )
  const selectedService = useMemo(
    () => selectedCard?.services.find((s) => s.id === selectedServiceId) ?? null,
    [selectedCard, selectedServiceId],
  )

  useEffect(() => {
    if (!selectedEnvId && cards.length) {
      setSelectedEnvId(cards[0].id)
    }
  }, [cards, selectedEnvId])

  const handlePositionsChange = useCallback((next: SavedPositions) => {
    setPositions(next)
    savePositions(next)
  }, [])

  const runAction = useCallback(
    async (path: string) => {
      if (!selectedEnvId) return
      setBusy(true)
      try {
        await apiPostJson(path, {})
        await load()
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : String(e))
      } finally {
        setBusy(false)
      }
    },
    [load, selectedEnvId],
  )

  if (!clientEnabled) {
    return (
      <StatePanel
        variant="not_configured"
        title="Environments"
        description="Studio build has environments disabled (VITE_EXPERIMENTAL_ENVIRONMENTS=0). Rebuild without that flag to use provisioning."
      />
    )
  }

  if (enabled === false) {
    return (
      <StatePanel
        variant="not_configured"
        title="Environments"
        description="Server has environments disabled (LENSES_EXPERIMENTAL_ENVIRONMENTS=0 on the Lenses process)."
      />
    )
  }

  const grouped = rows.reduce<Record<string, EnvironmentRow[]>>((acc, row) => {
    const key = row.app_id || 'unknown'
    acc[key] = acc[key] ?? []
    acc[key].push(row)
    return acc
  }, {})

  return (
    <div className="le-page le-page--env-topology">
      {squareUiEnabled() ? <DeploySquareLanding /> : null}
      <PageHeader
        title="Environments"
        subtitle="Fleet compose stacks — drag the map, click services for status and descriptions."
        actions={
          <>
            <div className="le-env-topology__view-toggle" role="tablist" aria-label="View mode">
              <button
                type="button"
                className={`fc-btn ${view === 'map' ? 'fc-btn--primary' : 'fc-btn--secondary'}`}
                role="tab"
                aria-selected={view === 'map'}
                onClick={() => setView('map')}
              >
                Map
              </button>
              <button
                type="button"
                className={`fc-btn ${view === 'table' ? 'fc-btn--primary' : 'fc-btn--secondary'}`}
                role="tab"
                aria-selected={view === 'table'}
                onClick={() => setView('table')}
              >
                Table
              </button>
            </div>
            <button type="button" className="fc-btn fc-btn--secondary" onClick={() => void load()}>
              Refresh
            </button>
            <button type="button" className="fc-btn fc-btn--primary" onClick={() => setWizardOpen(true)}>
              Create environment
            </button>
          </>
        }
      />
      {error ? <StatePanel variant="error" title="Error" description={error} /> : null}

      {view === 'map' ? (
        <div className="le-env-topology-layout">
          <EnvironmentTopologyCanvas
            cards={cards}
            positions={positions}
            onPositionsChange={handlePositionsChange}
            selectedEnvId={selectedEnvId}
            selectedServiceId={selectedServiceId}
            onSelectEnv={(id) => {
              setSelectedEnvId(id)
              setSelectedServiceId(null)
            }}
            onSelectService={(envId, serviceId) => {
              setSelectedEnvId(envId)
              setSelectedServiceId(serviceId)
            }}
          />
          <EnvironmentDetailPanel
            card={selectedCard}
            env={selectedEnv}
            service={selectedService}
            busy={busy}
            onVersions={() => selectedEnvId && setVersionsEnvId(selectedEnvId)}
            onStart={() => void runAction(`/api/environments/${encodeURIComponent(selectedEnvId ?? '')}/start`)}
            onStop={() => void runAction(`/api/environments/${encodeURIComponent(selectedEnvId ?? '')}/stop`)}
          />
        </div>
      ) : (
        Object.entries(grouped).map(([app, envs]) => (
          <section key={app} className="le-card">
            <h2>{app}</h2>
            <table className="le-table">
              <thead>
                <tr>
                  <th>Environment</th>
                  <th>State</th>
                  <th>Gateway</th>
                  <th>Ports</th>
                  <th>Digest</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {envs.map((e) => (
                  <tr
                    key={e.id}
                    className={selectedEnvId === e.id ? 'le-table__row--selected' : undefined}
                    onClick={() => {
                      setSelectedEnvId(e.id)
                      setView('map')
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    <td>{e.env_id}</td>
                    <td>{e.state}</td>
                    <td className="le-mono">{e.gateway_slug ?? '—'}</td>
                    <td className="le-mono">
                      {e.ports?.app ? `app:${e.ports.app}` : '—'}
                      {e.ports?.postgres ? ` pg:${e.ports.postgres}` : ''}
                    </td>
                    <td className="le-mono">{e.deployment?.digest?.slice(0, 19) ?? '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="fc-btn fc-btn--secondary"
                        onClick={(ev) => {
                          ev.stopPropagation()
                          setVersionsEnvId(e.id)
                        }}
                      >
                        Versions
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))
      )}

      {!rows.length && !error ? (
        <StatePanel variant="empty" title="No environments" description="Adopted stacks appear after Fleet sync." />
      ) : null}

      <CreateEnvironmentWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onComplete={() => {
          setWizardOpen(false)
          void load()
        }}
      />
      <EnvironmentVersionsDrawer
        environmentId={versionsEnvId ?? ''}
        open={Boolean(versionsEnvId)}
        onClose={() => setVersionsEnvId(null)}
      />
    </div>
  )
}
