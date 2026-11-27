import type { ProcessModel, ProcessNode } from '../api/processMap'

function nodeState(node: ProcessNode): string {
  if (node.queue.some((item) => item.failed)) return 'Failed'
  if (node.queue.some((item) => item.retries > 0)) return 'Retried'
  if (node.queue.length > 0) return 'Current'
  return 'Idle'
}

export function ProcessMap({ model }: { model: ProcessModel }) {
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
                <li key={node.id}>{node.label} {nodeState(node)}</li>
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
    </section>
  )
}
