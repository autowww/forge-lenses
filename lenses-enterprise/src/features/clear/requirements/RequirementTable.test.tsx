import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { PhaseSummary, RequirementItem } from '../api/requirements'
import { RequirementTable } from './RequirementTable'
import { sampleList } from './testing/sampleList'

function itemByKey(key: string): RequirementItem {
  const found = sampleList().requirements.find((item) => item.key === key)
  if (!found) throw new Error(`missing sample requirement ${key}`)
  return found
}

function renderTable(
  items: RequirementItem[],
  phases: PhaseSummary[],
  options?: {
    showRepo?: boolean
    blockedBy?: string
    onInspect?: (key: string) => void
  },
) {
  const onInspect = options?.onInspect ?? vi.fn()
  const view = render(
    <MemoryRouter>
      <RequirementTable
        items={items}
        phases={phases}
        showRepo={options?.showRepo}
        blockedBy={options?.blockedBy}
        onInspect={onInspect}
      />
    </MemoryRouter>,
  )
  return { ...view, onInspect }
}

function bodyRows(): HTMLTableRowElement[] {
  const table = screen.getByRole('table', { name: 'Requirements' })
  return [...table.querySelectorAll('tbody tr')].filter(
    (row): row is HTMLTableRowElement => row instanceof HTMLTableRowElement,
  )
}

function rowByKey(key: string): HTMLTableRowElement {
  const row = bodyRows().find((candidate) => candidate.getAttribute('data-key') === key)
  if (!row) throw new Error(`missing row ${key}`)
  return row
}

function labelledCell(row: HTMLElement, label: string): HTMLElement {
  const found = row.querySelector(`[data-label="${label}"]`)
  if (!(found instanceof HTMLElement)) throw new Error(`missing ${label} cell`)
  return found
}

