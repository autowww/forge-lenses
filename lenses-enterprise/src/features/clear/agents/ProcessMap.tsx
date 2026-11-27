import { useState } from 'react'
import type { ProcessModel, ProcessNode, ProcessQueueItem } from '../api/processMap'

function nodeState(node: ProcessNode): string {
  if (node.queue.some((item) => item.failed)) return 'Failed'
  if (node.queue.some((item) => item.retries > 0)) return 'Retried'
  if (node.queue.length > 0) return 'Current'
  return 'Idle'
}

function queueLine(item: ProcessQueueItem): string {
  const base = item.title === '' ? item.key : `${item.title} ${item.key}`
  const failed = item.failed ? ' Failed' : ''
  const retries = item.retries > 0 ? ` Retries ${item.retries}` : ''
  return `${base}${failed}${retries}`
}

function targetLabel(model: ProcessModel, id: string): string {
  return model.nodes.find((node) => node.id === id)?.label ?? id
}

function handoffLines(model: ProcessModel, nodeId: string): string[] {
  const outgoing = (model.edges ?? []).filter((edge) => edge.from === nodeId)
  if (outgoing.length === 0) return ['This step has no handoff.']
  return outgoing.map((edge) => {
    const target = targetLabel(model, edge.to)
    if (edge.type === 'handoff') return `Hands off to ${target}.`
    return edge.label ? `${edge.label} Returns to ${target}.` : `Returns to ${target}.`
  })
}

function traceChoices(model: ProcessModel): { key: string; label: string }[] {
  const labels = new Map<string, string>()
  for (const node of model.nodes) {
    for (const item of node.queue) {
      if (!labels.has(item.key)) labels.set(item.key, item.title === '' ? item.key : item.title)
    }
  }
  return [...labels.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, label]) => ({ key, label }))
}

function shownNode(model: ProcessModel, selectedId: string | null, traceKey: string): ProcessNode | null {
  if (traceKey !== '') {
    return model.nodes.find((node) => node.queue.some((item) => item.key === traceKey)) ?? null
  }
  return model.nodes.find((node) => node.id === selectedId) ?? null
}

export function ProcessMap({ model }: { model: ProcessModel }) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [traceKey, setTraceKey] = useState('')
  const shown = shownNode(model, selectedId, traceKey)
  const traceMissing = traceKey !== '' && shown === null
  const items = shown ? (traceKey === '' ? shown.queue : shown.queue.filter((item) => item.key === traceKey)) : []

  return (
    <section>
      <h2>Process</h2>
      {model.lanes.map((lane) => (
        <div key={lane.id}>
          <h3>{lane.label}</h3>
          <ol>
            {model.nodes
              .filter((node) => node.lane === lane.id)
              .map((node) => (
                <li key={node.id}>{[
                  <button
                    key="label"
                    type="button"
                    aria-pressed={shown?.id === node.id}
                    onClick={() => {
                      if (traceKey !== '') return
                      setSelectedId(node.id)
                    }}
                  >{node.label}</button>,
                  ` ${nodeState(node)}`,
                ]}</li>
              ))}
          </ol>
        </div>
      ))}
      <svg aria-label="Process edges">
        {(model.edges ?? []).map((edge) => (
          <g key={`${edge.type}:${edge.from}:${edge.to}`}>
            <line
              data-from={edge.from}
              data-to={edge.to}
              strokeDasharray={edge.type === 'retry' ? '4 4' : undefined}
            />
            {edge.label ? <text>{edge.label}</text> : null}
          </g>
        ))}
      </svg>
      <label>
        <span>Trace</span>
        <select value={traceKey} onChange={(event) => setTraceKey(event.target.value)}>
          <option value="">All requirements</option>
          {traceChoices(model).map((choice) => (
            <option key={choice.key} value={choice.key}>{choice.label}</option>
          ))}
        </select>
      </label>
      <section aria-label="Queue">
        {traceMissing ? <p>This requirement is not on the map.</p> : null}
        {!traceMissing && shown ? (
          <>
            <p>{shown.label}</p>
            {items.length === 0 ? <p>No requirements are at this step.</p> : items.map((item, index) => (
              <p key={`${item.key}:${index}`}>{queueLine(item)}</p>
            ))}
            {handoffLines(model, shown.id).map((line, index) => (
              <p key={`${index}:${line}`}>{line}</p>
            ))}
          </>
        ) : null}
        {!traceMissing && !shown ? <p>Select a step to see its queue.</p> : null}
      </section>
    </section>
  )
}
