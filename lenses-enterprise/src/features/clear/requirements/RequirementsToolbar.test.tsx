import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { RepoSummary } from '../api/requirements'
import type { FilterId } from './filters'
import { RequirementsToolbar } from './RequirementsToolbar'
import { sampleList } from './testing/sampleList'
import { DEFAULT_VIEW_STATE, type ViewState } from './viewState'

const COUNTS: Record<FilterId, number> = {
  all: 11,
  needs_you: 6,
  in_progress: 4,
  shipped: 1,
}

function renderToolbar(
  patch: Partial<ViewState> = {},
  onChange: (next: ViewState) => void = vi.fn(),
  repos: RepoSummary[] = sampleList().repos,
) {
  const state: ViewState = { ...DEFAULT_VIEW_STATE, ...patch }
  return {
    ...render(
      <RequirementsToolbar state={state} counts={COUNTS} repos={repos} onChange={onChange} />,
    ),
    onChange,
    state,
  }
}

function optionTexts(select: HTMLElement): string[] {
  if (!(select instanceof HTMLSelectElement)) throw new Error('expected a select')
  return [...select.options].map((option) => option.text)
}

function optionValues(select: HTMLElement): string[] {
  if (!(select instanceof HTMLSelectElement)) throw new Error('expected a select')
  return [...select.options].map((option) => option.value)
}

function mediaBlocks(css: string, width: number): string[] {
  const pattern = new RegExp(`@media\\s*\\(\\s*max-width\\s*:\\s*${width}px\\s*\\)\\s*\\{`, 'g')
  const blocks: string[] = []
  for (const match of css.matchAll(pattern)) {
    const open = match.index + match[0].length
    let depth = 1
    let index = open
    while (index < css.length && depth > 0) {
      const char = css.charAt(index)
      if (char === '{') depth += 1
      else if (char === '}') depth -= 1
      index += 1
    }
    blocks.push(css.slice(open, index - 1))
  }
  return blocks
}

function ruleBodies(css: string, selector: string): string[] {
  const bodies: string[] = []
  let index = 0
  while (index < css.length) {
    const open = css.indexOf('{', index)
    if (open === -1) break
    const prelude = css.slice(index, open)
    let depth = 1
    let cursor = open + 1
    while (cursor < css.length && depth > 0) {
      const char = css.charAt(cursor)
      if (char === '{') depth += 1
      else if (char === '}') depth -= 1
      cursor += 1
    }
    const selectors = prelude.split(',').map((part) => part.trim())
    if (selectors.includes(selector)) bodies.push(css.slice(open + 1, cursor - 1))
    index = cursor
  }
  return bodies
}

