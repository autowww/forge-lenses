import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { PhaseId, PhaseSummary, RepoSummary, RequirementItem } from '../api/requirements'
import { FlowCell } from './FlowCell'
import { GROUPINGS, lanesFor, type Grouping } from './flowModel'
import { RequirementFlow } from './RequirementFlow'
import { Swimlane } from './Swimlane'
import { sampleList } from './testing/sampleList'

function renderInRouter(ui: ReactNode) {
  return render(<MemoryRouter>{ui}</MemoryRouter>)
}

function renderFlow(props: {
  phases: PhaseSummary[]
  items: RequirementItem[]
  grouping?: Grouping
  repos?: RepoSummary[]
  onInspect?: (key: string) => void
  onOpenPhase?: (phase: PhaseId) => void
}) {
  const onInspect = props.onInspect ?? vi.fn()
  const onOpenPhase = props.onOpenPhase ?? vi.fn()
  const view = render(
    <MemoryRouter>
      <RequirementFlow
        phases={props.phases}
        items={props.items}
        grouping={props.grouping}
        repos={props.repos}
        onInspect={onInspect}
        onOpenPhase={onOpenPhase}
      />
    </MemoryRouter>,
  )
  return { ...view, onInspect, onOpenPhase }
}

function flowElement(props: {
  phases: PhaseSummary[]
  items: RequirementItem[]
  grouping?: Grouping
  repos?: RepoSummary[]
  onInspect: (key: string) => void
  onOpenPhase: (phase: PhaseId) => void
}) {
  return (
    <MemoryRouter>
      <RequirementFlow
        phases={props.phases}
        items={props.items}
        grouping={props.grouping}
        repos={props.repos}
        onInspect={props.onInspect}
        onOpenPhase={props.onOpenPhase}
      />
    </MemoryRouter>
  )
}

function laneToggle(name: string): HTMLElement {
  return within(screen.getByRole('group', { name })).getByRole('button', { name: new RegExp(name) })
}

function visibleText(element: Element): string {
  const copy = element.cloneNode(true) as HTMLElement
  for (const hidden of copy.querySelectorAll('.lc-sr-only')) {
    hidden.remove()
  }
  return copy.textContent?.replace(/\s+/g, ' ').trim() ?? ''
}

