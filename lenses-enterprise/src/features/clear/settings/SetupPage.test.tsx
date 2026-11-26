import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SetupPage } from './SetupPage'

describe('SetupPage', () => {
  it('has one h1 and a link that leaves the application', () => {
    render(<SetupPage />)
    const headings = screen.getAllByRole('heading', { level: 1 })
    expect(headings).toHaveLength(1)
    expect(headings[0]).toHaveTextContent(/^Setup$/)
    const link = screen.getByRole('link', { name: 'Open setup wizards' })
    expect(link.tagName).toBe('A')
    expect(link).toHaveAttribute('href', '/wizards')
    expect(link).toHaveAttribute('target', '_top')
    expect(link).toHaveClass('lc-button', 'lc-button--primary')
  })
})
