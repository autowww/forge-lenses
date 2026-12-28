import { createRef } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Badge, stateTone, type BadgeTone } from './Badge'
import { Button } from './Button'
import { StatePanel } from './StatePanel'

const KNOWN_STATES: Array<[string, BadgeTone]> = [
  ['draft', 'neutral'],
  ['planning', 'blue'],
  ['awaiting_approval', 'amber'],
  ['ready', 'blue'],
  ['running', 'blue'],
  ['blocked', 'red'],
  ['in_review', 'purple'],
  ['docs_stale', 'amber'],
  ['release_ready', 'green'],
  ['shipped', 'green'],
  ['closed', 'neutral'],
]

describe('clear ui primitives', () => {
  it('Button defaults to type button and the base class', () => {
    render(<Button>Save</Button>)
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toHaveAttribute('type', 'button')
    expect(button.className).toBe('lc-button')
  })

  it('Button applies variant, compact and extra class names', () => {
    render(
      <Button variant="primary" compact className="extra">
        Go
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Go' })
    expect(button.className).toBe('lc-button lc-button--primary lc-button--compact extra')
  })

  it('Button forwards its ref and native props', () => {
    const ref = createRef<HTMLButtonElement>()
    const onClick = vi.fn()
    render(
      <Button ref={ref} onClick={onClick} aria-label="Save draft">
        Save
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Save draft' })
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(ref.current).toBe(button)
  })

  it('Button with a disabled reason is disabled and described by the visible reason', () => {
    const onClick = vi.fn()
    render(
      <Button disabledReason="Workspace is locked" onClick={onClick}>
        Ship
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Ship' })
    const reason = screen.getByText('Workspace is locked')
    expect(button).toBeDisabled()
    expect(reason.tagName).toBe('SPAN')
    expect(reason).toHaveClass('lc-button__reason')
    expect(button.nextElementSibling).toBe(reason)
    expect(button.getAttribute('aria-describedby')).toBe(reason.id)
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('Button without a reason renders no reason element', () => {
    const { container, rerender } = render(<Button>Save</Button>)
    expect(container.querySelector('.lc-button__reason')).toBeNull()
    rerender(<Button disabledReason="">Save</Button>)
    expect(container.querySelector('.lc-button__reason')).toBeNull()
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('Badge renders the tone class and defaults to neutral', () => {
    const { rerender } = render(<Badge>Draft</Badge>)
    expect(screen.getByText('Draft')).toHaveClass('lc-badge', 'lc-badge--neutral')
    const tones: BadgeTone[] = ['neutral', 'amber', 'blue', 'green', 'red', 'purple']
    for (const tone of tones) {
      rerender(<Badge tone={tone}>{tone}</Badge>)
      expect(screen.getByText(tone)).toHaveClass('lc-badge', `lc-badge--${tone}`)
    }
  })

  it('stateTone maps every known state and falls back to neutral', () => {
    expect(KNOWN_STATES).toHaveLength(11)
    for (const [state, tone] of KNOWN_STATES) expect(stateTone(state)).toBe(tone)
    expect(stateTone('nonsense')).toBe('neutral')
  })

  it('StatePanel loading is a busy status with a hidden spinner', () => {
    render(<StatePanel variant="loading" title="Loading lenses" />)
    const panel = screen.getByRole('status')
    expect(panel).toHaveClass('lc-state', 'lc-state--loading')
    expect(panel).toHaveAttribute('aria-busy', 'true')
    const spinner = panel.querySelector('span.lc-spinner')
    expect(spinner).toHaveAttribute('aria-hidden', 'true')
  })

  it('StatePanel error is an alert', () => {
    render(<StatePanel variant="error" title="Could not load" />)
    expect(screen.getByRole('alert')).toHaveClass('lc-state', 'lc-state--error')
  })

  it('StatePanel stale is a status', () => {
    render(<StatePanel variant="stale" title="Out of date" />)
    expect(screen.getByRole('status')).toHaveClass('lc-state', 'lc-state--stale')
  })

  it('StatePanel empty has no role', () => {
    const { container } = render(<StatePanel variant="empty" title="No lenses" />)
    const panel = container.querySelector('.lc-state')
    expect(panel).toHaveClass('lc-state--empty')
    expect(panel).not.toHaveAttribute('role')
  })

  it('StatePanel renders title, description and action, and honours the heading level', () => {
    const { rerender } = render(
      <StatePanel
        variant="empty"
        title="No work"
        description="Nothing is waiting."
        action={<button type="button">Refresh</button>}
      />,
    )
    const title = screen.getByRole('heading', { level: 2, name: 'No work' })
    expect(title).toHaveClass('lc-state__title')
    expect(title.tagName).toBe('H2')
    const description = screen.getByText('Nothing is waiting.')
    expect(description.tagName).toBe('P')
    expect(description).toHaveClass('lc-state__description')
    const action = screen.getByRole('button', { name: 'Refresh' })
    expect(action.parentElement?.tagName).toBe('DIV')
    expect(action.parentElement).toHaveClass('lc-state__action')
    rerender(<StatePanel variant="error" title="No work" headingLevel={3} />)
    expect(screen.getByRole('heading', { level: 3, name: 'No work' }).tagName).toBe('H3')
  })
})
