export type ProcessLane = {
  id: string
  label: string
}

export type ProcessQueueItem = {
  key: string
  title: string
  repo: string
  epic_id: string
  retries: number
  failed: boolean
}

export type ProcessNode = {
  id: string
  label: string
  lane: string
  queue: ProcessQueueItem[]
}

export type ProcessEdge = {
  from: string
  to: string
  type: 'handoff' | 'retry'
  label?: string
}

export type UnlinkedRun = {
  run_slug: string
  run_id: string
  verdict: string
  repo: string
  commit: string
}

export type ProcessModel = {
  lanes: ProcessLane[]
  nodes: ProcessNode[]
  edges: ProcessEdge[]
  unlinked_runs?: UnlinkedRun[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nonEmpty(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function finiteNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function queueOf(value: unknown): ProcessQueueItem[] {
  if (!Array.isArray(value)) return []
  const items: ProcessQueueItem[] = []
  for (const item of value) {
    if (!isRecord(item)) continue
    const key = nonEmpty(item.key)
    if (key === null) continue
    items.push({
      key,
      title: text(item.title),
      repo: text(item.repo),
      epic_id: text(item.epic_id),
      retries: finiteNumber(item.retries),
      failed: item.failed === true,
    })
  }
  return items
}

function isEdgeType(value: unknown): value is ProcessEdge['type'] {
  return value === 'handoff' || value === 'retry'
}

function runsOf(value: unknown): UnlinkedRun[] {
  if (!isRecord(value) || !Array.isArray(value.unlinked_runs)) return []
  const runs: UnlinkedRun[] = []
  for (const item of value.unlinked_runs) {
    if (!isRecord(item)) continue
    const runSlug = nonEmpty(item.run_slug)
    if (runSlug === null) continue
    runs.push({
      run_slug: runSlug,
      run_id: text(item.run_id),
      verdict: text(item.verdict),
      repo: text(item.repo),
      commit: text(item.commit),
    })
  }
  return runs
}

function edgesOf(value: unknown, nodeIds: ReadonlySet<string>): ProcessEdge[] {
  if (!isRecord(value) || !Array.isArray(value.edges)) return []
  const edges: ProcessEdge[] = []
  for (const item of value.edges) {
    if (!isRecord(item)) continue
    const from = nonEmpty(item.from)
    const to = nonEmpty(item.to)
    if (from === null || to === null || !isEdgeType(item.type)) continue
    if (!nodeIds.has(from) || !nodeIds.has(to)) continue
    const edge: ProcessEdge = { from, to, type: item.type }
    const label = nonEmpty(item.label)
    if (label !== null) edge.label = label
    edges.push(edge)
  }
  return edges
}

export function processOf(value: unknown): ProcessModel {
  const lanes: ProcessLane[] = []
  const laneIds = new Set<string>()
  if (isRecord(value) && Array.isArray(value.lanes)) {
    for (const item of value.lanes) {
      if (!isRecord(item)) continue
      const id = nonEmpty(item.id)
      const label = nonEmpty(item.label)
      if (id === null || label === null) continue
      lanes.push({ id, label })
      laneIds.add(id)
    }
  }
  const nodes: ProcessNode[] = []
  if (isRecord(value) && Array.isArray(value.nodes)) {
    for (const item of value.nodes) {
      if (!isRecord(item)) continue
      const id = nonEmpty(item.id)
      const lane = nonEmpty(item.lane)
      if (id === null || lane === null || !laneIds.has(lane)) continue
      nodes.push({
        id,
        label: nonEmpty(item.label) ?? id,
        lane,
        queue: queueOf(item.queue),
      })
    }
  }
  const nodeIds = new Set(nodes.map((node) => node.id))
  return { lanes, nodes, edges: edgesOf(value, nodeIds), unlinked_runs: runsOf(value) }
}