describe('lanesFor', () => {
  it('none gives one lane holding every requirement in list order', () => {
    const list = sampleList()
    const lanes = lanesFor('none', list.repos, list.requirements)
    expect(lanes).toHaveLength(1)
    expect(lanes[0].id).toBe('all')
    expect(lanes[0].label).toBe('All requirements')
    expect(lanes[0].items).toEqual(list.requirements)

    expect(lanesFor('none', list.repos, [])).toEqual([
      { id: 'all', label: 'All requirements', items: [] },
    ])
  })

  it("repository gives one lane per repository in the server's repository order", () => {
    const list = sampleList()
    const lanes = lanesFor('repository', list.repos, list.requirements)
    expect(lanes.map((lane) => [lane.id, lane.label, lane.items.length])).toEqual([
      ['repo:alpha', 'alpha', 8],
      ['repo:beta', 'beta', 3],
    ])
    expect(lanes[0].items.map((item) => item.key)).toEqual(
      list.requirements.filter((item) => item.repo === 'alpha').map((item) => item.key),
    )
    expect(lanes[1].items.map((item) => item.key)).toEqual(
      list.requirements.filter((item) => item.repo === 'beta').map((item) => item.key),
    )

    const reversed = lanesFor('repository', [...list.repos].reverse(), list.requirements)
    expect(reversed.map((lane) => lane.id)).toEqual(['repo:beta', 'repo:alpha'])
    expect(reversed[1].items.map((item) => item.key)).toEqual(
      list.requirements.filter((item) => item.repo === 'alpha').map((item) => item.key),
    )
  })

  it('a repository with no requirements gets no lane', () => {
    const list = sampleList()
    const gamma: RepoSummary = {
      name: 'gamma',
      wbs_rel: 'gamma/docs/requirements/WBS.md',
      profile: 'epic',
      dirty: false,
    }
    const repos = [list.repos[0], gamma, list.repos[1]]
    const lanes = lanesFor('repository', repos, list.requirements)
    expect(lanes.map((lane) => lane.id)).toEqual(['repo:alpha', 'repo:beta'])
  })

  it('a requirement whose repository the list does not name still gets a lane, after the named ones', () => {
    const list = sampleList()
    const stray: RequirementItem = {
      ...list.requirements[0],
      key: 'gamma:M1E9',
      repo: 'gamma',
      epic_id: 'M1E9',
      title: 'A requirement from an unlisted repository',
    }
    const lanes = lanesFor('repository', list.repos, [stray, ...list.requirements])
    expect(lanes.map((lane) => lane.id)).toEqual(['repo:alpha', 'repo:beta', 'repo:gamma'])
    expect(lanes[2].label).toBe('gamma')
    expect(lanes[2].items.map((item) => item.key)).toEqual(['gamma:M1E9'])
  })

  it('agent gives one lane per agent in order of first appearance, with Unassigned last', () => {
    const list = sampleList()
    expect(list.requirements[0].agent).toBe('')
    const lanes = lanesFor('agent', list.repos, list.requirements)
    expect(lanes.map((lane) => [lane.id, lane.label, lane.items.length])).toEqual([
      ['agent:builder', 'builder', 7],
      ['agent:', 'Unassigned', 4],
    ])
    expect(lanes[1].items.map((item) => item.key)).toEqual([
      'alpha:M1E1',
      'alpha:M1E2',
      'alpha:M1E3',
      'alpha:M1E8',
    ])
  })

  it('agent gives no Unassigned lane when every requirement has an agent', () => {
    const list = sampleList()
    const items = list.requirements.map((item) =>
      item.agent === '' ? { ...item, agent: 'builder' } : item,
    )
    const lanes = lanesFor('agent', list.repos, items)
    expect(lanes.map((lane) => lane.id)).toEqual(['agent:builder'])
    expect(lanes[0].label).toBe('builder')
    expect(lanes[0].items).toHaveLength(items.length)
    expect(lanes.some((lane) => lane.label === 'Unassigned')).toBe(false)
  })

  it('no grouping drops or repeats a requirement', () => {
    const list = sampleList()
    expect(GROUPINGS).toEqual(['none', 'repository', 'agent'])
    const expected = list.requirements.map((item) => item.key).sort()
    for (const grouping of GROUPINGS) {
      const lanes = lanesFor(grouping, list.repos, list.requirements)
      const keys = lanes.flatMap((lane) => lane.items.map((item) => item.key))
      expect(keys).toHaveLength(expected.length)
      expect(new Set(keys).size).toBe(keys.length)
      expect([...keys].sort()).toEqual(expected)
    }
  })
})

describe('FlowCell', () => {
  it('folded, it shows the count and no cards', () => {
    const list = sampleList()
    const phase = list.phases.find((entry) => entry.id === 'build')
    if (!phase) throw new Error('missing build phase')
    renderInRouter(
      <FlowCell phase={phase} items={list.requirements.slice(0, 3)} folded onInspect={vi.fn()} />,
    )
    const cell = screen.getByRole('group', { name: 'Build' })
    expect(cell).toHaveClass('lc-flow-cell--folded')
    expect(cell.querySelector('article')).toBeNull()
    expect(screen.queryByRole('article')).toBeNull()
    const summary = cell.querySelector('.lc-lane-summary')
    if (!summary) throw new Error('missing lane summary')
    expect(visibleText(summary)).toBe('3')
    expect(summary.querySelector('.lc-sr-only')?.textContent).toBe('requirements')
    expect(summary.textContent?.replace(/\s+/g, ' ').trim()).toBe('3 requirements')
  })

  it('folded with one requirement it says requirement', () => {
    const list = sampleList()
    const phase = list.phases.find((entry) => entry.id === 'define')
    if (!phase) throw new Error('missing define phase')
    renderInRouter(
      <FlowCell phase={phase} items={[list.requirements[0]]} folded onInspect={vi.fn()} />,
    )
    const cell = screen.getByRole('group', { name: 'Define' })
    const summary = cell.querySelector('.lc-lane-summary')
    if (!summary) throw new Error('missing lane summary')
    expect(visibleText(summary)).toBe('1')
    expect(summary.querySelector('.lc-sr-only')?.textContent).toBe('requirement')
    expect(summary.textContent?.replace(/\s+/g, ' ').trim()).toBe('1 requirement')
    expect(cell.querySelector('article')).toBeNull()
  })

  it('folded and empty, it says there are none', () => {
    const list = sampleList()
    const phase = list.phases.find((entry) => entry.id === 'plan')
    if (!phase) throw new Error('missing plan phase')
    renderInRouter(<FlowCell phase={phase} items={[]} folded onInspect={vi.fn()} />)
    const cell = screen.getByRole('group', { name: 'Plan' })
    expect(cell).toHaveClass('lc-flow-cell--folded', 'lc-flow-cell--empty')
    expect(cell.textContent?.replace(/\s+/g, ' ').trim()).toBe('No requirements in Plan')
    expect(cell.querySelector('.lc-lane-summary')).toBeNull()
    expect(cell.querySelector('article')).toBeNull()
  })
})

