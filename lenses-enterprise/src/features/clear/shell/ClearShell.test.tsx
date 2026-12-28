import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ClearShell } from './ClearShell'
import { currentDestination } from './clearNav'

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

const PRIMARY = [
  ['Requirements', '/requirements'],
  ['Agents', '/agents'],
  ['Repos', '/repos'],
  ['Ship', '/ship/environments'],
] as const

function PathnameMarker() {
  const { pathname } = useLocation()
  return <p>{pathname}</p>
}

// The real route element leaves the application while it renders, so the spy is
// called in the render body: a render that never commits must count too.
const wizardRendered = vi.fn()

function CountingWizard() {
  wizardRendered()
  return <p>wizard-rendered</p>
}

function renderShell(path: string, marker = 'page-marker') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<ClearShell />}>
          <Route path="*" element={<p>{marker}</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

function primaryList(): HTMLElement {
  const nav = screen.getByRole('navigation', { name: 'Primary' })
  const requirements = within(nav).getByRole('link', { name: 'Requirements' })
  const list = requirements.closest('ul, ol')
  expect(list).toBeInstanceOf(HTMLElement)
  return list as HTMLElement
}

describe('ClearShell', () => {
  beforeEach(() => {
    localStorage.removeItem('lenses_clear_theme')
  })

  it('renders one primary navigation with the four destinations in order', () => {
    renderShell('/wiki')
    const navs = screen.getAllByRole('navigation')
    expect(navs).toHaveLength(1)
    expect(navs[0]).toHaveAttribute('aria-label', 'Primary')
    const links = within(primaryList()).getAllByRole('link')
    expect(links).toHaveLength(PRIMARY.length)
    links.forEach((link, index) => {
      expect(link).toHaveAccessibleName(PRIMARY[index][0])
      expect(link).toHaveAttribute('href', PRIMARY[index][1])
      const icon = link.querySelector('svg')
      expect(icon).not.toBeNull()
      expect(icon).toHaveAttribute('aria-hidden', 'true')
    })
  })

  it('settings is in the navigation but apart from the four', () => {
    renderShell('/wiki')
    const nav = screen.getByRole('navigation', { name: 'Primary' })
    const settings = within(nav).getByRole('link', { name: 'Settings' })
    const list = primaryList()
    expect(nav.contains(settings)).toBe(true)
    expect(list.contains(settings)).toBe(false)
    expect(within(list).getAllByRole('link')).toHaveLength(4)
    const icon = settings.querySelector('svg')
    expect(icon).not.toBeNull()
    expect(icon).toHaveAttribute('aria-hidden', 'true')
  })

  it('marks the current destination', () => {
    const cases: Array<[string, string]> = [
      ['/requirements', 'Requirements'],
      ['/requirements/alpha%3AM1E3/plan', 'Requirements'],
      ['/agents', 'Agents'],
      ['/repos/alpha', 'Repos'],
      ['/ship/pipeline', 'Ship'],
      ['/settings/fleet', 'Settings'],
    ]
    for (const [path, name] of cases) {
      const { unmount } = renderShell(path)
      const current = screen.getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page')
      expect(current, path).toHaveLength(1)
      expect(current[0]).toHaveAccessibleName(name)
      unmount()
    }
  })

  it('no destination is current on another route', () => {
    renderShell('/wiki')
    const current = screen.getAllByRole('link').filter((link) => link.hasAttribute('aria-current'))
    expect(current).toHaveLength(0)
  })

  it('currentDestination ignores trailing slashes and does not match look-alikes', () => {
    expect(currentDestination('/ship/')?.label).toBe('Ship')
    expect(currentDestination('/shipping')).toBeNull()
    expect(currentDestination('/requirementsx')).toBeNull()
  })

  it('renders the routed page inside the single main landmark', () => {
    renderShell('/repos/alpha', 'marker-repos')
    const mains = screen.getAllByRole('main')
    expect(mains).toHaveLength(1)
    expect(mains[0]).toHaveAttribute('id', 'lc-main')
    expect(mains[0]).toHaveAttribute('tabindex', '-1')
    expect(mains[0]).toHaveTextContent('marker-repos')
  })

  it('the shell renders no h1 of its own', () => {
    renderShell('/plain', 'no-heading')
    expect(screen.getByText('no-heading')).toBeTruthy()
    expect(document.querySelector('h1')).toBeNull()
  })

  it('the root is scoped and themed', () => {
    localStorage.setItem('lenses_clear_theme', 'light')
    renderShell('/wiki')
    const root = screen.getByTestId('clear-shell')
    expect(root).toHaveClass('lc-root')
    expect(root).toHaveAttribute('data-lc-theme', 'light')
  })

  it('the top bar names the current destination', () => {
    const ship = renderShell('/ship/flows')
    const named = document.querySelector('p.lc-topbar__context')
    expect(named?.textContent).toBe('Ship')
    ship.unmount()
    renderShell('/wiki')
    const empty = document.querySelector('p.lc-topbar__context')
    expect(empty?.textContent).toBe('')
  })

  it('the brand link goes to requirements', () => {
    renderShell('/wiki')
    expect(screen.getByRole('link', { name: 'Forge Studio' })).toHaveAttribute('href', '/requirements')
  })

  it('the skip link is the first focusable element', () => {
    renderShell('/wiki')
    const root = document.querySelector('.lc-root')
    expect(root).toBeInstanceOf(HTMLElement)
    const first = (root as HTMLElement).querySelector('a, button, input, select, textarea, [tabindex]')
    expect(first).toHaveTextContent(/^Skip to content$/)
    expect(first?.getAttribute('href') ?? '').toMatch(/#lc-main$/)
    expect(first).toHaveClass('lc-skip-link')
  })

  it('activating the skip link focuses main', () => {
    renderShell('/wiki')
    fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }))
    expect(document.activeElement).toBe(document.querySelector('main#lc-main'))
  })

  it('both navigations are present and only CSS chooses', () => {
    renderShell('/wiki')
    expect(document.querySelectorAll('.lc-sidebar')).toHaveLength(1)
    expect(document.querySelectorAll('.lc-mobile-nav')).toHaveLength(1)
  })

  it('the top bar offers settings for small screens', () => {
    renderShell('/wiki')
    const header = document.querySelector('header')
    expect(header).toBeInstanceOf(HTMLElement)
    const settings = (header as HTMLElement).querySelector('a.lc-topbar__mobile-settings')
    expect(settings).not.toBeNull()
    expect(settings).toHaveAttribute('aria-label', 'Settings')
    expect(settings).toHaveAttribute('href', '/settings/models')
  })

  it('the theme toggle switches the root attribute and its pressed state', () => {
    localStorage.setItem('lenses_clear_theme', 'light')
    renderShell('/wiki')
    const toggle = screen.getByRole('button', { name: 'Dark theme' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    const settings = document.querySelector('a.lc-topbar__mobile-settings')
    expect(toggle.closest('.lc-topbar__actions')).not.toBeNull()
    expect(toggle.nextElementSibling).toBe(settings)
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('clear-shell')).toHaveAttribute('data-lc-theme', 'dark')
  })

  it('a stored dark theme is applied on first render', () => {
    localStorage.setItem('lenses_clear_theme', 'dark')
    renderShell('/wiki')
    expect(screen.getByTestId('clear-shell')).toHaveAttribute('data-lc-theme', 'dark')
    expect(screen.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('an old ship link lands on the path form', () => {
    render(
      <MemoryRouter initialEntries={['/ship?panel=pipeline']}>
        <Routes>
          <Route element={<ClearShell />}>
            <Route path="*" element={<PathnameMarker />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText('/ship/pipeline')).toBeTruthy()
  })

  it('the routed page is not rendered while a redirect is pending', () => {
    wizardRendered.mockClear()
    render(
      <MemoryRouter initialEntries={['/wizards']}>
        <Routes>
          <Route element={<ClearShell />}>
            <Route path="wizards" element={<CountingWizard />} />
            <Route path="*" element={<PathnameMarker />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(wizardRendered).not.toHaveBeenCalled()
    expect(screen.getByText('/settings/setup')).toBeTruthy()
  })

  it('a path without a redirect renders its page', () => {
    renderShell('/wiki', 'wiki-marker')
    expect(screen.getByText('wiki-marker')).toBeTruthy()
  })

  it('the server-injected setup bar is hidden while the shell is mounted', () => {
    const bar = document.createElement('div')
    bar.id = 'lenses-setup-wizards'
    bar.innerHTML = '<a href="/wizards">Setup wizards</a>'
    document.body.prepend(bar)
    try {
      const { unmount } = renderShell('/wiki')
      expect(bar.hidden).toBe(true)
      expect(screen.queryByRole('link', { name: 'Setup wizards' })).toBeNull()
      unmount()
      expect(bar.hidden).toBe(false)
    } finally {
      bar.remove()
    }
  })

  it('a setup bar that is already hidden is left as it was', () => {
    const bar = document.createElement('div')
    bar.id = 'lenses-setup-wizards'
    bar.hidden = true
    document.body.prepend(bar)
    try {
      const { unmount } = renderShell('/wiki')
      unmount()
      expect(bar.hidden).toBe(true)
    } finally {
      bar.remove()
    }
  })
})
