import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { PhaseId, PhaseSummary, RequirementItem } from '../api/requirements'
import { installDialogStandIn } from '../ui/testing/dialogStandIn'
import { PhaseQueueDialog } from './PhaseQueueDialog'
import { RequirementInspectDialog } from './RequirementInspectDialog'
import { sampleList } from './testing/sampleList'

installDialogStandIn()

function itemByKey(key: string): RequirementItem {
  const found = sampleList().requirements.find((item) => item.key === key)
  if (!found) throw new Error(`missing sample requirement ${key}`)
  return found
}

function phaseById(id: PhaseId): PhaseSummary {
  const found = sampleList().phases.find((phase) => phase.id === id)
  if (!found) throw new Error(`missing sample phase ${id}`)
  return found
}

function itemsInPhase(id: PhaseId): RequirementItem[] {
  return sampleList().requirements.filter((item) => item.phase === id)
}

function dialogElement(): HTMLDialogElement {
  const dialog = document.querySelector('dialog')
  if (!(dialog instanceof HTMLDialogElement)) throw new Error('missing dialog')
  return dialog
}

function renderInspect(
  item: RequirementItem | null,
  options?: {
    phases?: PhaseSummary[]
    blockedBy?: string
    onClose?: () => void
  },
) {
  const onClose = options?.onClose ?? vi.fn()
  const view = render(
    <MemoryRouter>
      <RequirementInspectDialog
        item={item}
        phases={options?.phases ?? sampleList().phases}
        blockedBy={options?.blockedBy}
        onClose={onClose}
      />
    </MemoryRouter>,
  )
  return { ...view, onClose }
}

function renderQueue(
  phase: PhaseSummary | null,
  items: RequirementItem[],
  options?: {
    showRepo?: boolean
    blockedBy?: string
    onInspect?: (key: string) => void
    onClose?: () => void
  },
) {
  const onInspect = options?.onInspect ?? vi.fn()
  const onClose = options?.onClose ?? vi.fn()
  const view = render(
    <MemoryRouter>
      <PhaseQueueDialog
        phase={phase}
        items={items}
        showRepo={options?.showRepo}
        blockedBy={options?.blockedBy}
        onInspect={onInspect}
        onClose={onClose}
      />
    </MemoryRouter>,
  )
  return { ...view, onInspect, onClose }
}

