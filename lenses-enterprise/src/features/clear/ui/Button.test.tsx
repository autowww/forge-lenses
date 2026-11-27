import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from './Button'

describe('Button', () => {
  it('test_a_pointer_press_focuses_the_button', () => {
    render(<Button>Open</Button>)
    const button = screen.getByRole('button', { name: 'Open' })
    document.body.focus()
    fireEvent.pointerDown(button)
    expect(document.activeElement).toBe(button)
  })

  it('test_a_disabled_button_does_not_take_focus', () => {
    render(<Button disabledReason="Sign in to continue.">Open</Button>)
    const button = screen.getByRole('button', { name: 'Open' })
    document.body.focus()
    fireEvent.pointerDown(button)
    expect(document.activeElement).not.toBe(button)
  })
})
