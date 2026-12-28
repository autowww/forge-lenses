import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const cssPath = join(dirname(fileURLToPath(import.meta.url)), 'clear-ui.css')

const LIGHT_TOKENS: ReadonlyArray<readonly [string, string]> = [
  ['--lc-bg', '#f8fafc'],
  ['--lc-surface', '#ffffff'],
  ['--lc-text', '#0b1220'],
  ['--lc-muted', '#526173'],
  ['--lc-accent', '#a34c0a'],
  ['--lc-border', '#dce2e8'],
]

const DARK_TOKENS: ReadonlyArray<readonly [string, string]> = [
  ['--lc-bg', '#070b12'],
  ['--lc-surface', '#111827'],
  ['--lc-text', '#f8fafc'],
  ['--lc-muted', '#b6c0cf'],
  ['--lc-accent', '#fbbf24'],
  ['--lc-border', '#303d50'],
]

const LAYOUT: ReadonlyArray<readonly [string, string]> = [
  ['--lc-sidebar-width', '184px'],
  ['--lc-topbar-height', '56px'],
  ['--lc-space-1', '4px'],
  ['--lc-space-2', '8px'],
  ['--lc-space-3', '12px'],
  ['--lc-space-4', '16px'],
  ['--lc-space-5', '20px'],
  ['--lc-space-6', '24px'],
  ['--lc-space-7', '32px'],
  ['--lc-space-8', '40px'],
]

type StyleRule = { selector: string; body: string }
type Frame = { kind: 'root' | 'at' | 'keyframes' | 'block'; bodyStart: number; selector?: string }

function loadCss(): string {
  return readFileSync(cssPath, 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '')
}

function styleRules(css: string): StyleRule[] {
  const rules: StyleRule[] = []
  const stack: Frame[] = [{ kind: 'root', bodyStart: 0 }]
  let i = 0
  while (i < css.length) {
    while (i < css.length && /\s/.test(css.charAt(i))) i += 1
    if (i >= css.length) break
    if (css.charAt(i) === '}') {
      const frame = stack.pop()
      if (frame?.kind === 'block' && frame.selector) {
        rules.push({ selector: frame.selector, body: css.slice(frame.bodyStart, i) })
      }
      i += 1
      continue
    }
    const start = i
    while (i < css.length && css.charAt(i) !== '{' && css.charAt(i) !== '}') i += 1
    const prelude = css.slice(start, i).trim()
    if (css.charAt(i) !== '{') continue
    i += 1
    const parent = stack[stack.length - 1]?.kind
    if (parent === 'keyframes') {
      stack.push({ kind: 'block', bodyStart: i })
      continue
    }
    if (/^@keyframes\b/i.test(prelude)) {
      stack.push({ kind: 'keyframes', bodyStart: i })
      continue
    }
    if (prelude.startsWith('@')) {
      stack.push({ kind: 'at', bodyStart: i })
      continue
    }
    stack.push({ kind: 'block', bodyStart: i, selector: prelude })
  }
  return rules
}

// Splits a selector list at its top-level commas; commas inside `:where(…)` or `:is(…)` stay.
function selectorParts(selector: string): string[] {
  const parts: string[] = []
  let depth = 0
  let current = ''
  for (const ch of selector) {
    if (ch === '(') depth += 1
    if (ch === ')' && depth > 0) depth -= 1
    if (ch === ',' && depth === 0) {
      parts.push(current)
      current = ''
      continue
    }
    current += ch
  }
  parts.push(current)
  return parts.map((part) => part.trim()).filter((part) => part.length > 0)
}

function customProps(body: string): Map<string, string> {
  const props = new Map<string, string>()
  let current = ''
  let depth = 0
  const store = (raw: string) => {
    const text = raw.trim()
    if (!text.startsWith('--')) return
    const colon = text.indexOf(':')
    if (colon === -1) return
    props.set(text.slice(0, colon).trim(), text.slice(colon + 1).trim())
  }
  for (const ch of body) {
    if (ch === '(') depth += 1
    else if (ch === ')' && depth > 0) depth -= 1
    else if (ch === ';' && depth === 0) {
      store(current)
      current = ''
      continue
    }
    current += ch
  }
  store(current)
  return props
}

