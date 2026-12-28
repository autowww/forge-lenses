import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { PRIMARY_DESTINATIONS } from './clearNav'
import { MobileNav } from './MobileNav'

const cssPath = join(dirname(fileURLToPath(import.meta.url)), '../styles/clear-ui.css')

function loadCss(): string {
  return readFileSync(cssPath, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
}

function mediaBlock(css: string, width: number): string {
  const pattern = new RegExp(`@media\\s*\\(\\s*max-width\\s*:\\s*${width}px\\s*\\)\\s*\\{`)
  const match = pattern.exec(css)
  if (!match) return ''
  let depth = 1
  let index = match.index + match[0].length
  const start = index
  while (index < css.length && depth > 0) {
    const char = css.charAt(index)
    if (char === '{') depth += 1
    else if (char === '}') depth -= 1
    index += 1
  }
  return css.slice(start, index - 1)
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

function displayValue(body: string): string | null {
  const match = body.match(/(?:^|;)\s*display\s*:\s*([^;]+)/)
  return match ? match[1].trim().toLowerCase() : null
}

function renderNav(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <MobileNav />
    </MemoryRouter>,
  )
}

function labels(nav: HTMLElement): string[] {
  return within(nav)
    .getAllByRole('link')
    .map((link) => (link.textContent ?? '').replace(/\s+/g, ' ').trim())
}

describe('MobileNav', () => {
  it('renders the four destinations in order with their hrefs', () => {
    renderNav('/wiki')
    const nav = screen.getByTestId('clear-mobile-nav')
    expect(nav.tagName).toBe('NAV')
    expect(nav).toHaveAttribute('aria-label', 'Primary')
    expect(nav).toHaveClass('lc-mobile-nav')
    const links = within(nav).getAllByRole('link')
    expect(links).toHaveLength(PRIMARY_DESTINATIONS.length)
    links.forEach((link, index) => {
      const destination = PRIMARY_DESTINATIONS[index]
      expect(link).toHaveAccessibleName(destination.label)
      expect(link).toHaveAttribute('href', destination.to)
      expect(link).toHaveClass('lc-mobile-nav__link')
      const icon = link.querySelector('svg')
      expect(icon).not.toBeNull()
      expect(icon).toHaveAttribute('aria-hidden', 'true')
    })
  })

  it('marks the current destination and only that one', () => {
    const cases = [
      ['/agents', 'Agents'],
      ['/ship/flows', 'Ship'],
    ] as const
    for (const [path, name] of cases) {
      const view = renderNav(path)
      const links = within(screen.getByTestId('clear-mobile-nav')).getAllByRole('link')
      const current = links.filter((link) => link.getAttribute('aria-current') === 'page')
      expect(current, path).toHaveLength(1)
      expect(current[0]).toHaveAccessibleName(name)
      expect(current[0]).toHaveClass('lc-mobile-nav__link--current')
      for (const link of links) {
        if (link === current[0]) continue
        expect(link).not.toHaveAttribute('aria-current')
        expect(link).not.toHaveClass('lc-mobile-nav__link--current')
      }
      view.unmount()
    }
  })

  it('has no settings link', () => {
    renderNav('/settings/models')
    const nav = screen.getByTestId('clear-mobile-nav')
    expect(within(nav).queryByRole('link', { name: 'Settings' })).toBeNull()
    expect(labels(nav)).not.toContain('Settings')
  })

  it('uses the shared destination list', () => {
    renderNav('/wiki')
    const nav = screen.getByTestId('clear-mobile-nav')
    expect(labels(nav)).toEqual(PRIMARY_DESTINATIONS.map((destination) => destination.label))
  })

  it('the 700 px block hides the sidebar and shows the bottom navigation', () => {
    const block = mediaBlock(loadCss(), 700)
    expect(displayValue(ruleBodies(block, '.lc-sidebar').join('\n'))).toBe('none')
    const shown = displayValue(ruleBodies(block, '.lc-mobile-nav').join('\n'))
    expect(shown).not.toBeNull()
    expect(shown).not.toBe('none')
    expect(block).toContain('env(safe-area-inset-bottom)')
  })

  it('the bottom navigation and the small-screen settings link are hidden by default', () => {
    const outside = withoutMedia(loadCss())
    expect(displayValue(ruleBodies(outside, '.lc-mobile-nav').join('\n'))).toBe('none')
    expect(displayValue(ruleBodies(outside, '.lc-topbar__mobile-settings').join('\n'))).toBe('none')
  })

  it('breakpoints are 1200, 900 and 700', () => {
    const breakpoints = [...loadCss().matchAll(/@media\s*\(\s*max-width\s*:\s*(\d+)px\s*\)/g)].map(
      (match) => match[1],
    )
    expect(breakpoints).toEqual(['1200', '900', '700'])
  })
})
