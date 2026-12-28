import { describe, expect, it } from 'vitest'
import { pickStudioShell } from './pickStudioShell'

const flags = [false, true] as const

describe('pickStudioShell', () => {
  it('minimal studio always keeps the legacy header', () => {
    for (const clear of flags) {
      for (const ribbon of flags) {
        for (const square of flags) {
          expect(pickStudioShell({ clear, ribbon, square, minimal: true })).toBe('legacy')
        }
      }
    }
  })

  it('clear wins over ribbon and square', () => {
    for (const ribbon of flags) {
      for (const square of flags) {
        expect(pickStudioShell({ clear: true, ribbon, square, minimal: false })).toBe('clear')
      }
    }
  })

  it('ribbon with square picks v3, ribbon alone picks v2, nothing picks legacy', () => {
    expect(pickStudioShell({ clear: false, ribbon: true, square: true, minimal: false })).toBe('v3')
    expect(pickStudioShell({ clear: false, ribbon: true, square: false, minimal: false })).toBe('v2')
    expect(pickStudioShell({ clear: false, ribbon: false, square: false, minimal: false })).toBe('legacy')
  })

  it('square without ribbon is legacy', () => {
    expect(pickStudioShell({ clear: false, ribbon: false, square: true, minimal: false })).toBe('legacy')
  })
})
