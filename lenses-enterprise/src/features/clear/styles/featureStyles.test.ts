import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Rules every stylesheet in this directory must meet, so that a new feature stylesheet
// is checked without anyone having to remember to add a test for it.

const stylesDir = dirname(fileURLToPath(import.meta.url))
const TOKEN_SHEET = 'clear-ui.css'
const MAX_LINES = 700

const sheetNames = readdirSync(stylesDir)
  .filter((name) => name.endsWith('.css'))
  .sort()

function readSheet(name: string): string {
  return readFileSync(join(stylesDir, name), 'utf-8')
}

function withoutComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

function splitAtTopLevelCommas(text: string): string[] {
  const parts: string[] = []
  let depth = 0
  let current = ''
  for (const ch of text) {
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

const KEYFRAME_STEP = /^(from|to|\d+(\.\d+)?%)$/

// Every selector of every style rule. At-rule preludes and keyframe steps are left out.
function selectorsOf(css: string): string[] {
  const selectors: string[] = []
  for (const match of withoutComments(css).matchAll(/([^{}]+)\{/g)) {
    const prelude = match[1].trim()
    if (prelude.startsWith('@')) continue
    const parts = splitAtTopLevelCommas(prelude)
    if (parts.every((part) => KEYFRAME_STEP.test(part))) continue
    selectors.push(...parts)
  }
  return selectors
}

// Custom properties a stylesheet declares. The name must start a declaration: the `--waiting`
// inside a class such as `.lc-item--waiting::before` is part of a selector, not a property.
function declaredProperties(css: string): string[] {
  return [...css.matchAll(/(?<![\w-])(--[A-Za-z0-9_-]+)\s*:/g)].map((match) => match[1])
}

describe('the readers used by these checks', () => {
  it('reads declared custom properties and not modifier classes followed by a pseudo-element', () => {
    const css = `
      .lc-item--waiting::before { background: var(--lc-accent); }
      .lc-item--done:hover { --lc-local: 1px; color: red;--lc-tight:2px }
    `
    expect(declaredProperties(css)).toEqual(['--lc-local', '--lc-tight'])
  })


  it('reads plain, grouped, nested and functional selectors and skips keyframe steps', () => {
    const css = `
      /* .ignored { } */
      .lc-a, .lc-b:hover { color: red; }
      @media (max-width: 700px) { .lc-c :is(.lc-d, .lc-e) { color: red; } }
      @keyframes lc-spin { from { opacity: 0; } 50.5% { opacity: 1; } to { opacity: 1; } }
      body { margin: 0; }
    `
    expect(selectorsOf(css)).toEqual(['.lc-a', '.lc-b:hover', '.lc-c :is(.lc-d, .lc-e)', 'body'])
  })
})

describe.each(sheetNames)('%s', (name) => {
  it('scopes every selector to an lc class', () => {
    const selectors = selectorsOf(readSheet(name))
    expect(selectors.length).toBeGreaterThan(0)
    const unscoped = selectors.filter((selector) => !selector.includes('.lc-'))
    expect(unscoped).toEqual([])
  })

  it('starts no selector at the document', () => {
    const fromDocument = selectorsOf(readSheet(name)).filter((selector) =>
      /^(:root\b|html\b|body\b|\*)/.test(selector),
    )
    expect(fromDocument).toEqual([])
  })

  it('uses only lc custom properties and lc keyframes', () => {
    const css = withoutComments(readSheet(name))
    const properties = [
      ...declaredProperties(css),
      ...[...css.matchAll(/var\(\s*(--[A-Za-z0-9_-]+)/g)].map((match) => match[1]),
    ]
    const keyframes = [...css.matchAll(/@keyframes\s+([A-Za-z0-9_-]+)/g)].map((match) => match[1])
    expect(properties.filter((property) => !property.startsWith('--lc-'))).toEqual([])
    expect(keyframes.filter((keyframe) => !keyframe.startsWith('lc-'))).toEqual([])
  })

  it('stays within the file size limit', () => {
    expect(readSheet(name).split('\n').length).toBeLessThanOrEqual(MAX_LINES)
  })
})

const featureSheets = sheetNames.filter((name) => name !== TOKEN_SHEET)

describe('feature stylesheets', () => {
  it('the token stylesheet is present', () => {
    expect(sheetNames).toContain(TOKEN_SHEET)
  })

  // Colours are declared once, in the token stylesheet, so both themes stay complete.
  it.each(featureSheets)('%s takes its colours from the tokens', (name) => {
    const css = withoutComments(readSheet(name))
    const literals = [...css.matchAll(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/g)].map((match) => match[0])
    expect(literals).toEqual([])
  })

  it.each(featureSheets)('%s declares no tokens of its own', (name) => {
    expect(declaredProperties(withoutComments(readSheet(name)))).toEqual([])
  })
})