function norm(value: string | undefined): string {
  return (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
}

function propsMatching(rules: StyleRule[], match: (selector: string) => boolean): Map<string, string> {
  const merged = new Map<string, string>()
  for (const rule of rules) {
    if (!match(rule.selector)) continue
    for (const [name, value] of customProps(rule.body)) merged.set(name, value)
  }
  return merged
}

function expectTokens(props: Map<string, string>, table: ReadonlyArray<readonly [string, string]>) {
  for (const [name, expected] of table) expect(norm(props.get(name))).toBe(expected)
}

// WCAG 2 relative luminance for an sRGB hex colour read from the stylesheet.
function srgbChannel(byte: number): number {
  const s = byte / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

function relativeLuminance(color: string): number {
  const hex = color.trim().replace(/^#/, '')
  const expanded = hex.length === 3 ? [...hex].map((digit) => digit + digit).join('') : hex
  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) throw new Error(`expected a hex colour, got ${color}`)
  const [r, g, b] = [0, 2, 4].map((start) => srgbChannel(Number.parseInt(expanded.slice(start, start + 2), 16)))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrastRatio(foreground: string, background: string): number {
  const fg = relativeLuminance(foreground)
  const bg = relativeLuminance(background)
  const lighter = Math.max(fg, bg)
  const darker = Math.min(fg, bg)
  return (lighter + 0.05) / (darker + 0.05)
}

describe('clear-ui.css', () => {
  it('every selector is scoped to an lc class', () => {
    const parts = styleRules(loadCss()).flatMap((rule) => selectorParts(rule.selector))
    expect(parts.length).toBeGreaterThan(0)
    for (const part of parts) expect(part).toContain('.lc-')
  })

  it('no global selector starts a rule', () => {
    const globalStart = /^(?::root\b|html\b|body\b|\*)/
    const parts = styleRules(loadCss()).flatMap((rule) => selectorParts(rule.selector))
    for (const part of parts) expect(part).not.toMatch(globalStart)
  })

  it('every custom property is in the lc namespace', () => {
    const css = loadCss()
    expect(css).not.toContain('--le-')
    // A name counts as declared only where it starts a declaration, so the `--quiet` in a
    // selector such as `.lc-button--quiet:hover` is not mistaken for a property.
    const declared = [...css.matchAll(/(?<![\w-])(--[A-Za-z0-9_-]+)\s*:/g)]
    const referenced = [...css.matchAll(/var\(\s*(--[A-Za-z0-9_-]+)/g)]
    expect(declared.length).toBeGreaterThan(0)
    expect(referenced.length).toBeGreaterThan(0)
    for (const match of declared) expect(match[1].startsWith('--lc-')).toBe(true)
    for (const match of referenced) expect(match[1].startsWith('--lc-')).toBe(true)
  })

  it('light tokens match the locked table', () => {
    const props = propsMatching(styleRules(loadCss()), (selector) => selector.trim() === '.lc-root')
    expectTokens(props, LIGHT_TOKENS)
  })

  it('dark tokens match the locked table', () => {
    const props = propsMatching(styleRules(loadCss()), (selector) =>
      /^\.lc-root\[data-lc-theme=(['"])dark\1\]$/.test(selector.replace(/\s+/g, '')),
    )
    expectTokens(props, DARK_TOKENS)
  })

  it('layout constants are declared', () => {
    const props = propsMatching(styleRules(loadCss()), (selector) => selector.trim() === '.lc-root')
    expectTokens(props, LAYOUT)
  })

  // The shared site theme has `h1, h2, … { color: … }` from a palette that is always light, which
  // left headings dark on dark in the dark theme. `:where` keeps this rule at the weight of one
  // class: above the theme's element rule, and no heavier than a component class.
  it('headings inside the clear root take the colour of the text around them', () => {
    const rule = styleRules(loadCss()).find(
      (candidate) =>
        candidate.selector.replace(/\s+/g, ' ') === '.lc-root :where(h1, h2, h3, h4, h5, h6)',
    )
    expect(rule).toBeDefined()
    expect(norm(rule?.body)).toContain('color: inherit')
  })

  // The site theme sets a fixed colour on a, a:hover, strong, and code. `:where` keeps these
  // rules at the weight of one class so a component class still wins.
  it('test_links_strong_and_code_follow_the_clear_palette', () => {
    const rules = styleRules(loadCss())
    const expectBody = (selector: string, properties: readonly string[]) => {
      const rule = rules.find((candidate) => candidate.selector.replace(/\s+/g, ' ') === selector)
      expect(rule).toBeDefined()
      const body = norm(rule?.body)
      for (const property of properties) expect(body).toContain(property)
    }
    expectBody('.lc-root :where(a)', ['color: inherit'])
    expectBody('.lc-root :where(a:hover)', ['color: inherit'])
    expectBody('.lc-root :where(strong)', ['color: inherit'])
    expectBody('.lc-root :where(code)', ['color: inherit', 'background: transparent'])
  })

  it('test_muted_text_meets_contrast_on_both_themes', () => {
    const rules = styleRules(loadCss())
    const themes: ReadonlyArray<(selector: string) => boolean> = [
      (selector) => selector.trim() === '.lc-root',
      (selector) => /^\.lc-root\[data-lc-theme=(['"])dark\1\]$/.test(selector.replace(/\s+/g, '')),
    ]
    for (const match of themes) {
      const props = propsMatching(rules, match)
      const muted = props.get('--lc-muted')
      const surface = props.get('--lc-surface')
      const text = props.get('--lc-text')
      const bg = props.get('--lc-bg')
      expect(muted).toMatch(/^#/)
      expect(surface).toMatch(/^#/)
      expect(text).toMatch(/^#/)
      expect(bg).toMatch(/^#/)
      expect(contrastRatio(muted ?? '', surface ?? '')).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(text ?? '', bg ?? '')).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('a selector list is split at its top-level commas only', () => {
    expect(selectorParts('.lc-a, .lc-b :where(h1, h2), .lc-c')).toEqual([
      '.lc-a',
      '.lc-b :where(h1, h2)',
      '.lc-c',
    ])
  })

  it('keyframes are namespaced', () => {
    const names = [...loadCss().matchAll(/@keyframes\s+([A-Za-z0-9_-]+)/g)].map((match) => match[1])
    expect(names.length).toBeGreaterThan(0)
    for (const name of names) expect(name.startsWith('lc-')).toBe(true)
  })

  it('reduced motion is honoured', () => {
    expect(loadCss()).toMatch(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/)
  })
})
