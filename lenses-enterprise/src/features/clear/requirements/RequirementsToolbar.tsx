import type { RepoSummary } from '../api/requirements'
import { FILTER_IDS, FILTER_LABELS, type FilterId } from './filters'
import type { ViewState } from './viewState'
import '../styles/clear-requirements.css'

type RequirementsToolbarProps = {
  state: ViewState
  counts: Record<FilterId, number>
  repos: RepoSummary[]
  onChange: (next: ViewState) => void
}

function selectedLanes(value: string): ViewState['lanes'] {
  if (value === 'none' || value === 'repository' || value === 'agent') return value
  return 'none'
}

export function RequirementsToolbar({ state, counts, repos, onChange }: RequirementsToolbarProps) {
  return (
    <div className="lc-req-toolbar">
      <div className="lc-filter-tabs" role="group" aria-label="Filter requirements">
        {FILTER_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className="lc-filter-tab"
            data-filter={id}
            aria-pressed={state.filter === id}
            onClick={() => onChange({ ...state, filter: id })}
          >
            {FILTER_LABELS[id]}{' '}
            <span className="lc-filter-tab__count">{counts[id]}</span>
          </button>
        ))}
      </div>
      <div className="lc-req-toolbar__options">
        <div className="lc-view-switch" role="group" aria-label="View">
          <button
            type="button"
            data-view="flow"
            aria-pressed={state.view === 'flow'}
            onClick={() => onChange({ ...state, view: 'flow' })}
          >
            Flow
          </button>
          <button
            type="button"
            data-view="list"
            aria-pressed={state.view === 'list'}
            onClick={() => onChange({ ...state, view: 'list' })}
          >
            List
          </button>
        </div>
        {repos.length > 1 ? (
          <label className="lc-field">
            <span className="lc-field__label">Repository</span>
            <select
              className="lc-select"
              value={state.repo}
              onChange={(event) => onChange({ ...state, repo: event.target.value })}
            >
              <option value="">All repositories</option>
              {repos.map((repo) => (
                <option key={repo.name} value={repo.name}>
                  {repo.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {state.view === 'flow' ? (
          <label className="lc-field">
            <span className="lc-field__label">Swimlanes</span>
            <select
              className="lc-select"
              value={state.lanes}
              onChange={(event) => onChange({ ...state, lanes: selectedLanes(event.target.value) })}
            >
              <option value="none">None</option>
              <option value="repository">Repository</option>
              <option value="agent">Agent</option>
            </select>
          </label>
        ) : null}
      </div>
      {state.view === 'flow' ? (
        <ul className="lc-legend" aria-label="Legend">
          <li className="lc-legend__item lc-legend__item--waiting">Needs you</li>
          <li className="lc-legend__item lc-legend__item--running">Running</li>
          <li className="lc-legend__item lc-legend__item--blocked">Blocked</li>
          <li className="lc-legend__item lc-legend__item--done">Done</li>
        </ul>
      ) : null}
    </div>
  )
}
