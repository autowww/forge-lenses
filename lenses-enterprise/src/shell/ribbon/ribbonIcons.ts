/** Pack glyph tokens — aligned with locked-design `prototype/app.js` iconGlyphs. */
export type RibbonIconToken =
  | 'home'
  | 'calendar'
  | 'clipboard'
  | 'board'
  | 'timeline'
  | 'grid'
  | 'tree'
  | 'roadmap'
  | 'folder'
  | 'project'
  | 'chart'
  | 'strategy'
  | 'note'
  | 'book'
  | 'evidence'
  | 'decision'
  | 'agent'
  | 'readiness'
  | 'blueprint'
  | 'lab'
  | 'globe'
  | 'preview'
  | 'copy'
  | 'pipeline'
  | 'environment'
  | 'document'
  | 'refresh'
  | 'search'
  | 'filter'
  | 'compare'
  | 'open'
  | 'download'
  | 'upload'
  | 'plus'
  | 'sparkle'
  | 'copilot'
  | 'story'
  | 'source'
  | 'plan'
  | 'matrix'

const GLYPHS: Record<RibbonIconToken, string> = {
  home: '⌂',
  calendar: '▣',
  clipboard: '▤',
  board: '▦',
  timeline: '↝',
  grid: '▦',
  tree: '⌘',
  roadmap: '⇢',
  folder: '▱',
  project: '◇',
  chart: '↗',
  strategy: '◆',
  note: '▧',
  book: '▥',
  evidence: '⬡',
  decision: '◇',
  agent: '✣',
  readiness: '✓',
  blueprint: '⬙',
  lab: '◈',
  globe: '◎',
  preview: '◫',
  copy: '⧉',
  pipeline: '⇶',
  environment: '⌬',
  document: '▤',
  refresh: '↻',
  search: '⌕',
  filter: '▽',
  compare: '⇄',
  open: '↗',
  download: '⇩',
  upload: '⇧',
  plus: '+',
  sparkle: '✦',
  copilot: '✦',
  story: '≋',
  source: '⌁',
  plan: '☷',
  matrix: '▦',
}

export function ribbonIconGlyph(token?: RibbonIconToken): string {
  if (!token) return '•'
  return GLYPHS[token] ?? '•'
}