describe('RequirementsToolbar', () => {
  it('offers the four filters with their counts and marks the current one', () => {
    renderToolbar({ filter: 'in_progress' })
    const group = screen.getByRole('group', { name: 'Filter requirements' })
    expect(group).toHaveClass('lc-filter-tabs')
    const buttons = within(group).getAllByRole('button')
    expect(buttons).toHaveLength(4)
    expect(buttons.map((button) => button.getAttribute('data-filter'))).toEqual([
      'all',
      'needs_you',
      'in_progress',
      'shipped',
    ])
    expect(buttons.map((button) => button.textContent)).toEqual([
      'All 11',
      'Needs you 6',
      'In progress 4',
      'Shipped 1',
    ])
    expect(buttons.map((button) => button.querySelector('.lc-filter-tab__count')?.textContent)).toEqual([
      '11',
      '6',
      '4',
      '1',
    ])
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'true',
      'false',
    ])
    for (const button of buttons) {
      expect(button).toHaveAttribute('type', 'button')
      expect(button).toHaveClass('lc-filter-tab')
    }
  })

  it('choosing a filter reports the new state and changes nothing else', () => {
    const onChange = vi.fn()
    const state: ViewState = { view: 'list', filter: 'all', repo: 'beta', lanes: 'agent' }
    renderToolbar(state, onChange)
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Filter requirements' })).getByRole('button', {
        name: /Needs you/,
      }),
    )
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith({
      view: 'list',
      filter: 'needs_you',
      repo: 'beta',
      lanes: 'agent',
    })
  })

  it('offers Flow and List and marks the current view', () => {
    renderToolbar({ view: 'list' })
    const group = screen.getByRole('group', { name: 'View' })
    expect(group).toHaveClass('lc-view-switch')
    const buttons = within(group).getAllByRole('button')
    expect(buttons.map((button) => button.textContent)).toEqual(['Flow', 'List'])
    expect(buttons.map((button) => button.getAttribute('data-view'))).toEqual(['flow', 'list'])
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
    for (const button of buttons) {
      expect(button).toHaveAttribute('type', 'button')
    }
  })

  it('choosing List reports the new state', () => {
    const onChange = vi.fn()
    renderToolbar({ view: 'flow', filter: 'needs_you', repo: 'alpha', lanes: 'repository' }, onChange)
    fireEvent.click(within(screen.getByRole('group', { name: 'View' })).getByRole('button', { name: 'List' }))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith({
      view: 'list',
      filter: 'needs_you',
      repo: 'alpha',
      lanes: 'repository',
    })
  })

  it('offers the repositories when there is more than one', () => {
    const onChange = vi.fn()
    const repos = sampleList().repos
    const { rerender } = renderToolbar({ repo: 'beta' }, onChange, repos)
    const select = screen.getByRole('combobox', { name: 'Repository' })
    expect(select).toHaveClass('lc-select')
    expect(optionTexts(select)).toEqual(['All repositories', 'alpha', 'beta'])
    expect(optionValues(select)).toEqual(['', 'alpha', 'beta'])
    expect(select).toHaveValue('beta')

    rerender(
      <RequirementsToolbar
        state={{ ...DEFAULT_VIEW_STATE, repo: 'alpha' }}
        counts={COUNTS}
        repos={repos}
        onChange={onChange}
      />,
    )
    expect(screen.getByRole('combobox', { name: 'Repository' })).toHaveValue('alpha')

    rerender(
      <RequirementsToolbar
        state={{ ...DEFAULT_VIEW_STATE, repo: '' }}
        counts={COUNTS}
        repos={repos}
        onChange={onChange}
      />,
    )
    expect(screen.getByRole('combobox', { name: 'Repository' })).toHaveValue('')
  })

  it('choosing a repository reports the new state', () => {
    const onChange = vi.fn()
    renderToolbar({ view: 'list', filter: 'shipped', repo: 'beta', lanes: 'agent' }, onChange)
    const select = screen.getByRole('combobox', { name: 'Repository' })
    fireEvent.change(select, { target: { value: 'alpha' } })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith({
      view: 'list',
      filter: 'shipped',
      repo: 'alpha',
      lanes: 'agent',
    })
    fireEvent.change(select, { target: { value: '' } })
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onChange).toHaveBeenLastCalledWith({
      view: 'list',
      filter: 'shipped',
      repo: '',
      lanes: 'agent',
    })
  })

  it('offers no repository choice for a single repository', () => {
    renderToolbar({}, vi.fn(), [sampleList().repos[0]])
    expect(screen.getByRole('group', { name: 'Filter requirements' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'View' })).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Repository' })).toBeNull()
  })

  it('offers swimlanes None, Repository and Agent in the flow view', () => {
    const onChange = vi.fn()
    const repos = sampleList().repos
    const { rerender } = renderToolbar({ view: 'flow', lanes: 'agent' }, onChange, repos)
    const select = screen.getByRole('combobox', { name: 'Swimlanes' })
    expect(select).toHaveClass('lc-select')
    expect(optionTexts(select)).toEqual(['None', 'Repository', 'Agent'])
    expect(optionValues(select)).toEqual(['none', 'repository', 'agent'])
    expect(select).toHaveValue('agent')

    rerender(
      <RequirementsToolbar
        state={{ ...DEFAULT_VIEW_STATE, lanes: 'repository' }}
        counts={COUNTS}
        repos={repos}
        onChange={onChange}
      />,
    )
    expect(screen.getByRole('combobox', { name: 'Swimlanes' })).toHaveValue('repository')
  })

  it('choosing a swimlane grouping reports the new state', () => {
    const onChange = vi.fn()
    renderToolbar({ view: 'flow', filter: 'in_progress', repo: 'alpha', lanes: 'none' }, onChange)
    const select = screen.getByRole('combobox', { name: 'Swimlanes' })
    fireEvent.change(select, { target: { value: 'repository' } })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith({
      view: 'flow',
      filter: 'in_progress',
      repo: 'alpha',
      lanes: 'repository',
    })
    fireEvent.change(select, { target: { value: 'agent' } })
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onChange).toHaveBeenLastCalledWith({
      view: 'flow',
      filter: 'in_progress',
      repo: 'alpha',
      lanes: 'agent',
    })
  })

  it('offers no swimlanes and no legend in the list view', () => {
    renderToolbar({ view: 'list', lanes: 'agent' })
    expect(screen.getByRole('group', { name: 'Filter requirements' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'View' })).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Swimlanes' })).toBeNull()
    expect(screen.queryByRole('list', { name: 'Legend' })).toBeNull()
  })

  it('shows a legend of the card colours in the flow view', () => {
    renderToolbar({ view: 'flow' })
    const list = screen.getByRole('list', { name: 'Legend' })
    expect(list).toHaveClass('lc-legend')
    const items = within(list).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['Needs you', 'Running', 'Blocked', 'Done'])
    expect(items.map((item) => item.className)).toEqual([
      'lc-legend__item lc-legend__item--waiting',
      'lc-legend__item lc-legend__item--running',
      'lc-legend__item lc-legend__item--blocked',
      'lc-legend__item lc-legend__item--done',
    ])
  })

  it('every control is a native button or select', () => {
    const { container } = renderToolbar({ view: 'flow', repo: 'beta' })
    const toolbar = container.querySelector('.lc-req-toolbar')
    if (!(toolbar instanceof HTMLElement)) throw new Error('missing toolbar')
    expect(
      toolbar.querySelector(
        '[role="tab"], [role="tablist"], [role="listbox"], [role="button"], [contenteditable]',
      ),
    ).toBeNull()
    const buttons = within(toolbar).getAllByRole('button')
    const combos = within(toolbar).getAllByRole('combobox')
    expect(buttons.length).toBeGreaterThan(0)
    expect(combos.length).toBeGreaterThan(0)
    for (const element of buttons) {
      expect(element.tagName).toBe('BUTTON')
    }
    for (const element of combos) {
      expect(element.tagName).toBe('SELECT')
    }
  })

  it('test_filter_labels_stay_on_one_line', () => {
    const cssPath = join(dirname(fileURLToPath(import.meta.url)), '../styles/clear-requirements.css')
    const css = readFileSync(cssPath, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const bodies = mediaBlocks(css, 700).flatMap((block) => ruleBodies(block, '.lc-filter-tabs button'))
    expect(bodies.length).toBeGreaterThan(0)
    const body = bodies.join('\n')
    expect(body).toMatch(/white-space:\s*nowrap\b/)
    expect(body).toMatch(/flex:\s*0\s+0\s+auto\b/)
  })
})
