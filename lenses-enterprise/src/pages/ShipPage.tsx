import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { NestedPageContext, PageHeader } from '../components/page'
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
  const { panel: panelParam } = useParams()
  const [sp, setSp] = useSearchParams()
  const navigate = useNavigate()
  const requested = panelParam === undefined ? sp.get('panel') : panelParam
  const panel: ShipPanel = PANELS.some((item) => item.id === requested)
    ? (requested as ShipPanel)
    : 'environments'

  const select = (next: ShipPanel) => {
    if (panelParam === undefined) {
      const params = new URLSearchParams(sp)
      params.set('panel', next)
      setSp(params, { replace: true })
      return
    }
    const params = new URLSearchParams(sp)
    params.delete('panel')
    const query = params.toString()
    navigate(query.length > 0 ? `/ship/${next}?${query}` : `/ship/${next}`, { replace: true })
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
      <NestedPageContext value={true}>
        {panel === 'environments' ? <EnvironmentsPage /> : null}
        {panel === 'pipeline' ? <DeliveryPipelinePage /> : null}
        {panel === 'flows' ? <FlowScriptPage /> : null}
      </NestedPageContext>
    </>
  )
}
