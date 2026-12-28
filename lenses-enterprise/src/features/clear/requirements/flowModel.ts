import type { PhaseId, PhaseSummary, RepoSummary, RequirementItem } from '../api/requirements'

export type CardTone = 'idle' | 'waiting' | 'running' | 'blocked' | 'done'

export function cardTone(item: RequirementItem): CardTone {
  if (item.state === 'blocked') return 'blocked'
  if (item.state === 'shipped' || item.state === 'closed') return 'done'
  if (item.state === 'running' || item.state === 'planning') return 'running'
  if (item.needs_you === true) return 'waiting'
  return 'idle'
}

export const PHASE_CAPTIONS: Record<PhaseId, string> = {
  define: 'Describe the outcome',
  plan: 'Break down and approve',
  build: 'Assign and implement',
  review: 'Check the evidence',
  release: 'Approve and deliver',
}

export type FlowColumn = {
  phase: PhaseSummary
  items: RequirementItem[]
}

export function columnsFor(
  phases: PhaseSummary[],
  items: RequirementItem[],
): { columns: FlowColumn[]; unplaced: RequirementItem[] } {
  const columns: FlowColumn[] = phases.map((phase) => ({
    phase,
    items: [],
  }))
  const unplaced: RequirementItem[] = []

  for (const item of items) {
    const column = columns.find((entry) => entry.phase.id === item.phase)
    if (column) {
      column.items.push(item)
    } else {
      unplaced.push(item)
    }
  }

  return { columns, unplaced }
}

export type Grouping = 'none' | 'repository' | 'agent'

export const GROUPINGS: readonly Grouping[] = ['none', 'repository', 'agent']

export type FlowLane = {
  id: string
  label: string
  items: RequirementItem[]
}

export function lanesFor(
  grouping: Grouping,
  repos: RepoSummary[],
  items: RequirementItem[],
): FlowLane[] {
  if (grouping === 'none') {
    return [{ id: 'all', label: 'All requirements', items }]
  }
  if (grouping === 'agent') {
    return agentLanes(items)
  }
  return repositoryLanes(repos, items)
}

function repositoryLanes(repos: RepoSummary[], items: RequirementItem[]): FlowLane[] {
  const itemsByRepo = new Map<string, RequirementItem[]>()
  for (const item of items) {
    const bucket = itemsByRepo.get(item.repo)
    if (bucket) {
      bucket.push(item)
    } else {
      itemsByRepo.set(item.repo, [item])
    }
  }

  const lanes: FlowLane[] = []
  const seen = new Set<string>()

  for (const repo of repos) {
    if (seen.has(repo.name)) continue
    const laneItems = itemsByRepo.get(repo.name)
    if (!laneItems || laneItems.length === 0) continue
    seen.add(repo.name)
    lanes.push({
      id: `repo:${repo.name}`,
      label: repo.name,
      items: laneItems,
    })
  }

  for (const item of items) {
    if (seen.has(item.repo)) continue
    const laneItems = itemsByRepo.get(item.repo)
    if (!laneItems || laneItems.length === 0) continue
    seen.add(item.repo)
    lanes.push({
      id: `repo:${item.repo}`,
      label: item.repo,
      items: laneItems,
    })
  }

  return lanes
}

function agentLanes(items: RequirementItem[]): FlowLane[] {
  const itemsByAgent = new Map<string, RequirementItem[]>()
  const unassigned: RequirementItem[] = []

  for (const item of items) {
    if (item.agent === '') {
      unassigned.push(item)
      continue
    }
    const bucket = itemsByAgent.get(item.agent)
    if (bucket) {
      bucket.push(item)
    } else {
      itemsByAgent.set(item.agent, [item])
    }
  }

  const lanes: FlowLane[] = []
  for (const [name, laneItems] of itemsByAgent) {
    lanes.push({
      id: `agent:${name}`,
      label: name,
      items: laneItems,
    })
  }
  if (unassigned.length > 0) {
    lanes.push({
      id: 'agent:',
      label: 'Unassigned',
      items: unassigned,
    })
  }
  return lanes
}
