import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Splash } from './Splash'

const props = {
  step: 'parse' as const,
  elapsedSec: 0,
  scanTimeoutSec: 180,
  error: null,
  onRetry: () => {},
}

describe('Splash', () => {
  it('test_a_hidden_splash_does_not_add_a_page_heading', () => {
    const { container } = render(<Splash {...props} hidden />)
    expect(container.querySelectorAll('h1')).toHaveLength(0)
    expect(screen.getByText('Studio').tagName).toBe('P')
  })

  it('test_a_visible_splash_names_studio_once', () => {
    const { container } = render(<Splash {...props} hidden={false} />)
    expect(container.querySelectorAll('h1')).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: 'Studio' })).toBeTruthy()
  })
})
