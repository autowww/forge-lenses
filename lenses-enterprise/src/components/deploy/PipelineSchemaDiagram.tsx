/** Build a simple SVG-oriented pipeline diagram model from API pipeline payload. */

export type PipelineDiagramNode = {
  id: string
  label: string
  kind: 'environment' | 'gate' | 'artifact' | 'migration'
  rank: number
}

export type PipelineDiagramEdge = {
  from: string
  to: string
  label?: string
}

export type PipelineDiagramModel = {
  nodes: PipelineDiagramNode[]
  edges: PipelineDiagramEdge[]
  app?: string
}

type PipelinePayload = {
  pipeline?: {
    app?: string
    artifact?: { repository?: string; tag_strategy?: string }
    environments?: Array<{ id?: string; rank?: number; promotes_to?: string }>
    gates?: Array<{ id?: string; environment?: string; kind?: string; required?: boolean }>
    migration?: Record<string, string>
  }
}

export function buildPipelineDiagramModel(payload: PipelinePayload): PipelineDiagramModel {
  const pipeline = payload.pipeline ?? {}
  const nodes: PipelineDiagramNode[] = []
  const edges: PipelineDiagramEdge[] = []
  const envs = [...(pipeline.environments ?? [])].sort(
    (a, b) => Number(a.rank ?? 0) - Number(b.rank ?? 0),
  )
  for (const env of envs) {
    const id = String(env.id ?? '')
    if (!id) continue
    nodes.push({ id: `env:${id}`, label: id, kind: 'environment', rank: Number(env.rank ?? 0) })
    if (env.promotes_to) {
      edges.push({ from: `env:${id}`, to: `env:${env.promotes_to}`, label: 'promote' })
    }
  }
  if (pipeline.artifact?.repository) {
    nodes.push({
      id: 'artifact:main',
      label: pipeline.artifact.repository,
      kind: 'artifact',
      rank: -1,
    })
    for (const env of envs) {
      const eid = String(env.id ?? '')
      if (eid) edges.push({ from: 'artifact:main', to: `env:${eid}`, label: 'deploy' })
    }
  }
  for (const gate of pipeline.gates ?? []) {
    const gid = String(gate.id ?? '')
    const env = String(gate.environment ?? '')
    if (!gid || !env) continue
    nodes.push({
      id: `gate:${gid}`,
      label: `${gid} (${gate.kind ?? 'gate'})`,
      kind: 'gate',
      rank: Number(envs.find((e) => e.id === env)?.rank ?? 0) + 0.5,
    })
    edges.push({ from: `gate:${gid}`, to: `env:${env}`, label: gate.required ? 'required' : 'optional' })
  }
  if (pipeline.migration && Object.keys(pipeline.migration).length > 0) {
    nodes.push({ id: 'migration:plan', label: 'Migration plan', kind: 'migration', rank: 99 })
    const firstEnv = envs[0]?.id
    if (firstEnv) edges.push({ from: 'migration:plan', to: `env:${firstEnv}`, label: 'migrates' })
  }
  nodes.sort((a, b) => a.rank - b.rank)
  return { nodes, edges, app: pipeline.app }
}

type DiagramProps = {
  model: PipelineDiagramModel | null
  appName?: string
}

export function PipelineSchemaDiagram({ model, appName }: DiagramProps) {
  if (!model) {
    return <p className="ks-muted">No pipeline diagram available.</p>
  }
  const width = 640
  const height = Math.max(180, model.nodes.length * 48 + 40)
  const envNodes = model.nodes.filter((n) => n.kind === 'environment')
  const colW = envNodes.length ? width / (envNodes.length + 1) : width / 2
  const positions = new Map<string, { x: number; y: number }>()
  envNodes.forEach((n, i) => {
    positions.set(n.id, { x: colW * (i + 1), y: height - 56 })
  })
  model.nodes.forEach((n) => {
    if (n.kind === 'gate') {
      const target = model.edges.find((e) => e.from === n.id)?.to
      const base = target ? positions.get(target) : undefined
      positions.set(n.id, { x: base?.x ?? colW, y: 48 })
    }
    if (n.kind === 'artifact') positions.set(n.id, { x: colW, y: height / 2 })
    if (n.kind === 'migration') positions.set(n.id, { x: width - colW, y: height / 2 })
  })
  return (
    <section className="ks-card" aria-label="Pipeline diagram">
      <h2>{appName ?? model.app ?? 'Pipeline'}</h2>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} role="img">
        <title>{appName ?? model.app ?? 'Delivery pipeline'}</title>
        {model.edges.map((e) => {
          const a = positions.get(e.from)
          const b = positions.get(e.to)
          if (!a || !b) return null
          return (
            <line
              key={`${e.from}-${e.to}-${e.label ?? ''}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="var(--ks-border-strong, #94a3b8)"
              strokeWidth={1.5}
              markerEnd="url(#arrow)"
            />
          )
        })}
        <defs>
          <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill="var(--ks-border-strong, #94a3b8)" />
          </marker>
        </defs>
        {model.nodes.map((n) => {
          const p = positions.get(n.id)
          if (!p) return null
          const fill =
            n.kind === 'environment'
              ? 'var(--ks-accent-muted, #dbeafe)'
              : n.kind === 'gate'
                ? 'var(--ks-surface-2, #f1f5f9)'
                : 'var(--ks-surface-1, #fff)'
          return (
            <g key={n.id} transform={`translate(${p.x - 72}, ${p.y - 16})`}>
              <rect width={144} height={32} rx={6} fill={fill} stroke="var(--ks-border, #cbd5e1)" />
              <text x={72} y={20} textAnchor="middle" fontSize={11}>
                {n.label}
              </text>
            </g>
          )
        })}
      </svg>
    </section>
  )
}
