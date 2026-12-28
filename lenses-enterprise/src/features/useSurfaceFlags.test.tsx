import { StrictMode } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SURFACE_STORAGE_KEY } from './surfaceCatalog'
import { useSurfaceFlags } from './useSurfaceFlags'

function Probe() {
  const { isEnabled, setEnabled } = useSurfaceFlags()
  const on = isEnabled('websites')
  return (
    <button type="button" onClick={() => setEnabled('websites', !on)}>
      {on ? 'on' : 'off'}
    </button>
  )
}

describe('useSurfaceFlags', () => {
  beforeEach(() => {
    localStorage.removeItem(SURFACE_STORAGE_KEY)
  })

  it('paints once when storage is empty (no maximum update depth)', () => {
    render(
      <StrictMode>
        <Probe />
      </StrictMode>,
    )
    expect(screen.getByRole('button').textContent).toBe('off')
  })

  it('applies a stored flag and toggles it once', () => {
    localStorage.setItem(SURFACE_STORAGE_KEY, JSON.stringify({ websites: true }))
    render(
      <StrictMode>
        <Probe />
      </StrictMode>,
    )
    expect(screen.getByRole('button').textContent).toBe('on')
    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByRole('button').textContent).toBe('off')
  })
})
