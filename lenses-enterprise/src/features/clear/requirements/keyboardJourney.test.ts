import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const specPath = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../e2e/clear-ui/keyboard.browser.spec.ts',
)

describe('keyboard journey', () => {
  it('test_the_keyboard_journey_uses_only_the_keyboard', () => {
    const source = readFileSync(specPath, 'utf-8')
    expect(source).toContain('M-S01 a keyboard user opens the list and a requirement')
    expect(source).toContain("gotoStudio(page, '/requirements')")
    expect(source).toContain("keyboard.press('Tab')")
    expect(source).toContain("keyboard.press('Enter')")
    expect(source).toContain('List')
    expect(source).toContain('Capture the onboarding outcome')
    expect(source).toContain('dialog')
    expect(source).not.toContain('click(')
    expect(source).not.toContain('page.mouse')
  })
})
