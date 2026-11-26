import type { PhaseId, PhaseSummary, RequirementItem } from '../api/requirements'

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
