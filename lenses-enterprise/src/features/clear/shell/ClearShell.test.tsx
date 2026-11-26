import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { ClearShell } from './ClearShell'
import { currentDestination } from './clearNav'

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
})
