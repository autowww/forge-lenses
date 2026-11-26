(() => {
  'use strict'

  const storage = (() => {
    try {
      const probe = '__forge_lenses_storage_probe__'
      window.localStorage.setItem(probe, '1')
      window.localStorage.removeItem(probe)
      return window.localStorage
    } catch {
      const memory = new Map()
      return {
        getItem: (key) => memory.has(key) ? memory.get(key) : null,
        setItem: (key, value) => memory.set(key, String(value)),
        removeItem: (key) => memory.delete(key)
      }
    }
  })()

  const iconGlyphs = {
    home: '⌂', refresh: '↻', scan: '◎', calendar: '▣', warning: '!', project: '◇', search: '⌕', chart: '↗',
    export: '⇩', ask: '✦', scope: '◉', plan: '☷', story: '≋', source: '⌁', readiness: '✓', board: '▦',
    timeline: '↝', matrix: '▦', tree: '⌘', roadmap: '⇢', compare: '⇄', plus: '+', open: '↗', favorite: '☆',
    dashboard: '▤', strategy: '◆', note: '▧', evidence: '⬡', book: '▥', decision: '◇', agent: '✣', blueprint: '⬙',
    lab: '◈', globe: '◎', preview: '◫', copy: '⧉', folder: '▱', post: '¶', pipeline: '⇶', environment: '⌬',
    document: '▤', panel: '▯', density: '≡', table: '▦', cards: '▥', fit: '↔', fullscreen: '⛶', reset: '↶',
    accessibility: '◉', keyboard: '⌨', health: '♥', diagnostics: '⌁', info: 'i', model: '◌', save: '✓', test: '▷',
    server: '▰', upload: '⇧', trash: '×', more: '•••', filter: '▽', thread: '☰', citations: '⌘'
  }

  const sections = [
    { id: 'home', label: 'Home', route: 'home' },
    { id: 'work', label: 'Work', route: 'work-plan' },
    { id: 'projects', label: 'Projects', route: 'projects' },
    { id: 'knowledge', label: 'Knowledge', route: 'tutorials' },
    { id: 'publish', label: 'Publish', route: 'sites' }
  ]

  const routes = {
    home: { section: 'home', ribbon: 'home', title: 'Workspace overview', eyebrow: 'Home', outcome: 'Know whether the workspace is healthy, what needs attention, and where to go next.', scope: 'Forge SDLC', freshness: 'Scanned 12 min ago', state: '3 need attention' },
    'work-plan': { section: 'work', ribbon: 'work', title: 'Plan summary', eyebrow: 'Work', outcome: 'Assess milestones, blockers, ownership, and dependencies for the active backlog.', scope: 'Apollo / Q3 modernization', freshness: 'Scanned 12 min ago', state: 'Partial evidence' },
    'work-boards': { section: 'work', ribbon: 'work', title: 'Boards', eyebrow: 'Work', outcome: 'Open an execution board or create one for the active scope.', scope: 'Apollo / Q3 modernization', freshness: 'Scanned 12 min ago', state: 'No boards' },
    'work-timeline': { section: 'work', ribbon: 'work', title: 'Timeline', eyebrow: 'Work', outcome: 'Understand delivery sequence, milestone completion, and schedule risk.', scope: 'Apollo / Q3 modernization', freshness: 'Updated 12 min ago', state: '2 milestones at risk' },
    'work-matrix': { section: 'work', ribbon: 'work', title: 'Roadmap matrix', eyebrow: 'Work', outcome: 'Compare stories and milestones across horizons without losing labels or context.', scope: 'Apollo / Q3 modernization', freshness: 'Updated 12 min ago', state: '59 mapped items' },
    projects: { section: 'projects', ribbon: 'projects', title: 'Projects', eyebrow: 'Projects', outcome: 'Find a project, understand portfolio state, and explicitly set the active scope.', scope: '41 repositories', freshness: 'Scanned 12 min ago', state: '8 need attention' },
    search: { section: null, ribbon: 'search', title: 'Search', eyebrow: 'Workspace search', outcome: 'Find artifacts, inspect context, and act on the result set.', scope: 'All repositories', freshness: 'Index 12 min old', state: '4,582,859 items indexed' },
    copilot: { section: null, ribbon: 'copilot', title: 'Lenses Copilot', eyebrow: 'Grounded assistance', outcome: 'Work through long-form questions with explicit sources, provider state, and reviewable output.', scope: 'Current page + 3 sources', freshness: 'Provider ready', state: 'Grounded mode' },
    'ai-setup': { section: null, ribbon: 'ai-setup', title: 'AI Setup', eyebrow: 'File / Setup', outcome: 'Connect local model sources, discover models, and safely configure task routing.', scope: 'This machine', freshness: 'Last tested 8 min ago', state: '1 unsaved change' },
    fleet: { section: null, ribbon: 'fleet', title: 'Forge Fleet', eyebrow: 'File / Setup', outcome: 'Configure governed runner endpoints and verify their health.', scope: '3 configured servers', freshness: 'Probed 4 min ago', state: '1 degraded' },
    evidence: { section: 'knowledge', ribbon: 'knowledge', title: 'Evidence registry', eyebrow: 'Knowledge / Evidence', outcome: 'Assess evidence coverage, trace proof to sources, and identify gaps.', scope: 'Methodology evidence', freshness: 'Scanned 12 min ago', state: '11 gaps' },
    tutorials: { section: 'knowledge', ribbon: 'knowledge', title: 'Tutorials and handbooks', eyebrow: 'Knowledge / Learn', outcome: 'Start with a curated path or find product reference by role and task.', scope: 'Operator learning', freshness: 'Content current', state: '18 guides' },
    sites: { section: 'publish', ribbon: 'publish', title: 'Sites', eyebrow: 'Publish', outcome: 'Check readiness and freshness before previewing or sharing generated sites.', scope: '15 generated sites', freshness: 'Built 18 min ago', state: '3 need attention' },
    'doc-management': { section: 'publish', ribbon: 'publish', title: 'Doc management', eyebrow: 'Publish / Documents', outcome: 'Govern hydration sessions from intake through review and promotion.', scope: '6 active sessions', freshness: 'Updated 7 min ago', state: '2 blocked' },
    'ux-insights': { section: null, ribbon: 'diagnostics', title: 'UX diagnostics', eyebrow: 'Help / Diagnostics', outcome: 'Inspect session evidence, navigation quality, state handling, and capture health.', scope: 'Current Studio session', freshness: 'Captured 3 min ago', state: '4 findings' }
  }

  const ribbonDefinitions = {
    home: [
      { label: 'Workspace', priority: 'high', commands: [cmd('Rescan', 'scan', null, 'rescan', true), cmd('Refresh data', 'refresh', null, 'refresh')] },
      { label: 'Attention', priority: 'high', commands: [cmd('Today', 'calendar', 'work-plan'), cmd('Needs attention', 'warning', 'home', 'attention')] },
      { label: 'Navigate', priority: 'medium', commands: [cmd('Projects', 'project', 'projects'), cmd('Search', 'search', 'search')] },
      { label: 'Reports', priority: 'low', commands: [cmd('Portfolio health', 'chart', null, 'portfolio'), cmd('Activity', 'timeline', null, 'activity'), cmd('Export snapshot', 'export', null, 'export')] },
      { label: 'Assist', priority: 'high', commands: [cmd('Ask workspace', 'ask', null, 'ask-workspace'), cmd('Open Copilot', 'ask', null, 'toggle-copilot')] }
    ],
    work: [
      { label: 'Scope', priority: 'high', commands: [cmd('Project', 'scope', null, 'scope-project'), cmd('Backlog', 'plan', null, 'scope-backlog'), cmd('Refresh scope', 'refresh', null, 'refresh')] },
      { label: 'Plan', priority: 'high', commands: [cmd('Today', 'calendar', 'work-plan'), cmd('Summary', 'plan', 'work-plan'), cmd('Story', 'story', null, 'story'), cmd('Sources', 'source', null, 'sources')] },
      { label: 'Execute', priority: 'high', commands: [cmd('Boards', 'board', 'work-boards'), cmd('Timeline', 'timeline', 'work-timeline')] },
      { label: 'Analyze', priority: 'medium', commands: [cmd('Matrix', 'matrix', 'work-matrix'), cmd('WBS', 'tree', null, 'wbs'), cmd('Roadmaps', 'roadmap', null, 'roadmaps'), cmd('Compare', 'compare', null, 'compare')] },
      { label: 'Assist', priority: 'high', commands: [cmd('Ask about plan', 'ask', null, 'ask-plan'), cmd('Open Copilot', 'ask', null, 'toggle-copilot')] }
    ],
    projects: [
      { label: 'Portfolio', priority: 'high', commands: [cmd('All projects', 'project', 'projects'), cmd('Favorites', 'favorite', null, 'favorites'), cmd('Refresh', 'refresh', null, 'refresh')] },
      { label: 'Scope', priority: 'high', commands: [cmd('Set active', 'scope', null, 'set-active'), cmd('Clear scope', 'reset', null, 'clear-scope')] },
      { label: 'Explore', priority: 'medium', commands: [cmd('Dashboard', 'dashboard', null, 'project-dashboard'), cmd('Charts', 'chart', null, 'project-charts'), cmd('Strategy', 'strategy', null, 'project-strategy'), cmd('Notes', 'note', null, 'project-notes')] },
      { label: 'Analyze', priority: 'low', commands: [cmd('Compare', 'compare', null, 'compare-projects'), cmd('Evidence', 'evidence', 'evidence')] },
      { label: 'Assist', priority: 'high', commands: [cmd('Ask project', 'ask', null, 'ask-project'), cmd('Open Copilot', 'ask', null, 'toggle-copilot')] }
    ],
    knowledge: [
      { label: 'Learn', priority: 'high', commands: [cmd('Tutorials', 'book', 'tutorials'), cmd('Reference docs', 'document', null, 'reference'), cmd('Continue', 'open', null, 'continue')] },
      { label: 'Evidence', priority: 'high', commands: [cmd('Notes', 'note', null, 'notes'), cmd('Registry', 'evidence', 'evidence'), cmd('Scan evidence', 'scan', null, 'scan-evidence')] },
      { label: 'Govern', priority: 'medium', commands: [cmd('Decisions', 'decision', null, 'decisions'), cmd('AI agents', 'agent', null, 'agents'), cmd('Readiness', 'readiness', null, 'readiness')] },
      { label: 'Build & Labs', priority: 'low', commands: [cmd('Blueprints', 'blueprint', null, 'blueprints'), cmd('Foundry', 'lab', null, 'foundry')] },
      { label: 'Assist', priority: 'high', commands: [cmd('Ask with evidence', 'ask', null, 'ask-evidence'), cmd('Open Copilot', 'ask', null, 'toggle-copilot')] }
    ],
    publish: [
      { label: 'Sites', priority: 'high', commands: [cmd('All sites', 'globe', 'sites'), cmd('Browse', 'open', null, 'browse-site'), cmd('Refresh outputs', 'refresh', null, 'refresh')] },
      { label: 'Preview', priority: 'high', commands: [cmd('Open preview', 'preview', null, 'preview-site'), cmd('Copy URL', 'copy', null, 'copy-url'), cmd('Output folder', 'folder', null, 'output-folder')] },
      { label: 'Stories', priority: 'medium', commands: [cmd('All posts', 'post', null, 'posts'), cmd('Draft release note', 'ask', null, 'draft-release')] },
      { label: 'Delivery', priority: 'low', commands: [cmd('Pipeline', 'pipeline', null, 'pipeline'), cmd('Environments', 'environment', null, 'environments')] },
      { label: 'Documents', priority: 'high', commands: [cmd('Doc management', 'document', 'doc-management'), cmd('New session', 'plus', null, 'new-session')] },
      { label: 'Assist', priority: 'high', commands: [cmd('Draft from selection', 'ask', null, 'draft-selection'), cmd('Open Copilot', 'ask', null, 'toggle-copilot')] }
    ],
    view: [
      { label: 'Panes', priority: 'high', commands: [cmd('Navigation', 'panel', null, 'toggle-nav'), cmd('Details', 'panel', null, 'show-details'), cmd('Copilot', 'ask', null, 'toggle-copilot')] },
      { label: 'Density', priority: 'high', commands: [cmd('Comfortable', 'density', null, 'density-comfortable'), cmd('Compact', 'density', null, 'density-compact')] },
      { label: 'Collection', priority: 'medium', commands: [cmd('Table', 'table', null, 'view-table'), cmd('Cards', 'cards', null, 'view-cards'), cmd('Group by status', 'filter', null, 'group-status')] },
      { label: 'Canvas', priority: 'medium', commands: [cmd('Fit width', 'fit', null, 'fit-width'), cmd('Full screen', 'fullscreen', null, 'fullscreen'), cmd('Reset layout', 'reset', null, 'reset-layout')] },
      { label: 'Accessibility', priority: 'low', commands: [cmd('Reduce motion', 'accessibility', null, 'reduce-motion')] }
    ],
    help: [
      { label: 'Learn', priority: 'high', commands: [cmd('Tutorials', 'book', 'tutorials'), cmd('Shortcuts', 'keyboard', null, 'shortcuts'), cmd('Reference docs', 'document', null, 'reference')] },
      { label: 'Health', priority: 'high', commands: [cmd('Workspace health', 'health', null, 'health'), cmd('Connector status', 'source', null, 'connectors'), cmd('Docs health', 'document', null, 'docs-health')] },
      { label: 'Diagnostics', priority: 'medium', commands: [cmd('UX diagnostics', 'diagnostics', 'ux-insights'), cmd('Agent runtime', 'agent', null, 'agent-runtime'), cmd('Support bundle', 'copy', null, 'copy-support')] },
      { label: 'About', priority: 'low', commands: [cmd('Version', 'info', null, 'version'), cmd('Release notes', 'document', null, 'release-notes'), cmd('Licenses', 'document', null, 'licenses')] }
    ],
    search: [
      { label: 'Scope', priority: 'high', commands: [cmd('Workspace', 'scope', null, 'search-scope'), cmd('Artifact type', 'filter', null, 'search-type'), cmd('Freshness', 'timeline', null, 'search-freshness')] },
      { label: 'Results', priority: 'high', commands: [cmd('Sort', 'filter', null, 'search-sort'), cmd('Snippets', 'document', null, 'toggle-snippets'), cmd('Preview', 'preview', null, 'preview-result')] },
      { label: 'Actions', priority: 'high', commands: [cmd('Copy path', 'copy', null, 'copy-path'), cmd('Containing folder', 'folder', null, 'containing-folder'), cmd('Ask results', 'ask', null, 'ask-results')] }
    ],
    copilot: [
      { label: 'Thread', priority: 'high', commands: [cmd('New thread', 'plus', null, 'new-thread'), cmd('Search threads', 'search', null, 'search-threads'), cmd('Export', 'export', null, 'export-thread')] },
      { label: 'Context', priority: 'high', commands: [cmd('Current page', 'document', null, 'add-page'), cmd('Selection', 'plus', null, 'add-selection'), cmd('Clear context', 'reset', null, 'clear-context')] },
      { label: 'Model', priority: 'medium', commands: [cmd('Provider & model', 'model', null, 'provider-model'), cmd('Grounding', 'evidence', null, 'grounding')] },
      { label: 'Review', priority: 'medium', commands: [cmd('Citations', 'citations', null, 'citations'), cmd('Copy response', 'copy', null, 'copy-response'), cmd('Save snapshot', 'save', null, 'save-snapshot')] }
    ],
    'ai-setup': [
      { label: 'Sources', priority: 'high', commands: [cmd('Add source', 'plus', null, 'add-source'), cmd('Enable / disable', 'source', null, 'toggle-source'), cmd('Reorder', 'roadmap', null, 'reorder-source')] },
      { label: 'Test', priority: 'high', commands: [cmd('Discover models', 'scan', null, 'discover-models'), cmd('Test connection', 'test', null, 'test-connection'), cmd('Try Chat', 'ask', 'copilot')] },
      { label: 'Routing', priority: 'medium', commands: [cmd('Defaults', 'model', null, 'setup-defaults'), cmd('Task routes', 'roadmap', null, 'setup-routing'), cmd('Overrides', 'more', null, 'setup-overrides')] },
      { label: 'Changes', priority: 'high', commands: [cmd('Save', 'save', null, 'save-setup', true), cmd('Reset', 'reset', null, 'reset-setup'), cmd('Review changes', 'compare', null, 'review-setup')] }
    ],
    fleet: [
      { label: 'Discovery', priority: 'high', commands: [cmd('Scan LAN', 'scan', null, 'scan-lan'), cmd('Add server', 'plus', null, 'add-server', true)] },
      { label: 'Health', priority: 'high', commands: [cmd('Refresh', 'refresh', null, 'refresh'), cmd('Probe selected', 'test', null, 'probe-server'), cmd('Load snapshot', 'upload', null, 'load-snapshot')] },
      { label: 'Manage', priority: 'medium', commands: [cmd('Enable / disable', 'server', null, 'toggle-server'), cmd('Priority', 'roadmap', null, 'server-priority'), cmd('Resource limits', 'more', null, 'resource-limits')] },
      { label: 'Changes', priority: 'high', commands: [cmd('Save', 'save', null, 'save-fleet', true), cmd('Reload', 'refresh', null, 'reload-fleet')] }
    ],
    diagnostics: [
      { label: 'Capture', priority: 'high', commands: [cmd('Refresh', 'refresh', null, 'refresh'), cmd('Capture bundle', 'diagnostics', null, 'capture-bundle')] },
      { label: 'Export', priority: 'medium', commands: [cmd('Copy JSON', 'copy', null, 'copy-json'), cmd('Download JSON', 'export', null, 'download-json')] },
      { label: 'View', priority: 'high', commands: [cmd('Overview', 'home', null, 'diag-overview'), cmd('Navigation', 'roadmap', null, 'diag-navigation'), cmd('State', 'source', null, 'diag-state'), cmd('Errors', 'warning', null, 'diag-errors')] },
      { label: 'Danger', priority: 'low', commands: [cmd('Clear buffer', 'trash', null, 'clear-buffer')] }
    ]
  }

  function cmd(label, icon, route, action, primary = false) {
    return { label, icon, route, action, primary }
  }

  const state = {
    route: getHashRoute(),
    ribbonMode: null,
    ribbonCollapsed: storage.getItem('forge-demo-ribbon-collapsed') === '1',
    drawer: null,
    setupTab: 'sources',
    compact: storage.getItem('forge-demo-density') === 'compact',
    selectedProject: null,
    selectedSite: null,
    paletteMode: 'find'
  }

  const els = {
    shell: document.getElementById('studioShell'),
    ribbon: document.getElementById('ribbon'),
    sectionNav: document.getElementById('sectionNav'),
    utilityNav: document.getElementById('utilityNav'),
    ribbonGroups: document.getElementById('ribbonGroups'),
    ribbonMore: document.getElementById('ribbonMore'),
    ribbonCollapse: document.getElementById('ribbonCollapse'),
    breadcrumb: document.getElementById('breadcrumb'),
    contextMeta: document.getElementById('contextMeta'),
    main: document.getElementById('main-content'),
    navPane: document.getElementById('navPane'),
    drawer: document.getElementById('auxDrawer'),
    drawerScrim: document.getElementById('drawerScrim'),
    drawerTitle: document.getElementById('drawerTitle'),
    drawerEyebrow: document.getElementById('drawerEyebrow'),
    drawerBody: document.getElementById('drawerBody'),
    copilotTrigger: document.getElementById('copilotTrigger'),
    fileMenu: document.getElementById('fileMenu'),
    sectionMenu: document.getElementById('sectionMenu'),
    overflowMenu: document.getElementById('overflowMenu'),
    mobileSectionLabel: document.getElementById('mobileSectionLabel'),
    mobileSectionTrigger: document.getElementById('mobileSectionTrigger'),
    palette: document.getElementById('commandPalette'),
    paletteInput: document.getElementById('paletteInput'),
    paletteResults: document.getElementById('paletteResults'),
    toastRegion: document.getElementById('toastRegion')
  }

  function getHashRoute() {
    const candidate = window.location.hash.replace(/^#/, '')
    return routes[candidate] ? candidate : 'home'
  }

  function icon(name) {
    return iconGlyphs[name] || '•'
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char])
  }

  function render() {
    const route = routes[state.route]
    if (!route) return
    const mode = state.ribbonMode || route.ribbon

    document.title = `${route.title} · Forge Lenses Studio prototype`
    document.body.classList.toggle('density-compact', state.compact)
    els.ribbon.classList.toggle('is-collapsed', state.ribbonCollapsed)
    els.ribbonCollapse.setAttribute('aria-expanded', String(!state.ribbonCollapsed))
    els.ribbonCollapse.title = state.ribbonCollapsed ? 'Expand ribbon' : 'Collapse ribbon'
    els.copilotTrigger.hidden = state.route === 'copilot'

    renderSectionNavigation(route, mode)
    renderRibbon(mode)
    renderContext(route)
    renderPage(state.route)
    renderMobileSectionMenu(route)

    els.mobileSectionLabel.textContent = mode === 'view' ? 'View' : mode === 'help' ? 'Help' : route.section ? sections.find((s) => s.id === route.section)?.label || route.title : route.title
    window.__prototypeReady = true
  }

  function renderSectionNavigation(route, mode) {
    els.sectionNav.innerHTML = sections.map((section) => `
      <button class="section-link" type="button" data-route="${section.route}" ${route.section === section.id && mode !== 'view' && mode !== 'help' ? 'aria-current="page"' : ''}>${section.label}</button>
    `).join('')
    els.utilityNav.innerHTML = ['view', 'help'].map((id) => `
      <button class="section-link" type="button" data-ribbon-mode="${id}" ${mode === id ? 'aria-pressed="true"' : 'aria-pressed="false"'}>${id[0].toUpperCase()}${id.slice(1)}</button>
    `).join('')
  }

  function renderRibbon(mode) {
    const groups = ribbonDefinitions[mode] || ribbonDefinitions.home
    els.ribbonGroups.innerHTML = groups.map((group) => `
      <div class="ribbon-group ${group.priority}-priority" role="toolbar" aria-label="${escapeHtml(group.label)}">
        <div class="ribbon-command-row">
          ${group.commands.map((command) => renderRibbonCommand(command)).join('')}
        </div>
        <div class="ribbon-group-label">${escapeHtml(group.label)}</div>
      </div>
    `).join('')

    const overflowCommands = groups.flatMap((group) => group.commands.map((command) => ({ ...command, group: group.label })))
    els.overflowMenu.innerHTML = overflowCommands.map((command, index) => `${index === 0 || overflowCommands[index - 1].group !== command.group ? `<div class="menu-heading">${escapeHtml(command.group)}</div>` : ''}<button role="menuitem" ${command.route ? `data-route="${command.route}"` : `data-action="${command.action || 'noop'}"`}>${icon(command.icon)} <span>${escapeHtml(command.label)}</span></button>`).join('')
  }

  function renderRibbonCommand(command) {
    const active = command.route === state.route
    const attrs = command.route ? `data-route="${command.route}"` : `data-action="${command.action || 'noop'}"`
    return `<button class="ribbon-command ${active ? 'is-active' : ''} ${command.primary ? 'is-primary' : ''}" type="button" ${attrs} title="${escapeHtml(command.label)}">
      <span class="ribbon-command-icon" aria-hidden="true">${icon(command.icon)}</span>
      <span class="ribbon-command-label">${escapeHtml(command.label)}</span>
    </button>`
  }

  function renderContext(route) {
    const sectionLabel = route.section ? sections.find((s) => s.id === route.section)?.label : route.eyebrow.split(' / ')[0]
    els.breadcrumb.innerHTML = `
      <button type="button" data-route="home">Forge Lenses</button>
      <span class="breadcrumb-sep" aria-hidden="true">/</span>
      ${sectionLabel && sectionLabel !== route.title ? `<button type="button" data-route="${route.section ? sections.find((s) => s.id === route.section).route : state.route}">${escapeHtml(sectionLabel)}</button><span class="breadcrumb-sep" aria-hidden="true">/</span>` : ''}
      <span class="breadcrumb-current" aria-current="page">${escapeHtml(route.title)}</span>
    `
    const stateClass = /attention|risk|partial|blocked|degraded|unsaved|gap/i.test(route.state) ? 'warning' : /ready|current|grounded/i.test(route.state) ? 'success' : 'info'
    els.contextMeta.innerHTML = `
      <span class="context-chip">${escapeHtml(route.scope)}</span>
      <span class="context-chip">${escapeHtml(route.freshness)}</span>
      <span class="context-chip ${stateClass}"><span class="status-dot ${stateClass === 'warning' ? 'status-warning' : stateClass === 'success' ? 'status-success' : ''}"></span>${escapeHtml(route.state)}</span>
    `
  }

  function pageHeader(route, actions = '') {
    return `<header class="page-header">
      <div class="page-header-main">
        <span class="eyebrow">${escapeHtml(route.eyebrow)}</span>
        <h1>${escapeHtml(route.title)}</h1>
        <p class="page-outcome">${escapeHtml(route.outcome)}</p>
        <div class="page-submeta">
          <span>${escapeHtml(route.scope)}</span><span class="meta-sep">•</span><span>${escapeHtml(route.freshness)}</span><span class="meta-sep">•</span><span>${escapeHtml(route.state)}</span>
        </div>
      </div>
      ${actions ? `<div class="page-actions">${actions}</div>` : ''}
    </header>`
  }

  function kpi(label, value, trend, tone = '') {
    return `<article class="kpi-card">
      <div class="kpi-label"><span>${escapeHtml(label)}</span><span aria-hidden="true">${tone === 'warn' ? '!' : '↗'}</span></div>
      <div class="kpi-value numeric">${escapeHtml(value)}</div>
      <div class="kpi-trend ${tone}">${escapeHtml(trend)}</div>
    </article>`
  }

  function renderPage(routeId) {
    const route = routes[routeId]
    const renderers = {
      home: renderHome,
      'work-plan': renderPlan,
      'work-boards': renderBoards,
      'work-timeline': renderTimeline,
      'work-matrix': renderMatrix,
      projects: renderProjects,
      search: renderSearch,
      copilot: renderCopilotPage,
      'ai-setup': renderAiSetup,
      fleet: renderFleet,
      evidence: renderEvidence,
      tutorials: renderTutorials,
      sites: renderSites,
      'doc-management': renderDocManagement,
      'ux-insights': renderUxInsights
    }
    els.main.innerHTML = `<div class="page-shell">${renderers[routeId](route)}</div>`
    requestAnimationFrame(() => els.main.focus({ preventScroll: true }))
  }

  function renderHome(route) {
    return `${pageHeader(route, '<button class="button" type="button" data-action="refresh">↻ Refresh</button>')}
      <section class="kpi-grid" aria-label="Workspace key indicators">
        ${kpi('Repositories', '41', '39 scanned · 2 unavailable')}
        ${kpi('Published sites', '15', '12 ready · 3 need attention', 'warn')}
        ${kpi('Commits · 7 days', '70', '+12% from prior week', 'good')}
        ${kpi('Needs attention', '3', '1 critical · 2 watch', 'warn')}
      </section>
      <div class="dashboard-grid">
        <section class="panel" aria-labelledby="attention-heading">
          <div class="panel-header"><div class="panel-header-copy"><h2 id="attention-heading">Needs attention</h2><p>Ranked by severity, age, and delivery impact.</p></div><button class="button-link" data-action="attention">View all</button></div>
          <ul class="attention-list">
            <li class="attention-item" data-action="show-attention" data-item="Release readiness evidence">
              <span class="attention-severity danger"></span><div class="attention-copy"><strong>Release readiness has no approved evidence</strong><span>Apollo · Q3 modernization · owner: Platform Enablement</span></div><div class="attention-action"><span class="badge danger">Critical</span><small>2 days</small></div>
            </li>
            <li class="attention-item" data-action="show-attention" data-item="Fleet runner degraded">
              <span class="attention-severity"></span><div class="attention-copy"><strong>Granite fleet runner is responding slowly</strong><span>3 probes exceeded the 15 s threshold</span></div><div class="attention-action"><span class="badge warning">Watch</span><small>46 min</small></div>
            </li>
            <li class="attention-item" data-action="show-attention" data-item="Site output stale">
              <span class="attention-severity info"></span><div class="attention-copy"><strong>forge-platform preview is behind source</strong><span>Latest source commit is 19 hours newer than the build</span></div><div class="attention-action"><span class="badge info">Review</span><small>19 h</small></div>
            </li>
            <li class="attention-item" data-action="show-attention" data-item="Unowned milestone">
              <span class="attention-severity"></span><div class="attention-copy"><strong>One near-term milestone has no owner</strong><span>Telemetry hardening · due Sep 12</span></div><div class="attention-action"><span class="badge warning">Watch</span><small>1 day</small></div>
            </li>
          </ul>
          <div class="panel-footer"><span class="muted">No other critical issues. Data is partial for 2 repositories.</span></div>
        </section>
        <div class="stack">
          <section class="panel" aria-labelledby="activity-heading">
            <div class="panel-header"><div class="panel-header-copy"><h2 id="activity-heading">Recent activity</h2><p>Scans, publishes, decisions, and evidence changes.</p></div></div>
            <ul class="activity-list">
              <li class="activity-item"><span class="activity-icon">↻</span><div class="activity-copy"><strong>Workspace scan completed</strong><span>39 repositories · 2 unavailable</span></div><span class="activity-time">12m</span></li>
              <li class="activity-item"><span class="activity-icon">◎</span><div class="activity-copy"><strong>forge-market preview built</strong><span>Ready to review</span></div><span class="activity-time">18m</span></li>
              <li class="activity-item"><span class="activity-icon">⬡</span><div class="activity-copy"><strong>7 evidence links updated</strong><span>Apollo readiness</span></div><span class="activity-time">31m</span></li>
              <li class="activity-item"><span class="activity-icon">◇</span><div class="activity-copy"><strong>Decision D-184 approved</strong><span>Routing fallback policy</span></div><span class="activity-time">1h</span></li>
            </ul>
          </section>
          <section class="panel">
            <div class="panel-header"><div class="panel-header-copy"><h2>Quick actions</h2><p>Frequent destinations for this workspace.</p></div></div>
            <div class="panel-body quick-actions">
              <button class="quick-action" data-route="work-plan"><span class="quick-action-icon">▣</span><span><strong>Today</strong><span>Review near-term work</span></span></button>
              <button class="quick-action" data-route="work-boards"><span class="quick-action-icon">▦</span><span><strong>Boards</strong><span>Open execution views</span></span></button>
              <button class="quick-action" data-route="projects"><span class="quick-action-icon">◇</span><span><strong>Projects</strong><span>Change portfolio scope</span></span></button>
              <button class="quick-action" data-route="sites"><span class="quick-action-icon">◎</span><span><strong>Sites</strong><span>Review publish readiness</span></span></button>
            </div>
          </section>
        </div>
      </div>`
  }

  function renderPlan(route) {
    return `${pageHeader(route, '<button class="button" type="button" data-action="compare">⇄ Compare scenarios</button>')}
      <section class="kpi-grid" aria-label="Plan status">
        ${kpi('Plan readiness', '78%', '11 of 14 checks ready', 'warn')}
        ${kpi('At-risk milestones', '2', 'Both in the next 30 days', 'warn')}
        ${kpi('Active blockers', '3', '1 requires a decision', 'warn')}
        ${kpi('Unowned work', '1', 'Telemetry hardening')}
      </section>
      <div class="work-core-grid">
        <section class="panel">
          <div class="panel-header"><div class="panel-header-copy"><h2>Delivery horizons</h2><p>Completion and confidence across the active backlog.</p></div><span class="badge warning">Partial evidence</span></div>
          <div class="horizon-chart">
            <div class="horizon-row"><div class="horizon-label"><strong>Now</strong><span>0–30 days</span></div><div class="progress-track"><div class="progress-fill warning" style="width:72%"></div></div><div class="horizon-state">72%</div></div>
            <div class="horizon-row"><div class="horizon-label"><strong>Next</strong><span>31–90 days</span></div><div class="progress-track"><div class="progress-fill" style="width:61%"></div></div><div class="horizon-state">61%</div></div>
            <div class="horizon-row"><div class="horizon-label"><strong>Later</strong><span>91–180 days</span></div><div class="progress-track"><div class="progress-fill" style="width:43%"></div></div><div class="horizon-state">43%</div></div>
            <div class="horizon-row"><div class="horizon-label"><strong>Unscheduled</strong><span>Backlog</span></div><div class="progress-track"><div class="progress-fill danger" style="width:18%"></div></div><div class="horizon-state">8 items</div></div>
          </div>
          <div class="panel-footer"><button class="button-link" data-route="work-timeline">Open full timeline →</button></div>
        </section>
        <section class="panel">
          <div class="panel-header"><div class="panel-header-copy"><h2>Blockers and decisions</h2><p>Items most likely to change the plan.</p></div></div>
          <ul class="blocker-list">
            <li class="blocker-item"><div class="blocker-item-top"><strong>Approve routing fallback policy</strong><span class="badge danger">Decision</span></div><p>Blocks model-route hardening · owner: Architecture Council</p></li>
            <li class="blocker-item"><div class="blocker-item-top"><strong>Fleet runner latency</strong><span class="badge warning">External</span></div><p>3 probes over threshold · Granite host</p></li>
            <li class="blocker-item"><div class="blocker-item-top"><strong>Telemetry owner missing</strong><span class="badge warning">Ownership</span></div><p>Milestone due Sep 12 · no accountable team</p></li>
          </ul>
          <div class="panel-footer"><button class="button-link" data-action="show-blockers">Review all blockers →</button></div>
        </section>
      </div>
      <div class="section-heading-row"><h2>Dependencies and capacity</h2><p>Only plan-specific supporting detail remains on this page.</p></div>
      <section class="dependency-grid">
        <article class="dependency-card"><strong>Model gateway</strong><span>On track · evidence linked · due Sep 06</span></article>
        <article class="dependency-card"><strong>Runner capacity</strong><span>Watch · 78% planned utilization</span></article>
        <article class="dependency-card"><strong>Governance review</strong><span>At risk · decision required by Sep 04</span></article>
      </section>`
  }

  function renderBoards(route) {
    return `${pageHeader(route, '<button class="button primary" type="button" data-action="new-board">+ New board</button>')}
      <div class="local-toolbar">
        <label class="control search-control"><span aria-hidden="true">⌕</span><input type="search" placeholder="Search boards" aria-label="Search boards"></label>
        <select class="control" aria-label="Board status"><option>All statuses</option></select>
        <select class="control" aria-label="Board owner"><option>All owners</option></select>
        <div class="toolbar-spacer"></div><button class="button small" data-action="choose-template">Choose template</button>
      </div>
      <section class="data-surface" aria-labelledby="boards-empty-title">
        <div class="empty-state">
          <div class="empty-illustration" aria-hidden="true">▦</div>
          <h2 id="boards-empty-title">No boards in Apollo</h2>
          <p>Create a board from a governed template or import an existing board definition for this scope.</p>
          <div class="empty-actions"><button class="button primary" data-action="new-board">New board</button><button class="button" data-action="choose-template">Choose template</button><button class="button" data-action="import-board">Import</button></div>
          <div class="governance-note">Workspace access can hide boards. <button class="button-link" data-action="access-policy">Review access policy</button></div>
        </div>
      </section>`
  }

  function renderTimeline(route) {
    const months = ['Aug 25', 'Sep 01', 'Sep 08', 'Sep 15', 'Sep 22', 'Sep 29', 'Oct 06', 'Oct 13', 'Oct 20', 'Oct 27', 'Nov 03', 'Nov 10']
    const rows = [
      { name: 'Model gateway', owner: 'Platform', start: 1, span: 3, label: 'Implement gateway', tone: '' },
      { name: 'Routing policy', owner: 'Architecture', start: 3, span: 3, label: 'Review & approve', tone: 'warning' },
      { name: 'Fleet hardening', owner: 'Runtime', start: 4, span: 4, label: 'Latency and failover', tone: 'danger' },
      { name: 'Telemetry', owner: 'Unowned', start: 6, span: 3, label: 'Instrumentation', tone: 'warning' },
      { name: 'Release readiness', owner: 'Enablement', start: 8, span: 4, label: 'Evidence and sign-off', tone: '' }
    ]
    const grid = `<div class="timeline-canvas"><div class="timeline-today"></div>
      <div class="timeline-head"><div>Milestone</div>${months.map((m) => `<div>${m}</div>`).join('')}</div>
      ${rows.map((row) => `<div class="timeline-row"><div class="timeline-label"><strong>${row.name}</strong><span>${row.owner}</span></div>${months.map((_, idx) => `<div class="timeline-cell">${idx + 1 === row.start ? `<button class="timeline-bar ${row.tone}" style="width:calc(${row.span * 100}% - 10px)" data-action="milestone-details" data-item="${row.name}">${row.label}</button>` : ''}</div>`).join('')}</div>`).join('')}
    </div>`
    return `${pageHeader(route)}
      <div class="canvas-toolbar">
        <select class="control" aria-label="Timeline range"><option>Next 90 days</option></select>
        <button class="button small" data-action="zoom-out">−</button><button class="button small" data-action="zoom-in">+</button>
        <select class="control" aria-label="Timeline grouping"><option>Group by milestone</option></select>
        <label class="check-row"><input type="checkbox" checked> Dependencies</label>
        <label class="check-row"><input type="checkbox"> Critical path</label>
        <div class="toolbar-spacer"></div><button class="button small" data-action="table-alternative">Table view</button>
      </div>
      <section class="timeline-scroll" aria-label="Delivery timeline">${grid}</section>
      <section class="kpi-grid" style="margin-top:14px" aria-label="Schedule risk summary">
        ${kpi('Overdue', '1', 'Fleet latency validation', 'warn')}${kpi('At risk', '2', 'Within the next 30 days', 'warn')}${kpi('Blocked', '1', 'Decision D-184')}${kpi('Unowned', '1', 'Telemetry hardening')}
      </section>`
  }

  function renderMatrix(route) {
    const rows = [
      ['Model gateway', ['API contract', 'Provider adapters', 'Fallback policy', 'Hardening', 'Operational proof']],
      ['Governance', ['Scope decision', 'Evidence schema', 'Approval gate', 'Audit export', 'Readiness sign-off']],
      ['Fleet runtime', ['Runner inventory', 'Health probe', 'Failover', 'Capacity policy', 'SLO evidence']],
      ['Operator UX', ['Shell refactor', 'Work pilot', 'Collections', 'Settings', 'Responsive gate']],
      ['Publishing', ['Site readiness', 'Preview', 'Doc sessions', 'Promotion gate', 'Portfolio report']]
    ]
    const tones = ['', 'success', 'warning']
    return `${pageHeader(route)}
      <div class="local-toolbar">
        <select class="control"><option>All repositories</option></select><select class="control"><option>All owners</option></select><select class="control"><option>All statuses</option></select><button class="button small" data-action="filter">Evidence coverage</button>
        <div class="toolbar-spacer"></div><button class="button small" data-action="fit-width">Fit width</button><div class="segmented" aria-label="Density"><button aria-pressed="true">Comfortable</button><button aria-pressed="false">Compact</button></div><button class="button small" data-action="table-alternative">Accessible list</button>
      </div>
      <section class="matrix-scroll" aria-label="Roadmap matrix">
        <div class="matrix-grid" role="grid" aria-label="Roadmap items by horizon">
          <div class="matrix-cell header row-header corner">Capability</div><div class="matrix-cell header">Now</div><div class="matrix-cell header">Next</div><div class="matrix-cell header">Later</div><div class="matrix-cell header">Evidence</div><div class="matrix-cell header">Outcome</div>
          ${rows.map((row, r) => `<div class="matrix-cell row-header">${row[0]}</div>${row[1].map((value, c) => `<div class="matrix-cell">${value ? `<button class="matrix-item ${tones[(r + c) % tones.length]}" data-action="matrix-details" data-item="${value}">${value}</button>` : '<span class="matrix-empty">Not mapped</span>'}</div>`).join('')}`).join('')}
        </div>
      </section>`
  }

  const projectRows = [
    ['forge-lenses', 'Watch', '3', '12 min', '14 milestones', '82% linked', '2 sites', 'Lenses'],
    ['forge-market', 'Healthy', '0', '18 min', '9 milestones', '94% linked', '3 sites', 'Market'],
    ['forge-platform', 'At risk', '4', '1 h', '18 milestones', '61% linked', '1 site', 'Platform'],
    ['forge-fleet', 'Watch', '2', '46 min', '7 milestones', '76% linked', '1 site', 'Runtime'],
    ['forge-intelligence', 'Healthy', '0', '2 h', '11 milestones', '91% linked', '2 sites', 'AI'],
    ['forge-cockpit-web', 'Unknown', '—', 'Never', '—', 'Unknown', '1 site', 'Cockpit'],
    ['forge-knowledge-assistant', 'Healthy', '1', '4 h', '5 milestones', '88% linked', '1 site', 'Knowledge'],
    ['forge-dark-factory', 'Watch', '2', '6 h', '8 milestones', '73% linked', '0 sites', 'Factory'],
    ['capablio-website', 'Healthy', '0', '9 h', '3 milestones', '96% linked', '1 site', 'Capablio'],
    ['forge-a11y-checker', 'Healthy', '0', '1 d', '4 milestones', '85% linked', '0 sites', 'Quality']
  ]

  function healthTone(value) {
    return value === 'Healthy' ? '' : value === 'Watch' ? 'watch' : value === 'At risk' ? 'risk' : 'unknown'
  }

  function renderProjects(route) {
    return `${pageHeader(route)}
      <div class="local-toolbar">
        <label class="control search-control"><span>⌕</span><input type="search" placeholder="Search projects" aria-label="Search projects"></label>
        <select class="control"><option>All health states</option></select><select class="control"><option>All owners</option></select><select class="control"><option>Any freshness</option></select>
        <div class="toolbar-spacer"></div><div class="segmented"><button aria-pressed="true">Table</button><button aria-pressed="false">Cards</button></div><select class="control"><option>Sort: attention</option></select>
      </div>
      <section class="data-surface"><div class="table-wrap"><table><thead><tr><th>Project</th><th>Health</th><th>Attention</th><th>Freshness</th><th>Work</th><th>Evidence</th><th>Sites</th><th>Owner</th><th></th></tr></thead><tbody>
        ${projectRows.map((row) => `<tr data-selectable="true" data-action="project-details" data-item="${row[0]}" aria-selected="${state.selectedProject === row[0]}"><td><span class="cell-title">${row[0]}</span><span class="cell-subtitle">Git repository</span></td><td><span class="health-cell"><span class="health-icon ${healthTone(row[1])}"></span>${row[1]}</span></td><td>${row[2]}</td><td>${row[3]}</td><td>${row[4]}</td><td>${row[5]}</td><td>${row[6]}</td><td>${row[7]}</td><td><button class="button small" data-action="project-details" data-item="${row[0]}">Open</button></td></tr>`).join('')}
      </tbody></table></div></section>`
  }

  function renderSearch(route) {
    return `${pageHeader(route)}
      <div class="search-hero"><label class="search-box-large"><span aria-hidden="true">⌕</span><input id="pageSearchInput" value="evidence" aria-label="Search workspace"><button class="button primary" data-action="run-search">Search</button></label></div>
      <div class="search-layout">
        <aside class="panel facets" aria-label="Search filters">
          <div class="facet-group"><h3>Repository</h3><label class="check-row"><input type="checkbox" checked> forge-lenses <span class="muted">18</span></label><label class="check-row"><input type="checkbox"> forge-platform <span class="muted">12</span></label><label class="check-row"><input type="checkbox"> forge-market <span class="muted">9</span></label></div>
          <div class="facet-group"><h3>Artifact type</h3><label class="check-row"><input type="checkbox" checked> Markdown</label><label class="check-row"><input type="checkbox" checked> Decision</label><label class="check-row"><input type="checkbox"> Code</label></div>
          <div class="facet-group"><h3>Freshness</h3><label class="check-row"><input type="radio" name="fresh" checked> Any time</label><label class="check-row"><input type="radio" name="fresh"> 7 days</label><label class="check-row"><input type="radio" name="fresh"> 30 days</label></div>
          <button class="button small" data-action="clear-filters">Clear filters</button>
        </aside>
        <section class="data-surface" aria-labelledby="result-heading">
          <div class="panel-header"><div class="panel-header-copy"><h2 id="result-heading">39 results for “evidence”</h2><p>All repositories · Markdown and decisions · relevance</p></div><select class="control"><option>Sort: relevance</option></select></div>
          <ol class="result-list">
            <li class="result-item" data-action="search-result" data-item="Evidence registry architecture"><div class="result-top"><span class="result-title">Evidence registry architecture</span><span class="badge info">Markdown</span></div><div class="result-path">forge-lenses / docs / methodology / evidence-registry.md</div><p class="result-snippet">Defines the traceable <mark>evidence</mark> graph, source provenance, freshness rules, and the review contract for methodology claims.</p></li>
            <li class="result-item" data-action="search-result" data-item="Release evidence gate"><div class="result-top"><span class="result-title">D-184 · Release evidence gate</span><span class="badge purple">Decision</span></div><div class="result-path">forge-platform / decisions / D-184.md</div><p class="result-snippet">A release cannot be marked ready when required <mark>evidence</mark> is absent, stale, or unapproved.</p></li>
            <li class="result-item" data-action="search-result" data-item="Evidence coverage calculation"><div class="result-top"><span class="result-title">Evidence coverage calculation</span><span class="badge info">Markdown</span></div><div class="result-path">forge-intelligence / docs / metrics / evidence-coverage.md</div><p class="result-snippet">Explains how linked, current, approved, missing, and not-applicable <mark>evidence</mark> states contribute to coverage.</p></li>
            <li class="result-item" data-action="search-result" data-item="Evidence scanner"><div class="result-top"><span class="result-title">evidenceScanner.ts</span><span class="badge">Code</span></div><div class="result-path">forge-lenses / src / evidence / evidenceScanner.ts</div><p class="result-snippet">Normalizes source references and emits typed findings when <mark>evidence</mark> cannot be resolved.</p></li>
          </ol>
        </section>
      </div>`
  }

  function renderCopilotPage(route) {
    return `${pageHeader(route, '<button class="button primary" data-action="new-thread">+ New thread</button>')}
      <div class="copilot-page">
        <aside class="panel thread-list-panel" aria-label="Threads"><div class="panel-header"><div class="panel-header-copy"><h2>Threads</h2><p>Local workspace conversations.</p></div><button class="button small" data-action="search-threads">⌕</button></div><ul class="thread-list">
          <li class="thread-item active"><strong>Release readiness gaps</strong><span>Today · 3 grounded sources</span></li><li class="thread-item"><strong>Compare Work scenarios</strong><span>Yesterday · Apollo</span></li><li class="thread-item"><strong>Fleet latency root causes</strong><span>Aug 28 · Granite</span></li><li class="thread-item"><strong>Site publication checklist</strong><span>Aug 26 · Publish</span></li>
        </ul></aside>
        <section class="panel chat-panel" aria-label="Conversation">
          <div class="panel-header"><div class="panel-header-copy"><h2>Release readiness gaps</h2><p>Qwen 3 · grounded in current page and 3 selected sources</p></div><span class="badge success">Provider ready</span></div>
          <div class="chat-transcript">
            <div class="message user"><div class="message-label">You</div><div class="message-bubble">What prevents Apollo from being release ready, and which issue should be resolved first?</div></div>
            <div class="message"><div class="message-label">Lenses Copilot · draft</div><div class="message-bubble"><strong>The first gate to resolve is approval evidence for the routing fallback policy.</strong><br><br>The plan has three material gaps: the fallback policy is awaiting Architecture Council approval; Fleet latency proof is stale; and telemetry hardening has no owner. The first issue blocks both the readiness gate and the Fleet failover assumption, so it has the largest dependency impact.<div class="citation-row"><span class="citation-chip">Plan summary</span><span class="citation-chip">D-184</span><span class="citation-chip">Readiness evidence</span></div></div></div>
          </div>
          <div class="composer"><div class="composer-box"><textarea aria-label="Message Lenses Copilot" placeholder="Ask a follow-up grounded in selected context…"></textarea><button class="button primary" data-action="send-message">Send</button></div></div>
        </section>
        <aside class="panel chat-context-panel" aria-label="Copilot context"><div class="panel-header"><div class="panel-header-copy"><h2>Context</h2><p>Review what grounds this thread.</p></div></div>
          <div class="context-section"><h3>Provider</h3><div class="context-source"><strong>Granite · Qwen 3 30B A3B</strong><span>Local endpoint · tested 8 min ago</span></div></div>
          <div class="context-section"><h3>Selected sources</h3><div class="context-source"><strong>Plan summary</strong><span>Apollo · updated 12 min ago</span></div><div class="context-source"><strong>D-184 routing fallback</strong><span>Approved source · updated 1 h ago</span></div><div class="context-source"><strong>Readiness evidence</strong><span>Partial · 2 missing links</span></div></div>
          <div class="context-section"><h3>Limits</h3><p class="muted" style="font-size:9px">Draft only. Copilot cannot approve decisions, assign owners, or alter release state.</p></div>
        </aside>
      </div>`
  }

  function renderAiSetup(route) {
    const tabs = ['sources', 'models', 'defaults', 'routing', 'diagnostics']
    const tabLabels = { sources: 'Sources', models: 'Models', defaults: 'Defaults', routing: 'Routing', diagnostics: 'Diagnostics' }
    return `${pageHeader(route)}
      <div class="setup-layout">
        <div>
          <div class="setup-tabs" role="tablist" aria-label="AI setup stages">${tabs.map((tab) => `<button role="tab" aria-selected="${state.setupTab === tab}" data-setup-tab="${tab}">${tabLabels[tab]}</button>`).join('')}</div>
          <section class="panel" role="tabpanel" aria-label="${tabLabels[state.setupTab]}">${renderSetupPanel()}</section>
          <div class="sticky-save"><div><strong>1 unsaved change</strong><span>Default planner model changed from Qwen 2.5 Coder to Qwen 3.</span></div><div class="inline-actions"><button class="button small" data-action="reset-setup">Discard</button><button class="button primary small" data-action="save-setup">Save routing</button></div></div>
        </div>
        <div class="stack">
          <section class="panel diagnostics-card"><div class="panel-header" style="padding-inline:0;padding-top:0"><div class="panel-header-copy"><h2>Effective configuration</h2><p>What Studio uses after saved overrides.</p></div></div><div class="diagnostic-row"><span>Chat</span><strong>Qwen 3 30B</strong></div><div class="diagnostic-row"><span>Code tasks</span><strong>Qwen 2.5 Coder</strong></div><div class="diagnostic-row"><span>Embeddings</span><strong>nomic-embed</strong></div><div class="diagnostic-row"><span>Fallback</span><strong>Disabled</strong></div></section>
          <section class="panel diagnostics-card"><div class="panel-header" style="padding-inline:0;padding-top:0"><div class="panel-header-copy"><h2>Connection health</h2><p>Last verified state, not a permanent promise.</p></div></div><div class="diagnostic-row"><span>Granite host</span><span class="badge success">Ready</span></div><div class="diagnostic-row"><span>Local Ollama</span><span class="badge success">Ready</span></div><div class="diagnostic-row"><span>Remote API</span><span class="badge">Disabled</span></div><button class="button small" style="margin-top:10px" data-action="test-connection">Test all connections</button></section>
        </div>
      </div>`
  }

  function renderSetupPanel() {
    if (state.setupTab === 'sources') return `<div class="form-section"><div class="form-section-heading"><div><h2>Model sources</h2><p>Enable endpoints available on this machine. Credentials remain masked.</p></div><button class="button primary small" data-action="add-source">+ Add source</button></div><div class="source-list">
      <div class="source-row"><div class="source-icon">G</div><div><strong>Granite host</strong><span>https://granite.local/ollama · 8 models discovered</span></div><button class="switch" aria-pressed="true" data-action="toggle-switch" aria-label="Disable Granite host"></button></div>
      <div class="source-row"><div class="source-icon">O</div><div><strong>Local Ollama</strong><span>http://127.0.0.1:11434 · 4 models discovered</span></div><button class="switch" aria-pressed="true" data-action="toggle-switch" aria-label="Disable Local Ollama"></button></div>
      <div class="source-row"><div class="source-icon">A</div><div><strong>OpenAI-compatible endpoint</strong><span>Not configured</span></div><button class="switch" aria-pressed="false" data-action="toggle-switch" aria-label="Enable OpenAI-compatible endpoint"></button></div>
    </div></div><div class="form-section"><div class="form-section-heading"><div><h2>Selected source</h2><p>Connection values for Granite host.</p></div><span class="badge success">Tested 8 min ago</span></div><div class="form-grid"><div class="field full"><label>Base URL</label><input value="https://granite.local/ollama"></div><div class="field"><label>Authentication</label><select><option>Bearer token</option></select></div><div class="field"><label>Token</label><input type="password" value="masked-secret"></div></div><div class="inline-actions" style="margin-top:12px"><button class="button" data-action="test-connection">Test connection</button><button class="button" data-action="discover-models">Discover models</button></div></div>`
    if (state.setupTab === 'models') return `<div class="form-section"><div class="form-section-heading"><div><h2>Discovered models</h2><p>Models from enabled sources; discovery does not change routing.</p></div><button class="button" data-action="discover-models">↻ Discover</button></div><div class="table-wrap"><table><thead><tr><th>Model</th><th>Source</th><th>Context</th><th>Capability</th><th>Last verified</th></tr></thead><tbody><tr><td><span class="cell-title">qwen3:30b-a3b</span></td><td>Granite</td><td>64K</td><td>General / reasoning</td><td>8 min</td></tr><tr><td><span class="cell-title">qwen2.5-coder:14b</span></td><td>Granite</td><td>32K</td><td>Code</td><td>8 min</td></tr><tr><td><span class="cell-title">granite-code:8b</span></td><td>Local Ollama</td><td>16K</td><td>Fast deterministic assist</td><td>10 min</td></tr></tbody></table></div></div>`
    if (state.setupTab === 'defaults') return `<div class="form-section"><div class="form-section-heading"><div><h2>Default models</h2><p>Choose baseline models before applying task-specific routes.</p></div></div><div class="form-grid"><div class="field"><label>Chat and grounded Q&A</label><select><option>qwen3:30b-a3b · Granite</option></select></div><div class="field"><label>Code tasks</label><select><option>qwen2.5-coder:14b · Granite</option></select></div><div class="field"><label>Fast classification</label><select><option>granite-code:8b · Local</option></select></div><div class="field"><label>Embeddings</label><select><option>nomic-embed-text · Local</option></select></div></div></div>`
    if (state.setupTab === 'routing') return `<div class="form-section"><div class="form-section-heading"><div><h2>Task routing</h2><p>Specific routes override defaults. Advanced rules remain collapsed until needed.</p></div><button class="button" data-action="review-setup">Review changes</button></div><div class="table-wrap"><table><thead><tr><th>Task</th><th>Primary model</th><th>Fallback</th><th>State</th></tr></thead><tbody><tr><td>Plan analysis</td><td>qwen3:30b-a3b</td><td>None</td><td><span class="badge success">Saved</span></td></tr><tr><td>Code explanation</td><td>qwen2.5-coder:14b</td><td>granite-code:8b</td><td><span class="badge success">Saved</span></td></tr><tr><td>UX assessment</td><td>qwen3:30b-a3b</td><td>None</td><td><span class="badge warning">Changed</span></td></tr></tbody></table></div><details style="margin-top:14px"><summary>Advanced per-task overrides</summary><p class="muted" style="margin-top:8px;font-size:10px">Context limits, temperature, timeout, JSON mode, and deterministic fallback belong here—not in the default path.</p></details></div>`
    return `<div class="form-section"><div class="form-section-heading"><div><h2>Diagnostics</h2><p>Verify provider reachability and a minimal grounded response.</p></div><button class="button primary" data-action="test-connection">Run diagnostics</button></div><div class="diagnostic-row"><span>Granite / version</span><span class="badge success">Passed · 142 ms</span></div><div class="diagnostic-row"><span>Model discovery</span><span class="badge success">8 models</span></div><div class="diagnostic-row"><span>JSON response</span><span class="badge success">Valid</span></div><div class="diagnostic-row"><span>Grounded chat probe</span><span class="badge warning">Not run</span></div></div>`
  }

  function renderFleet(route) {
    return `${pageHeader(route, '<button class="button primary" data-action="add-server">+ Add server</button>')}
      <div class="local-toolbar"><label class="control search-control"><span>⌕</span><input placeholder="Filter servers" aria-label="Filter servers"></label><select class="control"><option>All states</option></select><div class="toolbar-spacer"></div><button class="button small" data-action="scan-lan">Scan LAN</button><button class="button small" data-action="refresh">Refresh health</button></div>
      <section class="data-surface"><div class="table-wrap"><table><thead><tr><th>Server</th><th>Endpoint</th><th>State</th><th>Last probe</th><th>Jobs</th><th>Capacity</th><th>Priority</th><th></th></tr></thead><tbody>
        <tr data-selectable="true" data-action="server-details" data-item="Granite runner"><td><span class="cell-title">Granite runner</span><span class="cell-subtitle">Default</span></td><td>granite.local:8844</td><td><span class="badge warning">Degraded</span></td><td>4 min · 18.2 s</td><td>2 active</td><td>78%</td><td>1</td><td><button class="button small" data-action="probe-server">Probe</button></td></tr>
        <tr data-selectable="true" data-action="server-details" data-item="Local runner"><td><span class="cell-title">Local runner</span></td><td>127.0.0.1:8844</td><td><span class="badge success">Ready</span></td><td>4 min · 142 ms</td><td>0 active</td><td>12%</td><td>2</td><td><button class="button small" data-action="probe-server">Probe</button></td></tr>
        <tr data-selectable="true" data-action="server-details" data-item="Remote sandbox"><td><span class="cell-title">Remote sandbox</span></td><td>runner.dev.internal</td><td><span class="badge">Disabled</span></td><td>Aug 28</td><td>—</td><td>Unknown</td><td>3</td><td><button class="button small" data-action="probe-server">Probe</button></td></tr>
      </tbody></table></div></section>
      <div class="section-heading-row"><h2>Connection policy</h2><p>Advanced resource ceilings are changed only for a selected server.</p></div>
      <section class="panel"><div class="panel-body form-grid"><div class="field"><label>Default server</label><select><option>Granite runner</option></select></div><div class="field"><label>Probe timeout</label><input value="15 seconds"></div><div class="field"><label>Failure threshold</label><input value="3 consecutive probes"></div><div class="field"><label>Fallback behavior</label><select><option>Require operator confirmation</option></select></div></div></section>`
  }

  function renderEvidence(route) {
    return `${pageHeader(route, '<button class="button" data-action="scan-evidence">◎ Scan evidence</button>')}
      <section class="kpi-grid" aria-label="Evidence status">
        ${kpi('Claims', '41', 'Methodology claims in scope')}${kpi('Sources', '70', 'Across 15 repositories')}${kpi('Linked', '30', '73% have at least one source', 'good')}${kpi('Gaps', '11', '4 block readiness', 'warn')}
      </section>
      <div class="local-toolbar"><select class="control"><option>All methodology areas</option></select><select class="control"><option>All evidence states</option></select><select class="control"><option>Any freshness</option></select><label class="control search-control"><span>⌕</span><input placeholder="Filter evidence" aria-label="Filter evidence"></label><div class="toolbar-spacer"></div><div class="segmented"><button aria-pressed="true">Graph</button><button aria-pressed="false">List</button></div></div>
      <div class="evidence-layout">
        <section class="panel graph-canvas" aria-label="Evidence relationship graph">
          <span class="graph-line l1"></span><span class="graph-line l2"></span><span class="graph-line l3"></span><span class="graph-line l4"></span><span class="graph-line l5"></span><span class="graph-line l6"></span>
          <button class="graph-node central" data-action="evidence-details" data-item="Release readiness"><strong>Release readiness</strong><span>4 gaps · 12 sources</span></button>
          <button class="graph-node n1" data-action="evidence-details" data-item="Routing policy"><strong>Routing policy</strong><span>Decision · current</span></button>
          <button class="graph-node n2" data-action="evidence-details" data-item="Fleet health"><strong>Fleet health</strong><span>Probe · stale</span></button>
          <button class="graph-node n3" data-action="evidence-details" data-item="Test coverage"><strong>Test coverage</strong><span>Report · current</span></button>
          <button class="graph-node n4" data-action="evidence-details" data-item="UX capture"><strong>UX capture</strong><span>15 routes · current</span></button>
          <button class="graph-node n5" data-action="evidence-details" data-item="Architecture review"><strong>Architecture review</strong><span>Approval · missing</span></button>
          <button class="graph-node n6" data-action="evidence-details" data-item="Publish proof"><strong>Publish proof</strong><span>Build · partial</span></button>
        </section>
        <section class="panel"><div class="panel-header"><div class="panel-header-copy"><h2>Coverage by methodology area</h2><p>Linked and current evidence—not raw item counts.</p></div></div><div class="panel-body coverage-bars">
          ${[['Architecture',84],['Delivery',78],['Governance',61],['Quality',91],['Operations',67],['Experience',73]].map(([label, value]) => `<div class="coverage-row"><span>${label}</span><div class="progress-track"><div class="progress-fill ${value < 70 ? 'warning' : ''}" style="width:${value}%"></div></div><strong>${value}%</strong></div>`).join('')}
        </div><div class="panel-footer"><button class="button-link" data-action="table-alternative">Open accessible evidence list →</button></div></section>
      </div>`
  }

  function renderTutorials(route) {
    return `${pageHeader(route)}
      <section class="panel hero-panel"><div><span class="eyebrow">Recommended start</span><h2>Operate Lenses with confidence</h2><p>A 20-minute path through workspace health, scoped planning, traceable evidence, and safe publishing.</p><div class="inline-actions"><button class="button primary" data-action="start-tutorial">Start operator path</button><button class="button" data-action="continue">Continue: Evidence basics</button></div></div><div class="hero-art" aria-hidden="true"><span>▥</span></div></section>
      <div class="section-heading-row"><h2>Learn by task</h2><p>Curated paths replace a blank loading panel and a wall of links.</p></div>
      <section class="learning-grid">
        ${[
          ['Workspace operator','home','Monitor health, triage attention, and move into scoped work.','6 guides · 35 min'],
          ['Delivery planner','timeline','Use Plan, Boards, Timeline, and Matrix without losing scope.','5 guides · 42 min'],
          ['Evidence steward','evidence','Link proof, review freshness, and close methodology gaps.','4 guides · 28 min'],
          ['Publisher','globe','Check readiness, preview sites, and govern document sessions.','5 guides · 33 min'],
          ['AI administrator','model','Connect sources, discover models, and review effective routing.','7 guides · 48 min'],
          ['Maintainer','diagnostics','Capture UX evidence and diagnose shell, state, and navigation issues.','4 guides · 30 min']
        ].map(([title, ic, desc, meta]) => `<article class="learning-card" data-action="start-tutorial" tabindex="0"><div class="learning-icon">${icon(ic)}</div><h3>${title}</h3><p>${desc}</p><div class="learning-card-footer"><span>${meta}</span><span>Start →</span></div></article>`).join('')}
      </section>`
  }

  const siteRows = [
    ['forge-market', 'Ready', '18 min', 'Current', '12 pages', 'No blockers'],
    ['forge-lenses', 'Ready', '21 min', 'Current', '24 pages', '1 warning'],
    ['forge-platform', 'Needs attention', '19 h', 'Behind source', '17 pages', 'Stale build'],
    ['forge-fleet', 'Needs attention', '1 d', 'Partial', '9 pages', 'Broken link'],
    ['forge-intelligence', 'Ready', '2 h', 'Current', '14 pages', 'No blockers'],
    ['forge-cockpit', 'Draft', '3 d', 'Unknown', '8 pages', 'Not promoted'],
    ['capablio', 'Ready', '9 h', 'Current', '6 pages', 'No blockers']
  ]

  function renderSites(route) {
    return `${pageHeader(route)}
      <div class="local-toolbar"><label class="control search-control"><span>⌕</span><input placeholder="Search sites" aria-label="Search sites"></label><select class="control"><option>All readiness states</option></select><select class="control"><option>Any freshness</option></select><div class="toolbar-spacer"></div><div class="segmented"><button aria-pressed="true">Table</button><button aria-pressed="false">Cards</button></div><button class="button small" data-action="refresh">Refresh outputs</button></div>
      <section class="data-surface"><div class="table-wrap"><table><thead><tr><th>Site</th><th>Readiness</th><th>Last build</th><th>Freshness</th><th>Output</th><th>Blockers</th><th></th></tr></thead><tbody>
        ${siteRows.map((row) => `<tr data-selectable="true" data-action="site-details" data-item="${row[0]}"><td><span class="cell-title">${row[0]}</span><span class="cell-subtitle">Generated handbook</span></td><td><span class="badge ${row[1] === 'Ready' ? 'success' : row[1] === 'Draft' ? '' : 'warning'}">${row[1]}</span></td><td>${row[2]}</td><td>${row[3]}</td><td>${row[4]}</td><td>${row[5]}</td><td><button class="button small" data-action="site-details" data-item="${row[0]}">Preview</button></td></tr>`).join('')}
      </tbody></table></div></section>`
  }

  function renderDocManagement(route) {
    return `${pageHeader(route, '<button class="button primary" data-action="new-session">+ New session</button>')}
      <div class="session-layout">
        <aside class="panel"><div class="panel-header"><div class="panel-header-copy"><h2>Sessions</h2><p>Active and recently completed.</p></div><button class="button small" data-action="session-filter">▽</button></div><div class="session-list">
          <article class="session-card active"><div class="session-card-top"><strong>Platform handbook refresh</strong><span class="badge warning">Review</span></div><p>forge-platform · 18 changed sources</p><div class="session-card-meta"><span>Owner: Adriana</span><span>7 min</span></div></article>
          <article class="session-card"><div class="session-card-top"><strong>Market data guide</strong><span class="badge danger">Blocked</span></div><p>forge-market · missing source access</p><div class="session-card-meta"><span>Owner: Leonid</span><span>2 h</span></div></article>
          <article class="session-card"><div class="session-card-top"><strong>Fleet runbook</strong><span class="badge info">Hydrating</span></div><p>forge-fleet · 64% complete</p><div class="session-card-meta"><span>Owner: Runtime</span><span>4 h</span></div></article>
          <article class="session-card"><div class="session-card-top"><strong>Lenses reference</strong><span class="badge success">Promoted</span></div><p>forge-lenses · 24 pages</p><div class="session-card-meta"><span>Owner: Lenses</span><span>Yesterday</span></div></article>
        </div></aside>
        <section class="panel"><div class="panel-header"><div class="panel-header-copy"><h2>Platform handbook refresh</h2><p>Review generated changes before approval and promotion.</p></div><span class="badge warning">Waiting for review</span></div><div class="panel-body">
          <div class="stage-line"><div class="stage-step done">Intake</div><div class="stage-step done">Hydrate</div><div class="stage-step done">Validate</div><div class="stage-step current">Review</div><div class="stage-step">Promote</div></div>
          <div class="session-detail-grid"><div class="detail-tile"><span>Source scope</span><strong>forge-platform / docs + decisions</strong></div><div class="detail-tile"><span>Output</span><strong>17 pages · 3 changed sections</strong></div><div class="detail-tile"><span>Owner</span><strong>Adriana · Platform Enablement</strong></div><div class="detail-tile"><span>Age / freshness</span><strong>Started 47 min ago · source current</strong></div></div>
          <div class="section-heading-row"><h2>Review checks</h2><p>One issue requires a decision before promotion.</p></div>
          <ul class="review-list"><li><span class="review-check">✓</span><span>Source links resolve</span><span class="badge success" style="margin-left:auto">Passed</span></li><li><span class="review-check">✓</span><span>Generated pages pass structural validation</span><span class="badge success" style="margin-left:auto">Passed</span></li><li><span class="review-check" style="background:var(--yellow-soft);color:var(--yellow)">!</span><span>Architecture overview differs from approved decision D-177</span><span class="badge warning" style="margin-left:auto">Review</span></li></ul>
        </div><div class="panel-footer" style="display:flex;justify-content:flex-end;gap:8px"><button class="button" data-action="open-diff">Open change review</button><button class="button primary" data-action="approve-session">Approve and promote</button></div></section>
      </div>`
  }

  function renderUxInsights(route) {
    return `${pageHeader(route, '<button class="button" data-action="capture-bundle">Capture support bundle</button>')}
      <section class="diagnostic-summary" aria-label="Diagnostic summary">
        <article class="diagnostic-stat"><span>Session events</span><strong>184</strong><small class="muted">Since 10:42</small></article><article class="diagnostic-stat"><span>Route transitions</span><strong>17</strong><small class="muted">0 failed</small></article><article class="diagnostic-stat"><span>UX findings</span><strong>4</strong><small class="muted">1 high impact</small></article><article class="diagnostic-stat"><span>Capture state</span><strong style="font-size:16px">Ready</strong><small class="muted">3 min old</small></article>
      </section>
      <div class="section-heading-row"><h2>Findings</h2><p>Judgment and deterministic evidence for this session.</p></div>
      <section class="panel"><ul class="finding-list">
        <li class="finding-item"><span class="finding-rule">AI.APP.DENSITY</span><div class="finding-copy"><strong>Persistent rails reduce the primary canvas below the useful desktop threshold</strong><span>Observed on Timeline and Matrix at 1440 px. Main content receives 43.9% of the window.</span></div><span class="badge danger">High</span></li>
        <li class="finding-item"><span class="finding-rule">AI.APP.WORKFLOW</span><div class="finding-copy"><strong>Work navigation is repeated in three simultaneous surfaces</strong><span>Top section, left sidebar, and in-page route strip compete for the same journey.</span></div><span class="badge warning">Medium</span></li>
        <li class="finding-item"><span class="finding-rule">AI.EMPTY_STATE</span><div class="finding-copy"><strong>Boards uses zero metrics and policy prose instead of a recovery path</strong><span>No-board state lacks a singular primary action and clear alternatives.</span></div><span class="badge warning">Medium</span></li>
        <li class="finding-item"><span class="finding-rule">AI.HONEST_PROGRESS</span><div class="finding-copy"><strong>Tutorial content presents an indefinite blank loading region</strong><span>Source, progress, retry, and failure state are not visible.</span></div><span class="badge info">Low</span></li>
      </ul></section>
      <div class="section-heading-row"><h2>Capture and maintenance</h2><p>Destructive maintenance is intentionally separated.</p></div>
      <div class="dashboard-grid"><section class="panel"><div class="panel-header"><div class="panel-header-copy"><h2>Current capture</h2><p>15 canonical routes · 1440×900 plus full height.</p></div><span class="badge success">Complete</span></div><div class="panel-body"><div class="diagnostic-row"><span>Last capture</span><strong>3 min ago</strong></div><div class="diagnostic-row"><span>Pages</span><strong>15 / 15</strong></div><div class="diagnostic-row"><span>Console failures</span><strong>0</strong></div><div class="inline-actions" style="margin-top:12px"><button class="button" data-action="refresh">Refresh</button><button class="button" data-action="copy-json">Copy JSON</button></div></div></section><section class="panel"><div class="panel-header"><div class="panel-header-copy"><h2>Diagnostic buffer</h2><p>Local transient events used by this view.</p></div></div><div class="panel-body"><p class="muted" style="font-size:10px">Clearing the buffer removes local diagnostic events. Workspace content is not changed.</p><button class="button danger" data-action="clear-buffer">Clear diagnostic buffer</button></div></section></div>`
  }

  function renderMobileSectionMenu(route) {
    const contextual = route.section ? '' : `<div class="menu-heading">Current context</div><button role="menuitem" data-route="${state.route}">${escapeHtml(route.title)}</button><div class="menu-separator"></div>`
    els.sectionMenu.innerHTML = `${contextual}<div class="menu-heading">Sections</div>${sections.map((section) => `<button role="menuitem" data-route="${section.route}">${section.label}</button>`).join('')}<div class="menu-separator"></div><button role="menuitem" data-ribbon-mode="view">View commands</button><button role="menuitem" data-ribbon-mode="help">Help and diagnostics</button>`
  }

  function navigate(routeId, push = true) {
    if (!routes[routeId]) return
    closeMenus()
    closeDrawer(false)
    state.route = routeId
    state.ribbonMode = null
    if (push) {
      if (window.location.hash !== `#${routeId}`) window.location.hash = routeId
      else render()
    } else {
      render()
    }
  }

  function setRibbonMode(mode) {
    state.ribbonMode = mode
    closeMenus()
    render()
  }

  function openDrawer(type, item = '') {
    if (state.route === 'copilot' && type === 'copilot') {
      toast('Copilot is already open', 'This route owns the full conversation workspace; no second chat surface is mounted.')
      return
    }
    state.drawer = type
    els.drawerEyebrow.textContent = type === 'copilot' ? 'Grounded assistance' : 'Selected item'
    els.drawerTitle.textContent = type === 'copilot' ? 'Lenses Copilot' : item || 'Details'
    els.drawerBody.innerHTML = type === 'copilot' ? copilotDrawerMarkup() : detailsDrawerMarkup(item, type)
    els.drawer.classList.add('is-open')
    els.drawer.setAttribute('aria-hidden', 'false')
    els.drawerScrim.hidden = false
    els.copilotTrigger.setAttribute('aria-expanded', String(type === 'copilot'))
    requestAnimationFrame(() => els.drawer.querySelector('button, input, textarea, [tabindex]')?.focus())
  }

  function closeDrawer(returnFocus = true) {
    if (!state.drawer) return
    const wasCopilot = state.drawer === 'copilot'
    state.drawer = null
    els.drawer.classList.remove('is-open')
    els.drawer.setAttribute('aria-hidden', 'true')
    els.drawerScrim.hidden = true
    els.copilotTrigger.setAttribute('aria-expanded', 'false')
    if (returnFocus && wasCopilot && !els.copilotTrigger.hidden) els.copilotTrigger.focus()
  }

  function copilotDrawerMarkup() {
    return `<div class="copilot-drawer-body"><div class="copilot-context-banner"><strong>Grounded in this page</strong><br>${escapeHtml(routes[state.route].title)} · ${escapeHtml(routes[state.route].scope)}</div><div class="copilot-drawer-thread"><div class="message"><div class="message-label">Lenses Copilot</div><div class="message-bubble">Ask about the current page or add a selected item. I will show the sources used and keep actions as reviewable drafts.</div></div></div><div class="composer"><div class="composer-box"><textarea aria-label="Message Lenses Copilot" placeholder="Ask about ${escapeHtml(routes[state.route].title.toLowerCase())}…"></textarea><button class="button primary" data-action="send-message">Send</button></div></div></div>`
  }

  function detailsDrawerMarkup(item, type) {
    const name = item || 'Selected item'
    return `<section class="drawer-section"><h3>Summary</h3><p><strong>${escapeHtml(name)}</strong> is shown in context without reducing the main page width. This drawer replaces the previous permanent right rail.</p><div class="drawer-meta-grid"><div class="drawer-meta"><span>Status</span><strong>${/risk|degraded|stale|gap/i.test(name) ? 'Needs attention' : 'Review'}</strong></div><div class="drawer-meta"><span>Freshness</span><strong>12 min ago</strong></div><div class="drawer-meta"><span>Owner</span><strong>Platform Enablement</strong></div><div class="drawer-meta"><span>Source</span><strong>Workspace scan</strong></div></div></section><section class="drawer-section"><h3>Why this matters</h3><p class="muted">The selected item affects the active scope. Source provenance and unavailable fields remain explicit instead of being inferred.</p></section><section class="drawer-section"><h3>Actions</h3><div class="inline-actions"><button class="button primary" data-action="open-selected">Open</button><button class="button" data-action="copy-link">Copy link</button><button class="button" data-action="ask-selection">Ask Copilot</button></div></section>`
  }

  function openPalette() {
    if (!els.palette.open) els.palette.showModal()
    state.paletteMode = 'find'
    els.paletteInput.value = ''
    renderPaletteResults('')
    requestAnimationFrame(() => els.paletteInput.focus())
  }

  function renderPaletteResults(query) {
    const q = query.trim().toLowerCase()
    const base = [
      { label: 'Plan summary', meta: 'Work · active scope preserved', icon: 'plan', route: 'work-plan', shortcut: '' },
      { label: 'Timeline', meta: 'Work · delivery sequence and risk', icon: 'timeline', route: 'work-timeline', shortcut: '' },
      { label: 'Projects', meta: 'Portfolio collection', icon: 'project', route: 'projects', shortcut: '' },
      { label: 'Evidence registry', meta: 'Knowledge · proof coverage', icon: 'evidence', route: 'evidence', shortcut: '' },
      { label: 'Sites', meta: 'Publish · readiness and preview', icon: 'globe', route: 'sites', shortcut: '' },
      { label: 'AI Setup', meta: 'File / Setup', icon: 'model', route: 'ai-setup', shortcut: '' },
      { label: 'Open Lenses Copilot', meta: 'Grounded workspace assistance', icon: 'ask', action: 'toggle-copilot', shortcut: '⌘⇧C' }
    ]
    const results = base.filter((item) => !q || `${item.label} ${item.meta}`.toLowerCase().includes(q))
    els.paletteResults.innerHTML = results.length ? results.map((item, index) => `<button class="palette-result ${index === 0 ? 'active' : ''}" ${item.route ? `data-route="${item.route}"` : `data-action="${item.action}"`}><span class="palette-result-icon">${icon(item.icon)}</span><span><strong>${escapeHtml(item.label)}</strong><span>${escapeHtml(item.meta)}</span></span>${item.shortcut ? `<kbd>${item.shortcut}</kbd>` : '<span></span>'}</button>`).join('') : `<div class="empty-state" style="margin:10px auto;padding:18px"><h2>No matching commands</h2><p>Try a route name, action, or switch to Ask.</p></div>`
  }

  function closeMenus() {
    els.fileMenu.hidden = true
    els.sectionMenu.hidden = true
    els.overflowMenu.hidden = true
    document.querySelector('[data-action="file-menu"]')?.setAttribute('aria-expanded', 'false')
    els.mobileSectionTrigger.setAttribute('aria-expanded', 'false')
  }

  function toggleMenu(menu, trigger, position) {
    const willOpen = menu.hidden
    closeMenus()
    if (willOpen) {
      menu.hidden = false
      trigger?.setAttribute('aria-expanded', 'true')
      if (position) Object.assign(menu.style, position)
      requestAnimationFrame(() => menu.querySelector('button')?.focus())
    }
  }

  function toast(title, body = '') {
    const node = document.createElement('div')
    node.className = 'toast'
    node.innerHTML = `<strong>${escapeHtml(title)}</strong>${body ? `<span>${escapeHtml(body)}</span>` : ''}`
    els.toastRegion.appendChild(node)
    setTimeout(() => node.remove(), 3600)
  }

  function handleAction(action, target) {
    switch (action) {
      case 'file-menu': toggleMenu(els.fileMenu, target); break
      case 'workspace-menu': toast('Workspace switcher', 'The production control should preserve route and validate unsaved work.'); break
      case 'open-palette': openPalette(); break
      case 'toggle-copilot': state.drawer === 'copilot' ? closeDrawer() : openDrawer('copilot'); break
      case 'close-drawer': closeDrawer(); break
      case 'ribbon-more': toggleMenu(els.overflowMenu, target); break
      case 'back': history.back(); break
      case 'forward': history.forward(); break
      case 'health': openDrawer('details', 'Workspace health'); break
      case 'notifications': openDrawer('details', 'Notifications'); break
      case 'account-menu': toast('Account and preferences', 'Density, theme, keyboard, and account settings belong here.'); break
      case 'toggle-nav': toggleNavPane(); break
      case 'show-details': openDrawer('details', routes[state.route].title); break
      case 'density-compact': state.compact = true; storage.setItem('forge-demo-density', 'compact'); render(); break
      case 'density-comfortable': state.compact = false; storage.setItem('forge-demo-density', 'comfortable'); render(); break
      case 'fullscreen': document.documentElement.requestFullscreen?.(); break
      case 'clear-buffer': confirmDanger('Clear diagnostic buffer?', 'This removes locally buffered diagnostic events. Workspace content is not changed.', 'Clear diagnostic buffer'); break
      case 'send-message': toast('Draft sent in prototype', 'Production must show provider progress, grounding, and typed failure state.'); break
      case 'save-setup': toast('Routing saved', 'The effective configuration is now current.'); break
      case 'save-fleet': toast('Fleet settings saved', 'Connection values remain masked.'); break
      case 'test-connection': toast('Connection test complete', 'Granite and Local Ollama responded; remote API remains disabled.'); break
      case 'discover-models': toast('Model discovery complete', '12 models found across 2 enabled sources.'); break
      case 'toggle-switch': target.setAttribute('aria-pressed', target.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); break
      case 'show-attention': openDrawer('details', target.dataset.item || 'Attention item'); break
      case 'milestone-details': openDrawer('details', target.dataset.item || 'Milestone'); break
      case 'matrix-details': openDrawer('details', target.dataset.item || 'Matrix item'); break
      case 'project-details': state.selectedProject = target.dataset.item || target.closest('[data-item]')?.dataset.item; openDrawer('details', state.selectedProject); renderPage('projects'); break
      case 'site-details': state.selectedSite = target.dataset.item || target.closest('[data-item]')?.dataset.item; openDrawer('details', state.selectedSite); break
      case 'server-details': openDrawer('details', target.dataset.item || target.closest('[data-item]')?.dataset.item); break
      case 'evidence-details': openDrawer('details', target.dataset.item || 'Evidence'); break
      case 'search-result': openDrawer('details', target.dataset.item || 'Search result'); break
      case 'ask-selection': closeDrawer(false); openDrawer('copilot'); break
      case 'new-board': toast('New board flow', 'Use one staged modal: scope, template, ownership, review.'); break
      case 'choose-template': openDrawer('details', 'Board templates'); break
      case 'new-session': openDrawer('details', 'New hydration session'); break
      case 'add-server': openDrawer('details', 'Add Fleet server'); break
      case 'add-source': openDrawer('details', 'Add model source'); break
      case 'probe-server': toast('Probe complete', 'The selected runner responded; latency and timestamp are shown in its row.'); break
      case 'scan-lan': toast('LAN scan complete', 'One unconfigured runner was found.'); break
      case 'rescan': case 'refresh': toast('Data refreshed', 'Freshness labels now show the source and exact scan age.'); break
      case 'export': case 'export-snapshot': toast('Snapshot prepared', 'The production export should state scope, freshness, and redactions.'); break
      case 'copy-json': case 'copy-support': case 'copy-link': case 'copy-url': case 'copy-path': toast('Copied', 'Sensitive values are excluded.'); break
      case 'attention': case 'activity': case 'portfolio': case 'story': case 'sources': case 'wbs': case 'roadmaps': case 'readiness': case 'decisions': case 'agents': case 'blueprints': case 'foundry': case 'reference': case 'continue': case 'posts': case 'pipeline': case 'environments': case 'project-dashboard': case 'project-charts': case 'project-strategy': case 'project-notes': case 'compare-projects': case 'shortcuts': case 'connectors': case 'docs-health': case 'agent-runtime': case 'version': case 'release-notes': case 'licenses':
        toast('Focused destination', 'In production this command opens its existing route or contextual surface without duplicating the page header.'); break
      case 'ask-workspace': case 'ask-plan': case 'ask-project': case 'ask-evidence': case 'ask-results': case 'draft-selection': case 'draft-release': openDrawer('copilot'); break
      case 'compare': openDrawer('details', 'Scenario comparison'); break
      case 'table-alternative': openDrawer('details', 'Accessible table view'); break
      case 'new-thread': toast('New thread', 'A new page-owned Copilot thread would be created.'); break
      case 'capture-bundle': toast('Support bundle captured', 'Review redactions before export.'); break
      case 'open-selected': toast('Opened selected item'); break
      default: toast('Prototype command', 'The UX contract defines placement and behavior; production wiring must reuse the existing action.');
    }
  }

  function toggleNavPane() {
    const isHidden = els.navPane.hidden
    if (isHidden) {
      els.navPane.hidden = false
      els.navPane.innerHTML = `<span class="eyebrow">Optional pane</span><h2>${routes[state.route].section === 'knowledge' ? 'Knowledge tree' : 'Navigation'}</h2><p class="muted">This pane appears only when a real hierarchy or selection list is needed. It is not a duplicate route sidebar.</p><ul class="simple-list"><li style="padding:8px 0"><strong>Current scope</strong></li><li style="padding:8px 0">Recent items</li><li style="padding:8px 0">Saved views</li></ul>`
      toast('Navigation pane opened', 'At narrower widths this becomes an overlay instead of squeezing the main canvas.')
    } else {
      els.navPane.hidden = true
    }
  }

  function confirmDanger(title, body, label) {
    const okay = window.confirm(`${title}\n\n${body}`)
    if (okay) toast(label, 'Prototype confirmation complete.')
  }

  document.addEventListener('click', (event) => {
    const routeTarget = event.target.closest('[data-route]')
    if (routeTarget) {
      event.preventDefault()
      if (els.palette.open) els.palette.close()
      navigate(routeTarget.dataset.route)
      return
    }
    const modeTarget = event.target.closest('[data-ribbon-mode]')
    if (modeTarget) {
      event.preventDefault()
      setRibbonMode(modeTarget.dataset.ribbonMode)
      return
    }
    const setupTab = event.target.closest('[data-setup-tab]')
    if (setupTab) {
      state.setupTab = setupTab.dataset.setupTab
      renderPage('ai-setup')
      return
    }
    const actionTarget = event.target.closest('[data-action]')
    if (actionTarget) {
      event.preventDefault()
      handleAction(actionTarget.dataset.action, actionTarget)
      return
    }
    if (!event.target.closest('.menu-popover') && !event.target.closest('[aria-haspopup="menu"]')) closeMenus()
  })

  els.drawerScrim.addEventListener('click', () => closeDrawer())
  els.ribbonCollapse.addEventListener('click', () => {
    state.ribbonCollapsed = !state.ribbonCollapsed
    storage.setItem('forge-demo-ribbon-collapsed', state.ribbonCollapsed ? '1' : '0')
    render()
  })
  els.mobileSectionTrigger.addEventListener('click', () => toggleMenu(els.sectionMenu, els.mobileSectionTrigger))
  els.paletteInput.addEventListener('input', (event) => renderPaletteResults(event.target.value))
  document.querySelectorAll('[data-palette-mode]').forEach((button) => button.addEventListener('click', () => {
    document.querySelectorAll('[data-palette-mode]').forEach((item) => item.setAttribute('aria-selected', String(item === button)))
    state.paletteMode = button.dataset.paletteMode
    renderPaletteResults(els.paletteInput.value)
  }))

  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      openPalette()
    }
    if (event.key === 'Escape') {
      if (!els.fileMenu.hidden || !els.sectionMenu.hidden || !els.overflowMenu.hidden) closeMenus()
      else if (state.drawer) closeDrawer()
    }
  })

  window.addEventListener('hashchange', () => {
    state.route = getHashRoute()
    state.ribbonMode = null
    render()
  })

  render()
})()