describe('RequirementInspectDialog', () => {
  it('with no requirement it shows no dialog content', () => {
    renderInspect(null)
    expect(screen.queryByRole('heading')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('list')).toBeNull()
    const dialog = dialogElement()
    expect(dialog).not.toHaveAttribute('open')
    expect(dialog.textContent).toBe('')
  })

  it('is an open dialog named after the requirement', () => {
    renderInspect(itemByKey('alpha:M1E3'))
    expect(dialogElement()).toHaveAttribute('open')
    expect(
      screen.getByRole('heading', { level: 2, name: 'Export requirement evidence' }),
    ).toBeTruthy()
  })

  it('shows the state, the Epic id, the repository and the agent the server reported', () => {
    renderInspect(itemByKey('alpha:M1E7'))
    const meta = document.querySelector('.lc-inspect-meta')
    if (!(meta instanceof HTMLElement)) throw new Error('missing inspect meta')
    const children = [...meta.children]
    expect(children).toHaveLength(4)
    expect(children[0]).toHaveClass('lc-badge')
    expect(children[0]).toHaveTextContent(/^In review$/)
    expect(children.slice(1).map((child) => child.tagName)).toEqual(['SPAN', 'SPAN', 'SPAN'])
    expect(children.slice(1).map((child) => child.textContent)).toEqual(['M1E7', 'alpha', 'builder'])
  })

  it('shows Unassigned when the server reports no agent', () => {
    renderInspect(itemByKey('alpha:M1E3'))
    const meta = document.querySelector('.lc-inspect-meta')
    if (!(meta instanceof HTMLElement)) throw new Error('missing inspect meta')
    const agent = meta.children[3]
    expect(agent).toBeTruthy()
    expect(agent?.tagName).toBe('SPAN')
    expect(agent).toHaveTextContent(/^Unassigned$/)
  })

  it("lists the server's phases in order and marks only the requirement's phase as current", () => {
    const phases = sampleList().phases
    renderInspect(itemByKey('alpha:M1E3'), { phases })
    const lifecycle = screen.getByRole('list', { name: 'Lifecycle' })
    expect(lifecycle).toHaveClass('lc-lifecycle', 'lc-lifecycle--mini')
    const steps = within(lifecycle).getAllByRole('listitem')
    expect(steps.map((step) => step.textContent)).toEqual([
      'Define',
      'Plan',
      'Build',
      'Review',
      'Release',
    ])
    expect(steps.map((step) => step.getAttribute('data-phase'))).toEqual([
      'define',
      'plan',
      'build',
      'review',
      'release',
    ])
    const current = steps.filter((step) => step.getAttribute('aria-current') === 'step')
    expect(current).toHaveLength(1)
    expect(current[0]).toHaveTextContent(/^Plan$/)
    expect(current[0]).toHaveClass('lc-lifecycle__step', 'lc-lifecycle__step--current')
    for (const step of steps) {
      expect(step).toHaveClass('lc-lifecycle__step')
      if (step === current[0]) continue
      expect(step).not.toHaveAttribute('aria-current')
      expect(step).not.toHaveClass('lc-lifecycle__step--current')
    }
  })

  it('uses the phase labels the server sent', () => {
    const phases = sampleList().phases.map((phase) =>
      phase.id === 'plan' ? { ...phase, label: 'Planning' } : phase,
    )
    renderInspect(itemByKey('alpha:M1E3'), { phases })
    const steps = within(screen.getByRole('list', { name: 'Lifecycle' })).getAllByRole('listitem')
    expect(steps.map((step) => step.textContent)).toEqual([
      'Define',
      'Planning',
      'Build',
      'Review',
      'Release',
    ])
    const plan = steps.find((step) => step.getAttribute('data-phase') === 'plan')
    expect(plan).toHaveAttribute('aria-current', 'step')
    expect(plan).toHaveClass('lc-lifecycle__step--current')
  })

  it("marks no step when the requirement's phase is not in the list", () => {
    const phases = sampleList().phases.filter((phase) => phase.id !== 'plan')
    renderInspect(itemByKey('alpha:M1E3'), { phases })
    const steps = within(screen.getByRole('list', { name: 'Lifecycle' })).getAllByRole('listitem')
    expect(steps.map((step) => step.textContent)).toEqual(['Define', 'Build', 'Review', 'Release'])
    expect(steps.map((step) => step.getAttribute('data-phase'))).toEqual([
      'define',
      'build',
      'review',
      'release',
    ])
    for (const step of steps) {
      expect(step).not.toHaveAttribute('aria-current')
      expect(step).not.toHaveClass('lc-lifecycle__step--current')
    }
  })

  it('the next step is the same link the card shows', () => {
    renderInspect(itemByKey('alpha:M1E3'))
    const heading = screen.getByRole('heading', { name: 'Next step' })
    expect(heading).toHaveClass('lc-inspect-next__title')
    const section = heading.closest('.lc-inspect-next')
    if (!(section instanceof HTMLElement)) throw new Error('missing next step')
    const link = within(section).getByRole('link', { name: 'Approve plan' })
    expect(link).toHaveAttribute('href', '/requirements/alpha%3AM1E3/plan')
  })

  it("a blocked reason is the action's description", () => {
    renderInspect(itemByKey('beta:M1E1'))
    const section = document.querySelector('.lc-inspect-next')
    if (!(section instanceof HTMLElement)) throw new Error('missing next step')
    const link = within(section).getByRole('link', { name: 'Assign agent' })
    expect(link).toHaveAccessibleDescription('The repository has uncommitted changes.')
  })

  it("with no action it shows the server's label as text", () => {
    renderInspect(itemByKey('alpha:M1E8'))
    const none = document.querySelector('.lc-inspect-next__none')
    expect(none).not.toBeNull()
    expect(none).toHaveTextContent(/^Closed$/)
    const links = within(dialogElement()).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Open requirement'])
  })

  it('blockedBy disables the action', () => {
    renderInspect(itemByKey('alpha:M1E3'), { blockedBy: 'stale-note' })
    const button = screen.getByRole('button', { name: 'Approve plan' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-describedby', 'stale-note')
    const link = screen.getByRole('link', { name: 'Open requirement' })
    expect(link).toHaveAttribute('href', '/requirements/alpha%3AM1E3')
  })

  it('has a link that opens the requirement record', () => {
    renderInspect(itemByKey('alpha:M1E3'))
    const link = screen.getByRole('link', { name: 'Open requirement' })
    expect(link).toHaveAttribute('href', '/requirements/alpha%3AM1E3')
    expect(link).toHaveClass('lc-button', 'lc-button--primary')
  })

  it('the Close button calls onClose', () => {
    const onClose = vi.fn()
    renderInspect(itemByKey('alpha:M1E3'), { onClose })
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe('PhaseQueueDialog', () => {
  it('with no phase it shows no dialog content', () => {
    renderQueue(null, sampleList().requirements)
    expect(screen.queryByRole('heading')).toBeNull()
    expect(screen.queryByRole('list')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    const dialog = dialogElement()
    expect(dialog).not.toHaveAttribute('open')
    expect(dialog.textContent).toBe('')
  })

  it('is named with the phase label and the number of requirements', () => {
    const onInspect = vi.fn()
    const onClose = vi.fn()
    const { rerender } = render(
      <MemoryRouter>
        <PhaseQueueDialog
          phase={phaseById('build')}
          items={itemsInPhase('build')}
          onInspect={onInspect}
          onClose={onClose}
        />
      </MemoryRouter>,
    )
    expect(dialogElement()).toHaveAttribute('open')
    expect(dialogElement()).toHaveClass('lc-dialog', 'lc-dialog--wide')
    expect(screen.getByRole('heading', { level: 2, name: 'Build · 5 requirements' })).toBeTruthy()

    rerender(
      <MemoryRouter>
        <PhaseQueueDialog
          phase={phaseById('define')}
          items={itemsInPhase('define')}
          onInspect={onInspect}
          onClose={onClose}
        />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Define · 1 requirement' })).toBeTruthy()

    rerender(
      <MemoryRouter>
        <PhaseQueueDialog phase={phaseById('plan')} items={[]} onInspect={onInspect} onClose={onClose} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Plan · 0 requirements' })).toBeTruthy()
  })

  it('describes the phase with its caption', () => {
    renderQueue(phaseById('build'), itemsInPhase('build'))
    const description = screen.getByText('Assign and implement')
    expect(description.tagName).toBe('P')
    expect(description.id.length).toBeGreaterThan(0)
    expect(dialogElement()).toHaveAttribute('aria-describedby', description.id)
  })

  it('lists the requirements in the order given, each with its state and its action', () => {
    const items = itemsInPhase('build')
    renderQueue(phaseById('build'), items)
    const queue = document.querySelector('.lc-queue')
    if (!(queue instanceof HTMLElement)) throw new Error('missing queue')
    const rows = [...queue.querySelectorAll('.lc-queue__row')]
    expect(rows).toHaveLength(5)
    expect(rows.map((row) => row.getAttribute('data-key'))).toEqual([
      'alpha:M1E4',
      'alpha:M1E5',
      'alpha:M1E6',
      'beta:M1E1',
      'beta:M1E2',
    ])
    for (const [index, row] of rows.entries()) {
      if (!(row instanceof HTMLElement)) throw new Error('missing queue row')
      const item = items[index]
      expect(within(row).getByText(item.state_label)).toBeTruthy()
      expect(within(row).getByRole('link', { name: item.next_action.label })).toBeTruthy()
    }
    const ready = rows.find((row) => row.getAttribute('data-key') === 'alpha:M1E4')
    if (!(ready instanceof HTMLElement)) throw new Error('missing alpha:M1E4')
    expect(within(ready).getByText('Ready to build')).toBeTruthy()
    expect(within(ready).getByRole('link', { name: 'Assign agent' })).toBeTruthy()
  })

  it('a title calls onInspect with the key', () => {
    const onInspect = vi.fn()
    renderQueue(phaseById('build'), itemsInPhase('build'), { onInspect })
    const row = document.querySelector('[data-key="alpha:M1E4"]')
    if (!(row instanceof HTMLElement)) throw new Error('missing row')
    const button = within(row).getByRole('button', { name: 'Notify owners on approval' })
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveClass('lc-queue__title')
    fireEvent.click(button)
    expect(onInspect).toHaveBeenCalledTimes(1)
    expect(onInspect).toHaveBeenCalledWith('alpha:M1E4')
  })

  it('shows the repository beside the Epic id only when asked', () => {
    const phase = phaseById('build')
    const items = [itemByKey('beta:M1E1')]
    const onInspect = vi.fn()
    const onClose = vi.fn()
    const { rerender } = render(
      <MemoryRouter>
        <PhaseQueueDialog phase={phase} items={items} onInspect={onInspect} onClose={onClose} />
      </MemoryRouter>,
    )
    const meta = () => document.querySelector('.lc-queue__meta')
    const row = document.querySelector('.lc-queue__row')
    expect(meta()).toHaveTextContent(/^M1E1$/)
    expect(row?.textContent ?? '').not.toContain('beta')

    rerender(
      <MemoryRouter>
        <PhaseQueueDialog
          phase={phase}
          items={items}
          showRepo
          onInspect={onInspect}
          onClose={onClose}
        />
      </MemoryRouter>,
    )
    expect(meta()).toHaveTextContent(/^M1E1 · beta$/)
  })

  it('with no requirements it says that none match this view', () => {
    renderQueue(phaseById('plan'), [])
    const empty = screen.getByText('No requirements in Plan match this view.')
    expect(empty.tagName).toBe('P')
    expect(empty).toHaveClass('lc-queue__empty')
    expect(document.querySelector('.lc-queue')).toBeNull()
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('blockedBy disables every action in the list', () => {
    renderQueue(phaseById('build'), itemsInPhase('build'), { blockedBy: 'stale-note' })
    const queue = document.querySelector('.lc-queue')
    if (!(queue instanceof HTMLElement)) throw new Error('missing queue')
    expect(within(queue).queryByRole('link')).toBeNull()
    const actions = [...queue.querySelectorAll('[data-action]')]
    expect(actions).toHaveLength(5)
    for (const action of actions) {
      expect(action).toBeDisabled()
      expect(action).toHaveAttribute('aria-describedby', 'stale-note')
    }
  })

  it('the Close button calls onClose', () => {
    const onClose = vi.fn()
    renderQueue(phaseById('build'), itemsInPhase('build'), { onClose })
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
