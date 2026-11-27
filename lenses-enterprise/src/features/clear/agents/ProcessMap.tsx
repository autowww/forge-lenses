import type { ProcessModel } from '../api/processMap'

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
                <li key={node.id}>{node.label}</li>
              ))}
          </ol>
        </div>
      ))}
    </section>
  )
}
