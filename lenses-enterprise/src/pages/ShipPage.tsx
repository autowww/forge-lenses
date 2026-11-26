import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../components/page'
import { DeliveryPipelinePage } from './DeliveryPipelinePage'
import { EnvironmentsPage } from './EnvironmentsPage'
import { FlowScriptPage } from './FlowScriptPage'

const PANELS = [
  { id: 'environments', label: 'Environments' },
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'flows', label: 'Flows' },
] as const

type ShipPanel = (typeof PANELS)[number]['id']

export function ShipPage() {
  const [sp, setSp] = useSearchParams()
  const requested = sp.get('panel')
  const panel: ShipPanel = PANELS.some((item) => item.id === requested) ? (requested as ShipPanel) : 'environments'

  const select = (next: ShipPanel) => {
    const params = new URLSearchParams(sp)
    params.set('panel', next)
    setSp(params, { replace: true })
  }

  return (
    <>
      <PageHeader
        title="Ship"
        purpose="Environments, the pipeline, and the flow a rollout uses."
      />
      <nav aria-label="Ship panels" className="le-form-row">
        {PANELS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`le-btn${panel === item.id ? ' le-btn--primary' : ''}`}
            onClick={() => select(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
      {panel === 'environments' ? <EnvironmentsPage /> : null}
      {panel === 'pipeline' ? <DeliveryPipelinePage /> : null}
      {panel === 'flows' ? <FlowScriptPage /> : null}
    </>
  )
}
