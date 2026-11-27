export type RepoRow = {
  name: string
  dirty: boolean
  open: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isOpen(state: unknown): boolean {
  return state !== 'shipped' && state !== 'closed'
}

export function rowsOf(list: unknown): RepoRow[] {
  if (!isRecord(list)) return []

  const repos = Array.isArray(list.repos) ? list.repos : []
  const requirements = Array.isArray(list.requirements) ? list.requirements : []
  const rows: RepoRow[] = []

  for (const repo of repos) {
    if (!isRecord(repo) || typeof repo.name !== 'string' || repo.name === '') continue
    const name = repo.name
    let open = 0
    for (const requirement of requirements) {
      if (!isRecord(requirement) || requirement.repo !== name) continue
      if (!isOpen(requirement.state)) continue
      open += 1
    }
    rows.push({
      name,
      dirty: repo.dirty === true,
      open,
    })
  }

  rows.sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0))
  return rows
}