describe('RequirementTable', () => {
  it('is a table named Requirements with the five column headers', () => {
    const list = sampleList()
    renderTable(list.requirements, list.phases)
    const table = screen.getByRole('table', { name: 'Requirements' })
    expect(table).toHaveClass('lc-req-table')
    expect(table.parentElement).toHaveClass('lc-table-wrap')
    expect(table.querySelector('caption')).toHaveClass('lc-sr-only')
    const headers = within(table).getAllByRole('columnheader')
    expect(headers.map((header) => header.textContent)).toEqual([
      'Requirement',
      'Phase',
      'Status',
      'Agent',
      'Next step',
    ])
    expect(headers.map((header) => header.getAttribute('scope'))).toEqual([
      'col',
      'col',
      'col',
      'col',
      'col',
    ])
  })

  it('has one row per requirement, in list order, each with a row header', () => {
    const list = sampleList()
    renderTable(list.requirements, list.phases)
    const rows = bodyRows()
    expect(rows).toHaveLength(11)
    expect(rows.map((row) => row.getAttribute('data-key'))).toEqual(
      list.requirements.map((item) => item.key),
    )
    expect(rows.map((row) => row.getAttribute('data-state'))).toEqual(
      list.requirements.map((item) => item.state),
    )
    for (const row of rows) {
      expect(within(row).getAllByRole('rowheader')).toHaveLength(1)
    }
  })

  it('shows the title, the Epic id, the phase label, the state label and the agent', () => {
    const list = sampleList()
    renderTable(list.requirements, list.phases)
    const row = rowByKey('alpha:M1E7')
    expect(within(labelledCell(row, 'Requirement')).getByRole('button')).toHaveTextContent(
      'Audit trail for approvals',
    )
    expect(labelledCell(row, 'Requirement').querySelector('.lc-req-table__meta')).toHaveTextContent(
      /^M1E7$/,
    )
    expect(labelledCell(row, 'Phase')).toHaveTextContent(/^Review$/)
    expect(labelledCell(row, 'Status')).toHaveTextContent(/^In review$/)
    expect(labelledCell(row, 'Agent')).toHaveTextContent(/^builder$/)
  })

  it('shows the phase label the server sent, or the phase id when the list names no such phase', () => {
    const list = sampleList()
    const phases = list.phases
      .filter((phase) => phase.id !== 'release')
      .map((phase) => (phase.id === 'plan' ? { ...phase, label: 'Planning' } : phase))
    renderTable([itemByKey('alpha:M1E2'), itemByKey('alpha:M1E8')], phases)
    expect(labelledCell(rowByKey('alpha:M1E2'), 'Phase')).toHaveTextContent(/^Planning$/)
    expect(labelledCell(rowByKey('alpha:M1E8'), 'Phase')).toHaveTextContent(/^release$/)
  })

  it('shows Unassigned when the server reports no agent', () => {
    const list = sampleList()
    renderTable(list.requirements, list.phases)
    const agent = labelledCell(rowByKey('alpha:M1E3'), 'Agent')
    expect(agent).toHaveTextContent(/^Unassigned$/)
    expect(agent.querySelector('.lc-req-table__none')).toHaveTextContent('Unassigned')
  })

  it('shows the repository beside the Epic id only when asked', () => {
    const list = sampleList()
    const onInspect = vi.fn()
    const { rerender } = render(
      <MemoryRouter>
        <RequirementTable
          items={[itemByKey('beta:M1E1')]}
          phases={list.phases}
          onInspect={onInspect}
        />
      </MemoryRouter>,
    )
    const row = rowByKey('beta:M1E1')
    expect(row.textContent ?? '').not.toContain('beta')
    expect(row.querySelector('.lc-req-table__meta')).toHaveTextContent(/^M1E1$/)

    rerender(
      <MemoryRouter>
        <RequirementTable
          items={[itemByKey('beta:M1E1')]}
          phases={list.phases}
          showRepo
          onInspect={onInspect}
        />
      </MemoryRouter>,
    )
    expect(rowByKey('beta:M1E1').querySelector('.lc-req-table__meta')).toHaveTextContent(
      /^M1E1 · beta$/,
    )
  })

  it('the title button calls onInspect with the key', () => {
    const list = sampleList()
    const onInspect = vi.fn()
    renderTable(list.requirements, list.phases, { onInspect })
    const button = within(labelledCell(rowByKey('alpha:M1E7'), 'Requirement')).getByRole('button', {
      name: 'Audit trail for approvals',
    })
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveAttribute('aria-haspopup', 'dialog')
    expect(button).toHaveClass('lc-req-table__title')
    fireEvent.click(button)
    expect(onInspect).toHaveBeenCalledTimes(1)
    expect(onInspect).toHaveBeenCalledWith('alpha:M1E7')
  })

  it('the next step is the same link the card shows', () => {
    const list = sampleList()
    renderTable(list.requirements, list.phases)
    const link = within(labelledCell(rowByKey('alpha:M1E3'), 'Next step')).getByRole('link', {
      name: 'Approve plan',
    })
    expect(link).toHaveAttribute('href', '/requirements/alpha%3AM1E3/plan')
  })

  it("a blocked reason is the link's description", () => {
    const list = sampleList()
    renderTable(list.requirements, list.phases)
    const link = within(labelledCell(rowByKey('beta:M1E1'), 'Next step')).getByRole('link', {
      name: 'Assign agent',
    })
    expect(link).toHaveAccessibleDescription('The repository has uncommitted changes.')
  })

  it("a requirement with no action shows the server's label as text", () => {
    const list = sampleList()
    renderTable(list.requirements, list.phases)
    const next = labelledCell(rowByKey('alpha:M1E8'), 'Next step')
    expect(next).toHaveTextContent(/^Closed$/)
    expect(next.querySelector('.lc-req-table__none')).toHaveTextContent('Closed')
    expect(within(next).queryByRole('link')).toBeNull()
    expect(within(next).queryByRole('button')).toBeNull()
  })

  it('blockedBy disables every action', () => {
    const list = sampleList()
    renderTable(list.requirements, list.phases, { blockedBy: 'stale-note' })
    const table = screen.getByRole('table', { name: 'Requirements' })
    expect(within(table).queryByRole('link')).toBeNull()
    const actionButtons = within(table)
      .getAllByRole('button')
      .filter((button) => button.hasAttribute('data-action'))
    expect(actionButtons).toHaveLength(10)
    for (const button of actionButtons) {
      expect(button).toBeDisabled()
      expect(button).toHaveAttribute('aria-describedby', 'stale-note')
    }
  })

  it('a click on a cell does nothing, and nothing is draggable', () => {
    const list = sampleList()
    const onInspect = vi.fn()
    renderTable(list.requirements, list.phases, { onInspect })
    fireEvent.click(labelledCell(rowByKey('alpha:M1E7'), 'Phase'))
    expect(onInspect).not.toHaveBeenCalled()
    const table = screen.getByRole('table', { name: 'Requirements' })
    expect(table.querySelector('[draggable]')).toBeNull()
    expect(table.querySelector('tr[tabindex]')).toBeNull()
    expect(table.querySelector('[role="button"]')).toBeNull()
  })

  it('every cell names its column', () => {
    const list = sampleList()
    renderTable(list.requirements, list.phases)
    expect(bodyRows()).toHaveLength(list.requirements.length)
    for (const row of bodyRows()) {
      expect([...row.querySelectorAll('[data-label]')].map((cell) => cell.getAttribute('data-label'))).toEqual([
        'Requirement',
        'Phase',
        'Status',
        'Agent',
        'Next step',
      ])
    }
  })

  it('with no requirements it renders nothing', () => {
    const { container } = render(
      <MemoryRouter>
        <RequirementTable items={[]} phases={sampleList().phases} onInspect={vi.fn()} />
      </MemoryRouter>,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
