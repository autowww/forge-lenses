export type FlowItem = {
  id: string
  name: string
}

export type FlowsView =
  | { kind: 'disabled' }
  | { kind: 'unconfigured' }
  | { kind: 'ready'; flows: FlowItem[] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0) return null
  return value
}

function flowOf(item: unknown): FlowItem | null {
  if (!isRecord(item)) return null
  const id = nonEmptyString(item.id) ?? nonEmptyString(item.name)
  if (id == null) return null
  const name = nonEmptyString(item.name) ?? ''
  return { id, name }
}

export function flowsOf(body: unknown): FlowsView | null {
  if (!isRecord(body)) return null
  if (body.feature_disabled === true) {
    return { kind: 'disabled' }
  }
  if (body.error === 'fleet_not_configured') {
    return { kind: 'unconfigured' }
  }
  if (body.ok !== true || !Array.isArray(body.flows)) return null
  const flows: FlowItem[] = []
  for (const item of body.flows) {
    const flow = flowOf(item)
    if (flow != null) flows.push(flow)
  }
  return { kind: 'ready', flows }
}
