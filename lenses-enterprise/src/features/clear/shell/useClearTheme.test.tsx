import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CLEAR_THEME_STORAGE_KEY, useClearTheme } from './useClearTheme'

function ThemeProbe() {
  const { theme, toggleTheme } = useClearTheme()
  return (
    <button type="button" onClick={toggleTheme}>
      {theme}
    </button>
  )
}

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }))
}

beforeEach(() => {
  localStorage.removeItem(CLEAR_THEME_STORAGE_KEY)
  stubMatchMedia(false)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.removeItem(CLEAR_THEME_STORAGE_KEY)
})

describe('useClearTheme', () => {
  it('a stored light or dark value wins over the system preference', () => {
    localStorage.setItem(CLEAR_THEME_STORAGE_KEY, 'light')
    stubMatchMedia(true)
    const light = render(<ThemeProbe />)
    expect(screen.getByRole('button')).toHaveTextContent('light')
    light.unmount()

    localStorage.setItem(CLEAR_THEME_STORAGE_KEY, 'dark')
    stubMatchMedia(false)
    render(<ThemeProbe />)
    expect(screen.getByRole('button')).toHaveTextContent('dark')
  })

  it('without a stored value the system preference decides', () => {
    stubMatchMedia(true)
    const dark = render(<ThemeProbe />)
    expect(screen.getByRole('button')).toHaveTextContent('dark')
    dark.unmount()

    stubMatchMedia(false)
    render(<ThemeProbe />)
    expect(screen.getByRole('button')).toHaveTextContent('light')
  })

  it('an unknown stored value is ignored', () => {
    localStorage.setItem(CLEAR_THEME_STORAGE_KEY, 'sepia')
    stubMatchMedia(true)
    render(<ThemeProbe />)
    expect(screen.getByRole('button')).toHaveTextContent('dark')
  })

  it('toggle flips the theme and stores it', () => {
    render(<ThemeProbe />)
    const button = screen.getByRole('button')
    expect(button).toHaveTextContent('light')
    fireEvent.click(button)
    expect(button).toHaveTextContent('dark')
    expect(localStorage.getItem(CLEAR_THEME_STORAGE_KEY)).toBe('dark')
    fireEvent.click(button)
    expect(button).toHaveTextContent('light')
    expect(localStorage.getItem(CLEAR_THEME_STORAGE_KEY)).toBe('light')
  })

  it('nothing is written until the first toggle', () => {
    stubMatchMedia(true)
    render(<ThemeProbe />)
    expect(localStorage.getItem(CLEAR_THEME_STORAGE_KEY)).toBeNull()
  })

  it('a throwing storage still yields a theme and still toggles', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('get denied')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('set denied')
    })
    render(<ThemeProbe />)
    const button = screen.getByRole('button')
    expect(button).toHaveTextContent('light')
    expect(() => fireEvent.click(button)).not.toThrow()
    expect(button).toHaveTextContent('dark')
  })

  it('a missing matchMedia gives light', () => {
    vi.stubGlobal('matchMedia', undefined)
    render(<ThemeProbe />)
    expect(screen.getByRole('button')).toHaveTextContent('light')
  })
})
