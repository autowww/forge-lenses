import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fireEvent, render, screen } from '@testing-library/react'
import { Link, MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FocusButton } from '../ui/FocusButton'
import { ClearShell } from './ClearShell'

// Vitest leaves imported stylesheets empty, so the shell's display rules never
// reach jsdom. Install the real file: media features do not match here, and the
// default display:none rules keep the bottom nav out of the accessibility tree.
const clearUiCss = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../styles/clear-ui.css'),
  'utf8',
)
if (!document.head.querySelector('style[data-lc-test-css]')) {
  const style = document.createElement('style')
  style.setAttribute('data-lc-test-css', '')
  style.textContent = clearUiCss
  document.head.appendChild(style)
}

vi.mock('../../../components/StudioRouteListener', () => ({
  StudioRouteListener: () => null,
}))

vi.mock('../../../components/SurfaceRouteGuard', () => ({
  SurfaceRouteGuard: () => <Outlet />,
}))

function RequirementsPage() {
  return (
    <>
      <FocusButton />
      <Link to="/agents">Go to agents</Link>
      <p>requirements page content</p>
    </>
  )
}

function AgentsPage() {
  return (
    <>
      <FocusButton />
      <Link to="/requirements">Go to requirements</Link>
      <p>agents page content</p>
    </>
  )
}

function renderShell(path = '/requirements') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<ClearShell />}>
          <Route path="/requirements" element={<RequirementsPage />} />
          <Route path="/agents" element={<AgentsPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

function shellRoot(): HTMLElement {
  return screen.getByTestId('clear-shell')
}

function displayOf(selector: string): string {
  const element = document.querySelector(selector)
  expect(element).not.toBeNull()
  return getComputedStyle(element as Element).display
}

function eventListeners(
  spy: { mock: { calls: ReadonlyArray<ReadonlyArray<unknown>> } },
  type: string,
): unknown[] {
  return spy.mock.calls.filter((call) => call[0] === type).map((call) => call[1])
}

describe('focus mode', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('outside a shell the button reads Focus and does nothing', () => {
    render(<FocusButton />)
    const button = screen.getByRole('button', { name: 'Focus' })
    expect(button).toHaveAttribute('data-focused', 'false')
    fireEvent.click(button)
    expect(button).toHaveTextContent(/^Focus$/)
    expect(button).toHaveAttribute('data-focused', 'false')
  })

  it('the shell starts with focus mode off', () => {
    renderShell()
    expect(shellRoot()).not.toHaveAttribute('data-lc-focus')
    expect(screen.getByRole('button', { name: 'Focus' })).toHaveAttribute('data-focused', 'false')
  })

  it('the Focus button turns the mode on and becomes the way out', () => {
    renderShell()
    const root = shellRoot()
    const button = screen.getByRole('button', { name: 'Focus' })
    fireEvent.click(button)
    expect(root).toHaveAttribute('data-lc-focus', 'true')
    expect(button).toHaveTextContent('Exit focus')
    expect(button).toHaveAttribute('data-focused', 'true')
  })

  it('focus mode hides the sidebar, the top bar and the bottom navigation, and keeps them in the page', () => {
    renderShell()
    expect(displayOf('.lc-sidebar')).not.toBe('none')
    expect(displayOf('.lc-topbar')).not.toBe('none')
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    for (const selector of ['.lc-sidebar', '.lc-topbar', '.lc-mobile-nav']) {
      expect(document.querySelector(selector)).not.toBeNull()
      expect(displayOf(selector)).toBe('none')
    }
  })

  it('the main landmark and the page stay', () => {
    renderShell()
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    const main = screen.getByRole('main')
    expect(document.body.contains(main)).toBe(true)
    expect(main).toHaveTextContent('requirements page content')
  })

  it('Exit focus turns the mode off', () => {
    renderShell()
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    expect(displayOf('.lc-sidebar')).toBe('none')
    fireEvent.click(screen.getByRole('button', { name: 'Exit focus' }))
    expect(shellRoot()).not.toHaveAttribute('data-lc-focus')
    expect(displayOf('.lc-sidebar')).not.toBe('none')
  })

  it('Escape turns the mode off', () => {
    renderShell()
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    expect(shellRoot()).toHaveAttribute('data-lc-focus', 'true')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(shellRoot()).not.toHaveAttribute('data-lc-focus')
  })

  it('another key leaves the mode on', () => {
    renderShell()
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    fireEvent.keyDown(document, { key: 'Enter' })
    expect(shellRoot()).toHaveAttribute('data-lc-focus', 'true')
    expect(screen.getByRole('button', { name: 'Exit focus' })).toHaveAttribute('data-focused', 'true')
  })

  it('Escape leaves the mode on while a dialog is open', () => {
    renderShell()
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    const dialog = document.createElement('dialog')
    dialog.setAttribute('open', '')
    document.body.appendChild(dialog)
    try {
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(shellRoot()).toHaveAttribute('data-lc-focus', 'true')
      dialog.remove()
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(shellRoot()).not.toHaveAttribute('data-lc-focus')
    } finally {
      dialog.remove()
    }
  })

  it('the Escape listener exists only while the mode is on', () => {
    const add = vi.spyOn(document, 'addEventListener')
    const remove = vi.spyOn(document, 'removeEventListener')
    renderShell()
    expect(eventListeners(add, 'keydown')).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    const added = eventListeners(add, 'keydown')
    expect(added).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Exit focus' }))
    expect(eventListeners(remove, 'keydown')).toEqual(added)
  })

  it('unmounting the shell removes the listener', () => {
    const add = vi.spyOn(document, 'addEventListener')
    const remove = vi.spyOn(document, 'removeEventListener')
    const view = renderShell()
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    const added = eventListeners(add, 'keydown')
    expect(added).toHaveLength(1)
    view.unmount()
    expect(eventListeners(remove, 'keydown')).toContain(added[0])
  })

  it('leaving the page ends focus mode', () => {
    renderShell('/requirements')
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    expect(shellRoot()).toHaveAttribute('data-lc-focus', 'true')
    fireEvent.click(screen.getByRole('link', { name: 'Go to agents' }))
    expect(screen.getByText('agents page content')).toBeTruthy()
    expect(shellRoot()).not.toHaveAttribute('data-lc-focus')
    expect(screen.getByRole('button', { name: 'Focus' })).toHaveAttribute('data-focused', 'false')
  })

  it('coming back to the page it was turned on for restores it', () => {
    renderShell('/requirements')
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    fireEvent.click(screen.getByRole('link', { name: 'Go to agents' }))
    expect(screen.getByText('agents page content')).toBeTruthy()
    expect(shellRoot()).not.toHaveAttribute('data-lc-focus')
    fireEvent.click(screen.getByRole('link', { name: 'Go to requirements' }))
    expect(screen.getByText('requirements page content')).toBeTruthy()
    expect(shellRoot()).toHaveAttribute('data-lc-focus', 'true')
  })
})
