import { requirementPath } from '../api/requirements'

export type SearchHit =
  | { kind: 'requirement'; label: string; href: string; key: string }
  | { kind: 'repository'; label: string; href: string }
  | { kind: 'page'; label: string; href: string }

const MAX_HITS = 8

const PAGES: readonly { label: string; href: string }[] = [
  { label: 'Requirements', href: '/requirements' },
  { label: 'Agents', href: '/agents' },
  { label: 'Repos', href: '/repos' },
  { label: 'Ship', href: '/ship/environments' },
  { label: 'Settings', href: '/settings/models' },
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function occurs(value: unknown, query: string): boolean {
  return typeof value === 'string' && value.toLowerCase().includes(query.toLowerCase())
}

function byText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0
}

export function searchHits(query: string, list: unknown): SearchHit[] {
  if (query.trim() === '') return []

  const requirements = isRecord(list) && Array.isArray(list.requirements) ? list.requirements : []
  const requirementHits: SearchHit[] = []
  for (const item of requirements) {
    if (!isRecord(item) || typeof item.key !== 'string' || item.key === '') continue
    const key = item.key
    if (!occurs(item.title, query) && !occurs(key, query) && !occurs(item.epic_id, query)) continue
    const label = typeof item.title === 'string' && item.title !== '' ? item.title : key
    requirementHits.push({
      kind: 'requirement',
      label,
      href: requirementPath(key),
      key,
    })
  }
  requirementHits.sort((left, right) => byText(left.kind === 'requirement' ? left.key : '', right.kind === 'requirement' ? right.key : ''))

  const repos = isRecord(list) && Array.isArray(list.repos) ? list.repos : []
  const repositoryHits: SearchHit[] = []
  for (const item of repos) {
    if (!isRecord(item) || typeof item.name !== 'string' || item.name === '') continue
    if (!occurs(item.name, query)) continue
    const name = item.name
    repositoryHits.push({
      kind: 'repository',
      label: name,
      href: '/repos/' + encodeURIComponent(name),
    })
  }
  repositoryHits.sort((left, right) => byText(left.label, right.label))

  const pageHits: SearchHit[] = []
  for (const page of PAGES) {
    if (!occurs(page.label, query)) continue
    pageHits.push({ kind: 'page', label: page.label, href: page.href })
  }

  return [...requirementHits, ...repositoryHits, ...pageHits].slice(0, MAX_HITS)
}
