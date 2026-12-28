export type PipelineRow = {
  key: string
  title: string
  repo: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function textOf(record: Record<string, unknown>, name: string): string {
  const value = record[name]
  return typeof value === 'string' ? value : ''
}

export function pipelineRows(list: unknown): PipelineRow[] {
  if (!isRecord(list)) return []

  const requirements = Array.isArray(list.requirements) ? list.requirements : []
  const rows: PipelineRow[] = []

  for (const requirement of requirements) {
    if (!isRecord(requirement)) continue
    if (requirement.phase !== 'release') continue
    if (typeof requirement.key !== 'string' || requirement.key === '') continue
    rows.push({
      key: requirement.key,
      title: textOf(requirement, 'title'),
      repo: textOf(requirement, 'repo'),
    })
  }

  rows.sort((left, right) => (left.key < right.key ? -1 : left.key > right.key ? 1 : 0))
  return rows
}