describe('Swimlane', () => {
  it("is a group named after the lane, with an expanded toggle that carries the lane's count", () => {
    const list = sampleList()
    const lane = lanesFor('repository', list.repos, list.requirements).find((entry) => entry.id === 'repo:alpha')
    if (!lane) throw new Error('missing alpha lane')
    renderInRouter(
      <Swimlane
        lane={lane}
        phases={list.phases}
        folded={false}
        onToggle={vi.fn()}
        onInspect={vi.fn()}
      />,
    )
    const group = screen.getByRole('group', { name: 'alpha' })
    expect(group).toHaveAttribute('data-lane', 'repo:alpha')
    const toggle = within(group).getByRole('button', { name: /alpha/ })
    expect(toggle).toHaveAttribute('type', 'button')
    expect(toggle).toHaveClass('lc-lane-toggle')
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(toggle).toHaveAccessibleName(/alpha/)
    expect(toggle).toHaveAccessibleName(/8 requirements/)
  })

  it("shows the lane's cards in the cells of their phases", () => {
    const list = sampleList()
    const lane = lanesFor('repository', list.repos, list.requirements).find((entry) => entry.id === 'repo:beta')
    if (!lane) throw new Error('missing beta lane')
    renderInRouter(
      <Swimlane
        lane={lane}
        phases={list.phases}
        folded={false}
        onToggle={vi.fn()}
        onInspect={vi.fn()}
      />,
    )
    const build = screen.getByRole('group', { name: 'Build' })
    expect(
      [...build.querySelectorAll('[data-key]')].map((element) => element.getAttribute('data-key')),
    ).toEqual(['beta:M1E1', 'beta:M1E2'])
    const review = screen.getByRole('group', { name: 'Review' })
    expect(
      [...review.querySelectorAll('[data-key]')].map((element) => element.getAttribute('data-key')),
    ).toEqual(['beta:M1E3'])
    for (const label of ['Define', 'Plan', 'Release']) {
      const cell = screen.getByRole('group', { name: label })
      expect(cell).toHaveClass('lc-flow-cell--empty')
      expect(cell.querySelector('article')).toBeNull()
      expect(cell.textContent).toContain(`No requirements in ${label}`)
    }
  })

  it('folded, it shows a count per phase and no cards', () => {
    const list = sampleList()
    const lane = lanesFor('repository', list.repos, list.requirements).find((entry) => entry.id === 'repo:alpha')
    if (!lane) throw new Error('missing alpha lane')
    renderInRouter(
      <Swimlane lane={lane} phases={list.phases} folded onToggle={vi.fn()} onInspect={vi.fn()} />,
    )
    const group = screen.getByRole('group', { name: 'alpha' })
    expect(within(group).getByRole('button', { name: /alpha/ })).toHaveAttribute('aria-expanded', 'false')
    expect(group.querySelector('article')).toBeNull()
    expect(screen.queryByRole('article')).toBeNull()
    const cells = [...group.querySelectorAll('.lc-flow-cell')]
    expect(cells.map((cell) => cell.getAttribute('data-phase'))).toEqual([
      'define',
      'plan',
      'build',
      'review',
      'release',
    ])
    expect(
      cells.map((cell) => cell.querySelector('.lc-lane-summary')?.textContent?.replace(/\s+/g, ' ').trim()),
    ).toEqual(['1 requirement', '2 requirements', '3 requirements', '1 requirement', '1 requirement'])
  })

  it('the toggle calls onToggle with the lane id', () => {
    const list = sampleList()
    const lane = lanesFor('repository', list.repos, list.requirements).find((entry) => entry.id === 'repo:alpha')
    if (!lane) throw new Error('missing alpha lane')
    const onToggle = vi.fn()
    renderInRouter(
      <Swimlane
        lane={lane}
        phases={list.phases}
        folded={false}
        onToggle={onToggle}
        onInspect={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /alpha/ }))
    expect(onToggle).toHaveBeenCalledTimes(1)
    expect(onToggle).toHaveBeenCalledWith('repo:alpha')
  })
})

