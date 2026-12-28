import { FILTER_IDS, type FilterId } from './filters'
import { GROUPINGS, type Grouping } from './flowModel'

export const VIEW_IDS = ['flow', 'list'] as const

export type ViewId = (typeof VIEW_IDS)[number]

export type ViewState = {
  view: ViewId
  filter: FilterId
  repo: string
  lanes: Grouping
}

export const DEFAULT_VIEW_STATE: ViewState = {
  view: 'flow',
  filter: 'all',
  repo: '',
  lanes: 'none',
}

const OWN_KEYS = ['view', 'filter', 'repo', 'lanes'] as const

function known<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  if (value === null) return fallback
  for (const candidate of allowed) {
    if (candidate === value) return candidate
  }
  return fallback
}

function knownRepo(value: string | null, repoNames: readonly string[]): string {
  if (value === null || value === '') return ''
  for (const name of repoNames) {
    if (name === value) return name
  }
  return ''
}

export function parseViewState(search: string, repoNames: string[]): ViewState {
  const params = new URLSearchParams(search)
  return {
    view: known(params.get('view'), VIEW_IDS, DEFAULT_VIEW_STATE.view),
    filter: known(params.get('filter'), FILTER_IDS, DEFAULT_VIEW_STATE.filter),
    repo: knownRepo(params.get('repo'), repoNames),
    lanes: known(params.get('lanes'), GROUPINGS, DEFAULT_VIEW_STATE.lanes),
  }
}

export function viewStateSearch(state: ViewState, currentSearch = ''): string {
  const params = new URLSearchParams(currentSearch)
  for (const key of OWN_KEYS) {
    params.delete(key)
  }
  if (state.view !== DEFAULT_VIEW_STATE.view) {
    params.append('view', state.view)
  }
  if (state.filter !== DEFAULT_VIEW_STATE.filter) {
    params.append('filter', state.filter)
  }
  if (state.repo !== DEFAULT_VIEW_STATE.repo) {
    params.append('repo', state.repo)
  }
  if (state.lanes !== DEFAULT_VIEW_STATE.lanes) {
    params.append('lanes', state.lanes)
  }
  const encoded = params.toString()
  if (encoded === '') return ''
  return `?${encoded}`
}
