import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { PhaseId, PhaseSummary, RequirementItem } from '../api/requirements'
import { cardTone, columnsFor, PHASE_CAPTIONS } from './flowModel'
import { RequirementAction } from './RequirementAction'
import { RequirementCard } from './RequirementCard'
import { RequirementFlow } from './RequirementFlow'
import { sampleList } from './testing/sampleList'

function itemByKey(key: string): RequirementItem {
  const found = sampleList().requirements.find((item) => item.key === key)
  if (!found) throw new Error(`missing sample requirement ${key}`)
  return found
}

function renderInRouter(ui: ReactNode) {
  return render(<MemoryRouter>{ui}</MemoryRouter>)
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

function withoutMedia(css: string): string {
  let result = ''
  let index = 0
  while (index < css.length) {
    const at = css.slice(index).search(/@media\b/)
    if (at === -1) {
      result += css.slice(index)
      break
    }
    const start = index + at
    result += css.slice(index, start)
    const open = css.indexOf('{', start)
    let depth = 1
    let cursor = open + 1
    while (cursor < css.length && depth > 0) {
      const char = css.charAt(cursor)
      if (char === '{') depth += 1
      else if (char === '}') depth -= 1
      cursor += 1
    }
    index = cursor
  }
  return result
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

function renderFlow(props: {
  phases: PhaseSummary[]
  items: RequirementItem[]
  showRepo?: boolean
  blockedBy?: string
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
        showRepo={props.showRepo}
        blockedBy={props.blockedBy}
        onInspect={onInspect}
        onOpenPhase={onOpenPhase}
      />
    </MemoryRouter>,
  )
  return { ...view, onInspect, onOpenPhase }
}

describe('flowModel', () => {
  it('cardTone follows the server state: blocked, done, running, waiting, idle', () => {
    expect(cardTone(itemByKey('alpha:M1E6'))).toBe('blocked')
    expect(cardTone(itemByKey('alpha:M1E8'))).toBe('done')
    expect(cardTone(itemByKey('alpha:M1E5'))).toBe('running')
    expect(cardTone(itemByKey('alpha:M1E2'))).toBe('running')
    expect(cardTone(itemByKey('alpha:M1E3'))).toBe('waiting')
    expect(cardTone(itemByKey('beta:M1E1'))).toBe('idle')
    const shipped = { ...itemByKey('alpha:M1E3'), state: 'shipped' }
    expect(cardTone(shipped)).toBe('done')
  })

  it("columnsFor keeps the server's phase order and the list order inside a phase", () => {
    const list = sampleList()
    const { columns, unplaced } = columnsFor(list.phases, list.requirements)
    expect(unplaced).toEqual([])
    expect(columns.map((column) => column.phase.id)).toEqual([
      'define',
      'plan',
      'build',
      'review',
      'release',
    ])
    expect(columns.map((column) => column.items.length)).toEqual([1, 2, 5, 2, 1])
    expect(columns.find((column) => column.phase.id === 'build')?.items.map((item) => item.key)).toEqual([
      'alpha:M1E4',
      'alpha:M1E5',
      'alpha:M1E6',
      'beta:M1E1',
      'beta:M1E2',
    ])
    for (const column of columns) {
      const expected = list.requirements
        .filter((item) => item.phase === column.phase.id)
        .map((item) => item.key)
      expect(column.items.map((item) => item.key)).toEqual(expected)
    }

    const reversed = columnsFor([...list.phases].reverse(), list.requirements)
    expect(reversed.columns.map((column) => column.phase.id)).toEqual([
      'release',
      'review',
      'build',
      'plan',
      'define',
    ])
    expect(reversed.columns.find((column) => column.phase.id === 'build')?.items.map((item) => item.key)).toEqual([
      'alpha:M1E4',
      'alpha:M1E5',
      'alpha:M1E6',
      'beta:M1E1',
      'beta:M1E2',
    ])
  })

  it('columnsFor reports a requirement whose phase the list does not carry as unplaced', () => {
    const list = sampleList()
    const phases = list.phases.filter((phase) => phase.id !== 'release')
    const { columns, unplaced } = columnsFor(phases, list.requirements)
    expect(unplaced.map((item) => item.key)).toEqual(['alpha:M1E8'])
    for (const column of columns) {
      expect(column.items.map((item) => item.key)).not.toContain('alpha:M1E8')
    }
    const placed = columns.flatMap((column) => column.items)
    expect(placed).toHaveLength(10)
    expect(new Set(placed.map((item) => item.key)).size).toBe(10)
    expect(placed.map((item) => item.key).sort()).toEqual(
      list.requirements
        .map((item) => item.key)
        .filter((key) => key !== 'alpha:M1E8')
        .sort(),
    )
  })

  it('every phase has a caption', () => {
    expect(PHASE_CAPTIONS).toEqual({
      define: 'Describe the outcome',
      plan: 'Break down and approve',
      build: 'Assign and implement',
      review: 'Check the evidence',
      release: 'Approve and deliver',
    })
  })
})

describe('RequirementAction', () => {
  it("an enabled action is a link to the requirement's section", () => {
    renderInRouter(<RequirementAction item={itemByKey('alpha:M1E3')} />)
    const link = screen.getByRole('link', { name: 'Approve plan' })
    expect(link).toHaveAttribute('href', '/requirements/alpha%3AM1E3/plan')
    expect(link).toHaveAttribute('data-enabled', 'true')
    expect(link).toHaveAttribute('data-action', 'plan.approve')
  })

  it('the action of a requirement that needs the person is the primary one', () => {
    renderInRouter(
      <>
        <RequirementAction item={itemByKey('alpha:M1E3')} />
        <RequirementAction item={itemByKey('alpha:M1E5')} />
      </>,
    )
    expect(screen.getByRole('link', { name: 'Approve plan' })).toHaveClass('lc-button--primary')
    expect(screen.getByRole('link', { name: 'Follow the run' })).not.toHaveClass('lc-button--primary')
  })

  it("an action that is not enabled is still a link, marked quiet, with the server's reason as its description", () => {
    const { container } = renderInRouter(<RequirementAction item={itemByKey('beta:M1E1')} />)
    const link = screen.getByRole('link', { name: 'Assign agent' })
    expect(link).toHaveAttribute('href', '/requirements/beta%3AM1E1/agent')
    expect(link).toHaveAttribute('data-enabled', 'false')
    expect(link).toHaveAttribute('data-action', 'assign')
    expect(link).toHaveClass('lc-button--quiet')
    const reason = container.querySelector('.lc-card-reason')
    expect(reason?.tagName).toBe('P')
    expect(link.nextElementSibling).toBe(reason)
    expect(link).toHaveAccessibleDescription('The repository has uncommitted changes.')
  })

  it('an action that is not enabled and has no reason has no description', () => {
    const { container } = renderInRouter(<RequirementAction item={itemByKey('alpha:M1E5')} />)
    const link = screen.getByRole('link', { name: 'Follow the run' })
    expect(link).not.toHaveAttribute('aria-describedby')
    expect(container.querySelector('.lc-card-reason')).toBeNull()
  })

  it('the none action renders nothing', () => {
    renderInRouter(
      <div data-testid="action-host">
        <RequirementAction item={itemByKey('alpha:M1E8')} />
      </div>,
    )
    expect(screen.getByTestId('action-host')).toBeEmptyDOMElement()
  })

  it('blockedBy turns the action into a disabled button described by that element', () => {
    renderInRouter(<RequirementAction item={itemByKey('alpha:M1E3')} blockedBy="stale-note" />)
    const button = screen.getByRole('button', { name: 'Approve plan' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveAttribute('aria-describedby', 'stale-note')
    expect(button).toHaveAttribute('data-action', 'plan.approve')
    expect(button).toHaveClass('lc-button', 'lc-button--compact', 'lc-card-action')
    expect(screen.queryByRole('link')).toBeNull()
  })
})

describe('RequirementCard', () => {
  it('shows the Epic id, title, state label and agent the server reported', () => {
    const onInspect = vi.fn()
    renderInRouter(<RequirementCard item={itemByKey('alpha:M1E7')} onInspect={onInspect} />)
    const article = screen.getByRole('article', { name: 'Audit trail for approvals' })
    expect(within(article).getByText('M1E7')).toBeInTheDocument()
    expect(within(article).getByRole('heading', { name: 'Audit trail for approvals' })).toBeInTheDocument()
    expect(within(article).getByText('In review')).toBeInTheDocument()
    expect(within(article).getByText('builder')).toHaveClass('lc-flow-card__agent')
  })

  it('shows no agent when the server reports none', () => {
    const { container } = renderInRouter(
      <RequirementCard item={itemByKey('alpha:M1E3')} onInspect={vi.fn()} />,
    )
    expect(container.querySelector('.lc-flow-card__agent')).toBeNull()
  })

  it('shows the repository only when asked', () => {
    const item = itemByKey('beta:M1E1')
    const onInspect = vi.fn()
    const { rerender } = renderInRouter(<RequirementCard item={item} onInspect={onInspect} />)
    const article = screen.getByRole('article')
    expect(article.querySelector('.lc-flow-card__repo')).toBeNull()
    expect(article.textContent).not.toContain('beta')
    rerender(
      <MemoryRouter>
        <RequirementCard item={item} onInspect={onInspect} showRepo />
      </MemoryRouter>,
    )
    expect(screen.getByRole('article').querySelector('.lc-flow-card__repo')).toHaveTextContent('beta')
  })

  it('the title button calls onInspect with the key', () => {
    const item = itemByKey('alpha:M1E7')
    const onInspect = vi.fn()
    renderInRouter(<RequirementCard item={item} onInspect={onInspect} />)
    const button = screen.getByRole('button', { name: item.title })
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveAttribute('aria-haspopup', 'dialog')
    fireEvent.click(button)
    expect(onInspect).toHaveBeenCalledTimes(1)
    expect(onInspect).toHaveBeenCalledWith('alpha:M1E7')
  })

  it('carries the key, the state and the tone', () => {
    renderInRouter(<RequirementCard item={itemByKey('alpha:M1E6')} onInspect={vi.fn()} />)
    const article = screen.getByRole('article')
    expect(article).toHaveAttribute('data-key', 'alpha:M1E6')
    expect(article).toHaveAttribute('data-state', 'blocked')
    expect(article).toHaveClass('lc-flow-card', 'lc-flow-card--blocked')
  })

  it('nothing on the card is draggable', () => {
    renderInRouter(<RequirementCard item={itemByKey('alpha:M1E6')} onInspect={vi.fn()} />)
    const article = screen.getByRole('article')
    expect(article.matches('[draggable]')).toBe(false)
    expect(article.querySelector('[draggable]')).toBeNull()
  })
})

describe('RequirementFlow', () => {
  it('is a labelled, focusable region', () => {
    const list = sampleList()
    renderFlow({ phases: list.phases, items: list.requirements })
    const region = screen.getByRole('region', { name: 'Requirements flow' })
    expect(region).toHaveAttribute('tabindex', '0')
    expect(region).toHaveClass('lc-flow-scroll')
    const grid = region.querySelector('.lc-flow-grid')
    expect(grid?.querySelector('.lc-flow-head')).not.toBeNull()
    expect(grid?.querySelector('.lc-flow-row')).not.toBeNull()
  })

  it('has one phase header per server phase, in order, with its count and caption', () => {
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
    const headers = [...region.querySelectorAll('button[data-phase]')]
    expect(headers).toHaveLength(5)
    expect(headers.map((header) => header.getAttribute('data-phase'))).toEqual([
      'define',
      'plan',
      'build',
      'review',
      'release',
    ])
    const build = headers[2]
    expect(build).toHaveClass('lc-phase-head')
    expect(build).toHaveAccessibleName(/Build/)
    expect(build).toHaveAccessibleName(/5 requirements/)
    expect(build).toHaveAccessibleName(/Assign and implement/)
    expect(build?.querySelector('.lc-sr-only')?.textContent).toBe(' requirements')

    rerender(
      <MemoryRouter>
        <RequirementFlow
          phases={list.phases}
          items={list.requirements.filter((item) => item.key === 'alpha:M1E1')}
          onInspect={onInspect}
          onOpenPhase={onOpenPhase}
        />
      </MemoryRouter>,
    )
    const defineHeader = screen
      .getByRole('region', { name: 'Requirements flow' })
      .querySelector('button[data-phase="define"]')
    expect(defineHeader).toHaveAccessibleName(/1 requirement/)
    expect(defineHeader).not.toHaveAccessibleName(/1 requirements/)
    expect(defineHeader?.querySelector('.lc-sr-only')?.textContent).toBe(' requirement')
  })

  it('shows the phase label the server sent', () => {
    const list = sampleList()
    const phases = list.phases.map((phase) =>
      phase.id === 'plan' ? { ...phase, label: 'Planning' } : phase,
    )
    renderFlow({ phases, items: list.requirements })
    expect(screen.getByRole('button', { name: /Planning/ })).toHaveAttribute('data-phase', 'plan')
    expect(screen.getByRole('group', { name: 'Planning' })).toHaveAttribute('data-phase', 'plan')
  })

  it('a phase header calls onOpenPhase with the phase id', () => {
    const list = sampleList()
    const { onOpenPhase } = renderFlow({ phases: list.phases, items: list.requirements })
    const region = screen.getByRole('region', { name: 'Requirements flow' })
    const headers = [...region.querySelectorAll('button[data-phase]')]
    expect(headers).toHaveLength(5)
    for (const header of headers) {
      fireEvent.click(header)
      expect(onOpenPhase).toHaveBeenLastCalledWith(header.getAttribute('data-phase'))
    }
    expect(onOpenPhase).toHaveBeenCalledTimes(5)
  })

  it('places every requirement in the cell of its phase, once', () => {
    const list = sampleList()
    renderFlow({ phases: list.phases, items: list.requirements })
    expect(screen.getAllByRole('article')).toHaveLength(11)
    const region = screen.getByRole('region', { name: 'Requirements flow' })
    const keys = [...region.querySelectorAll('[data-key]')].map((element) => element.getAttribute('data-key'))
    expect(keys).toHaveLength(11)
    expect(new Set(keys).size).toBe(keys.length)
    const { columns } = columnsFor(list.phases, list.requirements)
    for (const column of columns) {
      const cell = region.querySelector(`[role="group"][data-phase="${column.phase.id}"]`)
      if (!cell) throw new Error(`missing cell ${column.phase.id}`)
      const cellKeys = [...cell.querySelectorAll('[data-key]')].map((element) => element.getAttribute('data-key'))
      expect(cellKeys).toEqual(column.items.map((item) => item.key))
    }
  })

  it('an empty phase says so', () => {
    const list = sampleList()
    renderFlow({
      phases: list.phases,
      items: list.requirements.filter((item) => item.key === 'alpha:M1E1'),
    })
    const plan = screen.getByRole('group', { name: 'Plan' })
    expect(plan).toHaveClass('lc-flow-cell', 'lc-flow-cell--empty')
    expect(plan.textContent).toContain('No requirements in Plan')
    const defineCell = screen.getByRole('group', { name: 'Define' })
    expect(defineCell).not.toHaveClass('lc-flow-cell--empty')
    expect(defineCell.textContent ?? '').not.toContain('No requirements in Define')
  })

  it('names the requirements it cannot place', () => {
    const list = sampleList()
    const onInspect = vi.fn()
    const onOpenPhase = vi.fn()
    const hidden = list.phases.filter((phase) => phase.id !== 'define' && phase.id !== 'release')
    const { rerender } = renderFlow({
      phases: hidden,
      items: list.requirements,
      onInspect,
      onOpenPhase,
    })
    expect(screen.getByRole('status').textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '2 requirements are in a phase this version of Studio does not show: Capture the onboarding outcome, Retire the old importer.',
    )
    expect(screen.getByRole('status')).toHaveClass('lc-flow-notice')

    rerender(
      <MemoryRouter>
        <RequirementFlow
          phases={list.phases.filter((phase) => phase.id !== 'release')}
          items={list.requirements}
          onInspect={onInspect}
          onOpenPhase={onOpenPhase}
        />
      </MemoryRouter>,
    )
    expect(screen.getByRole('status').textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '1 requirement is in a phase this version of Studio does not show: Retire the old importer.',
    )

    rerender(
      <MemoryRouter>
        <RequirementFlow
          phases={list.phases}
          items={list.requirements}
          onInspect={onInspect}
          onOpenPhase={onOpenPhase}
        />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('passes blockedBy and showRepo to its cards', () => {
    const list = sampleList()
    const onInspect = vi.fn()
    const onOpenPhase = vi.fn()
    const { rerender } = renderFlow({
      phases: list.phases,
      items: list.requirements,
      blockedBy: 'stale-note',
      onInspect,
      onOpenPhase,
    })
    const region = screen.getByRole('region', { name: 'Requirements flow' })
    expect(within(region).queryByRole('link')).toBeNull()
    expect(region.querySelector('.lc-flow-card__repo')).toBeNull()
    const actionButtons = within(region)
      .getAllByRole('button')
      .filter((button) => button.hasAttribute('data-action'))
    expect(actionButtons).toHaveLength(10)
    for (const button of actionButtons) {
      expect(button).toBeDisabled()
      expect(button).toHaveAttribute('aria-describedby', 'stale-note')
    }

    rerender(
      <MemoryRouter>
        <RequirementFlow
          phases={list.phases}
          items={list.requirements}
          showRepo
          onInspect={onInspect}
          onOpenPhase={onOpenPhase}
        />
      </MemoryRouter>,
    )
    const betaCards = screen
      .getAllByRole('article')
      .filter((article) => article.getAttribute('data-key')?.startsWith('beta:'))
    expect(betaCards).toHaveLength(3)
    for (const card of betaCards) {
      expect(card.querySelector('.lc-flow-card__repo')).toHaveTextContent('beta')
    }
  })

  it('test_the_flow_says_to_swipe_on_a_narrow_screen', () => {
    const list = sampleList()
    renderFlow({ phases: list.phases, items: [itemByKey('alpha:M1E1')] })
    const region = screen.getByRole('region', { name: 'Requirements flow' })
    const hint = region.querySelector('p.lc-flow-pan-hint')
    const grid = region.querySelector('.lc-flow-grid')
    expect(hint?.textContent).toBe('Swipe sideways to see the later phases.')
    expect(region).toHaveTextContent('Swipe sideways to see the later phases.')
    expect(hint).not.toBeNull()
    expect(grid).not.toBeNull()
    if (hint && grid) {
      expect(hint.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }

    const cssPath = join(dirname(fileURLToPath(import.meta.url)), '../styles/clear-flow.css')
    const css = readFileSync(cssPath, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const outside = ruleBodies(withoutMedia(css), '.lc-flow-pan-hint').join('\n')
    expect(outside).toMatch(/display:\s*none\b/)
    const narrow = mediaBlocks(css, 1100)
      .flatMap((block) => ruleBodies(block, '.lc-flow-pan-hint'))
      .join('\n')
    expect(narrow).toMatch(/display:\s*block\b/)
  })
})