describe('RequirementFlow with swimlanes', () => {
  it('without a grouping it renders no lane, no corner and no toggle', () => {
    const list = sampleList()
    const onInspect = vi.fn()
    const onOpenPhase = vi.fn()
    const { rerender } = renderFlow({
      phases: list.phases,
      items: list.requirements,
      onInspect,
      onOpenPhase,
    })
    const region = screen.getByRole('region', { name: 'Requirements flow' })
    expect(region.querySelector('[data-lane]')).toBeNull()
    expect(region.querySelector('.lc-flow-corner')).toBeNull()
    expect(region.querySelector('.lc-lane-toggle')).toBeNull()
    expect(region.querySelector('.lc-flow-grid--lanes')).toBeNull()
    expect(region.querySelector('.lc-flow-row')).not.toBeNull()

    rerender(
      flowElement({
        phases: list.phases,
        items: list.requirements,
        grouping: 'none',
        repos: list.repos,
        onInspect,
        onOpenPhase,
      }),
    )
    const again = screen.getByRole('region', { name: 'Requirements flow' })
    expect(again.querySelector('[data-lane]')).toBeNull()
    expect(again.querySelector('.lc-flow-corner')).toBeNull()
    expect(again.querySelector('.lc-lane-toggle')).toBeNull()
    expect(again.querySelector('.lc-flow-row')).not.toBeNull()
  })

  it('grouped by repository it renders a corner and one lane per repository', () => {
    const list = sampleList()
    const onInspect = vi.fn()
    const onOpenPhase = vi.fn()
    const { rerender } = renderFlow({
      phases: list.phases,
      items: list.requirements,
      grouping: 'repository',
      repos: list.repos,
      onInspect,
      onOpenPhase,
    })
    const region = screen.getByRole('region', { name: 'Requirements flow' })
    const grid = region.querySelector('.lc-flow-grid')
    expect(grid).toHaveClass('lc-flow-grid--lanes')
    const head = grid?.querySelector('.lc-flow-head')
    expect(head?.firstElementChild).toHaveClass('lc-flow-corner')
    expect(head?.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    expect(
      [...region.querySelectorAll('[data-lane]')].map((lane) => lane.getAttribute('data-lane')),
    ).toEqual(['repo:alpha', 'repo:beta'])
    expect(region.querySelector('.lc-flow-row')).toBeNull()

    rerender(
      flowElement({
        phases: list.phases,
        items: list.requirements,
        grouping: 'repository',
        repos: [...list.repos].reverse(),
        onInspect,
        onOpenPhase,
      }),
    )
    expect(
      [...screen.getByRole('region', { name: 'Requirements flow' }).querySelectorAll('[data-lane]')].map(
        (lane) => lane.getAttribute('data-lane'),
      ),
    ).toEqual(['repo:beta', 'repo:alpha'])
  })

  it('grouped by agent it renders builder, then Unassigned', () => {
    const list = sampleList()
    renderFlow({
      phases: list.phases,
      items: list.requirements,
      grouping: 'agent',
      repos: list.repos,
    })
    const region = screen.getByRole('region', { name: 'Requirements flow' })
    const lanes = [...region.querySelectorAll('[data-lane]')]
    expect(lanes.map((lane) => lane.getAttribute('data-lane'))).toEqual(['agent:builder', 'agent:'])
    expect(lanes.map((lane) => lane.getAttribute('aria-label'))).toEqual(['builder', 'Unassigned'])
  })

  it('phase header counts cover all lanes', () => {
    const list = sampleList()
    renderFlow({
      phases: list.phases,
      items: list.requirements,
      grouping: 'repository',
      repos: list.repos,
    })
    const build = screen
      .getByRole('region', { name: 'Requirements flow' })
      .querySelector('button[data-phase="build"]')
    expect(build).toHaveAccessibleName(/5 requirements/)
  })

  it('every requirement appears once across the lanes', () => {
    const list = sampleList()
    const onInspect = vi.fn()
    const onOpenPhase = vi.fn()
    const { rerender } = renderFlow({
      phases: list.phases,
      items: list.requirements,
      grouping: 'repository',
      repos: list.repos,
      onInspect,
      onOpenPhase,
    })
    for (const grouping of ['repository', 'agent'] as const) {
      rerender(
        flowElement({
          phases: list.phases,
          items: list.requirements,
          grouping,
          repos: list.repos,
          onInspect,
          onOpenPhase,
        }),
      )
      const articles = screen.getAllByRole('article')
      expect(articles).toHaveLength(11)
      const keys = articles.map((article) => article.getAttribute('data-key'))
      expect(new Set(keys).size).toBe(11)
      expect([...keys].sort()).toEqual(list.requirements.map((item) => item.key).sort())
    }
  })

  it('folding a lane hides its cards and leaves the other lane alone', () => {
    const list = sampleList()
    renderFlow({
      phases: list.phases,
      items: list.requirements,
      grouping: 'repository',
      repos: list.repos,
    })
    fireEvent.click(laneToggle('alpha'))
    const remaining = screen.getAllByRole('article')
    expect(remaining).toHaveLength(3)
    const beta = screen.getByRole('group', { name: 'beta' })
    for (const article of remaining) {
      expect(beta.contains(article)).toBe(true)
    }
    expect(laneToggle('alpha')).toHaveAttribute('aria-expanded', 'false')
    expect(within(screen.getByRole('group', { name: 'alpha' })).queryByRole('article')).toBeNull()
    fireEvent.click(laneToggle('alpha'))
    expect(screen.getAllByRole('article')).toHaveLength(11)
  })

  it('changing the grouping expands every lane again', () => {
    const list = sampleList()
    const onInspect = vi.fn()
    const onOpenPhase = vi.fn()
    const { rerender } = renderFlow({
      phases: list.phases,
      items: list.requirements,
      grouping: 'repository',
      repos: list.repos,
      onInspect,
      onOpenPhase,
    })
    fireEvent.click(laneToggle('alpha'))
    expect(laneToggle('alpha')).toHaveAttribute('aria-expanded', 'false')

    rerender(
      flowElement({
        phases: list.phases,
        items: list.requirements,
        grouping: 'agent',
        repos: list.repos,
        onInspect,
        onOpenPhase,
      }),
    )
    const toggles = screen.getAllByRole('button').filter((button) => button.classList.contains('lc-lane-toggle'))
    expect(toggles.length).toBeGreaterThan(0)
    for (const toggle of toggles) {
      expect(toggle).toHaveAttribute('aria-expanded', 'true')
    }

    rerender(
      flowElement({
        phases: list.phases,
        items: list.requirements,
        grouping: 'repository',
        repos: list.repos,
        onInspect,
        onOpenPhase,
      }),
    )
    expect(laneToggle('alpha')).toHaveAttribute('aria-expanded', 'true')
    expect(within(screen.getByRole('group', { name: 'alpha' })).getAllByRole('article').length).toBeGreaterThan(0)
  })

  it('requirements it cannot place are in no lane and are still named', () => {
    const list = sampleList()
    const phases = list.phases.filter((phase) => phase.id !== 'release')
    renderFlow({
      phases,
      items: list.requirements,
      grouping: 'repository',
      repos: list.repos,
    })
    expect(screen.getByRole('status')).toHaveClass('lc-flow-notice')
    expect(screen.getByRole('status').textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '1 requirement is in a phase this version of Studio does not show: Retire the old importer.',
    )
    expect(screen.queryByRole('article', { name: 'Retire the old importer' })).toBeNull()
    const region = screen.getByRole('region', { name: 'Requirements flow' })
    expect(region.querySelector('[data-key="alpha:M1E8"]')).toBeNull()
    for (const lane of region.querySelectorAll('[data-lane]')) {
      expect(lane.querySelector('[data-key="alpha:M1E8"]')).toBeNull()
    }
  })
})
