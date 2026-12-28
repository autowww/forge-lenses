import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { TopBar } from '../shell/TopBar'
import { installDialogStandIn } from '../ui/testing/dialogStandIn'

installDialogStandIn()

function renderTopBar() {
  const onToggleTheme = vi.fn()
  render(
    <MemoryRouter>
      <TopBar theme="light" onToggleTheme={onToggleTheme} />
    </MemoryRouter>,
  )
  return onToggleTheme
}

describe('Guide', () => {
  it('test_guide_links_the_four_destinations', () => {
    renderTopBar()

    fireEvent.click(screen.getByRole('button', { name: 'Guide' }))

    const dialog = screen.getByRole('dialog', { name: 'Guide' })
    expect(screen.getByRole('heading', { name: 'Guide' })).toBeTruthy()

    expect(screen.getByRole('link', { name: 'Requirements' })).toHaveAttribute('href', '/requirements')
    expect(dialog).toHaveTextContent('Follow a requirement from its outcome to release.')
    expect(screen.getByRole('link', { name: 'Agents' })).toHaveAttribute('href', '/agents')
    expect(screen.getByRole('link', { name: 'Repos' })).toHaveAttribute('href', '/repos')
    expect(screen.getByRole('link', { name: 'Ship' })).toHaveAttribute('href', '/ship/environments')
    expect(dialog).toHaveTextContent('See environments, the pipeline, and flows.')
    expect(document.querySelector('h1')).toBeNull()
  })

  it('test_guide_offers_no_sample', () => {
    renderTopBar()

    fireEvent.click(screen.getByRole('button', { name: 'Guide' }))

    const text = screen.getByRole('dialog', { name: 'Guide' }).textContent ?? ''
    expect(text).not.toContain('REQ-')
    expect(text).not.toContain('example requirement')
  })
})
