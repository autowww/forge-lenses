export type EnvironmentCard = {
  id: string
  status: string
}

export type EnvironmentsView = {
  disabled: boolean
  environments: EnvironmentCard[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0) return null
  return value
}

function cardOf(item: unknown): EnvironmentCard | null {
  if (!isRecord(item)) return null
  const id = nonEmptyString(item.id) ?? nonEmptyString(item.env_id) ?? nonEmptyString(item.name)
  if (id == null) return null
  const status = typeof item.status === 'string' ? item.status : ''
  return { id, status }
}

export function environmentsOf(body: unknown): EnvironmentsView | null {
  if (!isRecord(body)) return null
  if (body.feature_disabled === true) {
    return { disabled: true, environments: [] }
  }
  if (body.ok !== true || !Array.isArray(body.environments)) return null
  const environments: EnvironmentCard[] = []
  for (const item of body.environments) {
    const card = cardOf(item)
    if (card != null) environments.push(card)
  }
  return { disabled: false, environments }
}
