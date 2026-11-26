# 05 — Responsive behavior, accessibility, content, and visual system

## 1. Responsive shell contract

The shell must change composition at breakpoints; it must not preserve four compressed columns and merely reduce type size.

| Window width | Ribbon | Navigation pane | Details / evidence | Copilot | Main-surface rule |
|---|---|---|---|---|---|
| `>=1920 px` | Expanded or remembered collapsed | Inline only for real hierarchy | One inline pane permitted | A second inline pane permitted only after explicit open | Main remains at least 1,080 px |
| `1366–1919 px` | Expanded by default; collapsible | Inline only on hierarchy-heavy routes; otherwise overlay | Overlay drawer | Overlay drawer; mutually exclusive with details | Main normally receives full remaining width |
| `1024–1365 px` | Compact ribbon: section strip + one command row | Overlay | Overlay | Overlay | No permanent side columns |
| `768–1023 px` | Section selector + command bar/overflow | Full-height overlay sheet | Full-height overlay sheet | Full-height overlay sheet | Tables become structured list rows where needed |
| `<768 px` | App bar + current-section menu + primary command + overflow | Full-screen sheet | Full-screen route/sheet | Full-screen route/sheet | One-column task flow; no miniaturized desktop canvas |

### Width invariants

1. The primary work surface must never be narrower than 720 px on a desktop layout. Below that threshold the shell switches composition.
2. At 1440 px, neither Copilot nor the details/evidence surface is inline by default.
3. At widths below 1920 px, opening Copilot closes details/evidence and opening details/evidence closes Copilot. Preserve the user’s unsaved content and announce the pane switch.
4. The ribbon command row never wraps. Lower-priority commands move into the group overflow, then the ribbon overflow.
5. Local collection filters may wrap into a second line only when this does not push the primary visualization below the first viewport. Otherwise they collapse into `Filters`.

## 2. Breakpoint behavior by component

### App bar

| Width | Behavior |
|---|---|
| `>=1366` | Brand, back/forward, workspace switcher, unified search/command field, freshness/health, notifications/account, Copilot launcher |
| `1024–1365` | Brand icon, workspace name, search icon/compact field, health, account, Copilot |
| `<1024` | Menu, compact product identity, active scope, search, overflow/account |

The workspace switcher may truncate but must expose the full value in its accessible name and tooltip. Global search remains available in one action at every width.

### Section strip

- On desktop, display `Home`, `Work`, `Projects`, `Knowledge`, `Publish`, followed by `View` and `Help` at the end.
- At 768–1023 px, display the current section as a selector plus direct access to the two most recently used sections in overflow.
- Below 768 px, use a labelled `Sections` menu. Do not create a horizontally scrolling pseudo-tab strip.

### Ribbon command panel

- Expanded desktop height: 68 px command panel plus 32 px section strip.
- Collapsed desktop: section strip only; invoking a section reveals a temporary command panel when required.
- Tablet/mobile: one visible primary command, up to two compact secondary commands, and `More commands`.
- Preserve command labels. Do not switch the entire ribbon to unlabeled icons; icons support recognition but are not the only identifier.

### Breadcrumb / context line

- Desktop: breadcrumb, scope, freshness, and page state share a 28–32 px line.
- Tablet: breadcrumb shortens to parent + current page; scope becomes a chip/control.
- Mobile: show current page and a back affordance. Full breadcrumb moves into page information.

### Data surfaces

- Timelines, matrices, and evidence graphs keep their own two-dimensional scroll container; the whole document must not become horizontally scrollable.
- Tables use column priority. Essential columns remain; secondary columns move into the row details disclosure.
- Card fallback is permitted only when it improves comprehension. A table should not become a wall of identical cards.

## 3. Keyboard model

### Global shortcuts

| Shortcut | Result |
|---|---|
| `Ctrl/Cmd+K` | Open unified find/ask/do palette |
| `/` when focus is not in an input | Focus global search, where platform conventions permit |
| `Alt` or platform-specific access-key trigger | Reveal ribbon key tips in a later phase; never required for phase-one usability |
| `Esc` | Close the topmost transient surface: menu → dialog → drawer → palette |
| `Ctrl/Cmd+Shift+C` | Optional Copilot toggle only if this does not conflict with the host shell |

Every shortcut must be discoverable in a tooltip, menu, or command palette and must respect platform conventions. Do not intercept browser or assistive-technology shortcuts.

### Section navigation

The section strip changes routes and therefore uses semantic links in a labelled `<nav>`. Expected keyboard behavior is normal link behavior:

- `Tab` moves through reachable links and controls.
- `Enter` activates the focused link.
- The current route has `aria-current="page"`.
- Arrow-key-only tab behavior is not applied to these links.

### True tabs

Use the ARIA tabs pattern only where switching changes a panel in place, such as `Sources / Models / Routing / Diagnostics` inside AI Setup:

- container: `role="tablist"` with an accessible label;
- tabs: `role="tab"`, `aria-selected`, `aria-controls`, managed focus;
- panels: `role="tabpanel"`, `aria-labelledby`;
- Left/Right arrows move between horizontal tabs; Home/End go first/last;
- automatic activation is acceptable only when the panel is instant and does not trigger expensive work.

### Toolbars and ribbon groups

Each command group is a labelled toolbar. Use either standard Tab order or a well-tested roving focus implementation; do not mix the models unpredictably.

Recommended phase-one model:

1. `Tab` enters each ribbon group once.
2. Left/Right arrows move between enabled commands within that group.
3. Home/End move to the first/last command in the group.
4. `Tab` exits to the next group.
5. Menus and split buttons use Down Arrow to open; `Esc` returns focus to the invoker.
6. Disabled commands remain understandable through adjacent context or a reason in the tooltip; avoid long sequences of disabled controls.

### Grids and canvases

- A matrix uses a documented grid keyboard model and offers an explicit `Leave grid` route through `Esc` or a preceding/following focus target.
- Timeline, graph, and chart views provide an equivalent table/list view.
- Selection is not conveyed only through focus; `aria-selected` or checkbox state is explicit.

## 4. Focus and modal behavior

- All interactive elements have a visible focus indicator with at least a 2 px effective outline and sufficient contrast against adjacent colors.
- Drawers and dialogs trap focus only while modal. Inline panes do not trap focus.
- Opening a drawer sends focus to its heading or first meaningful control. Closing returns focus to the invoker.
- Route changes place focus on the new page H1 after the navigation event is announced.
- Do not autofocus a chat composer, search field, or destructive action on ordinary page load.
- Sticky headers must not obscure the focused element; apply appropriate `scroll-padding-top`.

## 5. Landmark and heading contract

Each route has exactly one visible H1 matching the page identity.

```html
<header role="banner">…</header>
<nav aria-label="Studio sections">…</nav>
<div aria-label="Commands for Work">…</div>
<nav aria-label="Breadcrumb">…</nav>
<main id="main-content" tabindex="-1">
  <h1>Plan summary</h1>
  …
</main>
<aside aria-label="Selected milestone details">…</aside>
```

Rules:

- Product identity such as `Forge Studio` is not the route H1.
- Headings describe information hierarchy, not typography.
- Repeated cards use list/table semantics and do not each create a competing H2 unless they form real sections.
- Include a first-focusable `Skip to main content` link and, on complex canvases, `Skip to filters` / `Skip to results` where useful.

## 6. Status and state model

Every data-bearing screen should implement the same truthful state grammar.

| State | Required UI |
|---|---|
| Initial / not configured | Explain what source or setup is missing and provide one primary next action |
| Loading | Skeleton aligned to the final layout; page identity and available controls remain stable |
| Empty | Explain what is absent in the current scope and how to populate or broaden it |
| Partial | Identify unavailable sources/fields and mark affected metrics; never silently present a complete-looking total |
| Stale | Show data age and source; offer refresh where available |
| Error | State what failed, which content remains valid, and a retry or diagnostics path |
| Success | Confirm the result without creating a permanent success banner |
| Saving / queued | Show progress honestly; prevent accidental duplicate submission |
| Unsaved changes | Persistent but calm indicator plus Save/Discard; route-leave confirmation |

### Freshness format

Use a compact relative value plus exact timestamp on hover/details:

- `Scanned 12 min ago`
- `Updated yesterday, 16:42`
- `Never scanned`
- `3 of 5 sources current`

Avoid the vague labels `Live`, `Recent`, or `Up to date` without a defined threshold.

## 7. Content design system

### Page header pattern

```text
Plan summary                                  [Refresh]
Assess milestones, blockers, ownership, and dependencies for Apollo.
Apollo / Q3 modernization · Scanned 12 min ago · Partial evidence
```

- H1: concrete noun/task, 2–5 words.
- Outcome line: one sentence describing what the operator can determine or do.
- Context line: scope, freshness, and state—not marketing copy.
- At most one primary page action. Ribbon commands are not repeated in the page header.

### Command labels

Use verb + object for actions and nouns for destinations/views:

| Prefer | Avoid |
|---|---|
| `New board` | `Create` without object |
| `Refresh scan` | `Sync now` when the operation is a scan |
| `Open evidence` | `View` in a repeated card wall |
| `Test connection` | `Try it` |
| `Save routing` | `Apply` when the scope is unclear |
| `Archive session` | `Remove` when the data is retained |

Use sentence case. Keep labels stable across ribbon, palette, menu, tooltip, and telemetry.

### Empty-state formula

1. **What happened:** `No boards in Apollo`.
2. **Why it may be expected:** `Boards appear after one is created or imported for this scope.`
3. **Primary recovery:** `New board`.
4. **Secondary alternative:** `Choose template` or `Clear filters`.
5. Optional governed detail: access/source constraints in a disclosure, not a wall of policy copy.

### Destructive language

- Name the object and consequence: `Clear diagnostic buffer`.
- Separate destructive commands visually and structurally.
- Require confirmation when the result is not immediately reversible.
- Confirmation buttons repeat the specific action, not generic `OK`.

### AI language

Prefer `Grounded in 12 selected sources`, `Provider unavailable`, `Draft response`, and `Review before applying`. Avoid implying certainty or autonomous action that the system cannot verify.

## 8. Visual hierarchy and tokens

The target remains compatible with the current Forge visual identity but replaces low-contrast grey-on-grey density with clearer surface roles.

```css
:root {
  --le-space-1: 4px;
  --le-space-2: 8px;
  --le-space-3: 12px;
  --le-space-4: 16px;
  --le-space-5: 20px;
  --le-space-6: 24px;
  --le-space-8: 32px;

  --le-appbar-height: 44px;
  --le-section-strip-height: 32px;
  --le-ribbon-panel-height: 68px;
  --le-ribbon-height-expanded: 100px;
  --le-ribbon-height-collapsed: 32px;
  --le-context-line-height: 30px;

  --le-content-max: 1680px;
  --le-nav-pane-width: 272px;
  --le-details-pane-width: 360px;
  --le-copilot-pane-width: 400px;
  --le-drawer-max-width: 440px;

  --le-radius-sm: 4px;
  --le-radius-md: 8px;
  --le-radius-lg: 12px;

  --le-control-height-sm: 28px;
  --le-control-height-md: 36px;
  --le-control-height-touch: 44px;

  --le-focus-width: 2px;
  --le-motion-fast: 120ms;
  --le-motion-normal: 180ms;
}
```

Semantic color tokens should map to the existing theme rather than hard-coded status colors:

```css
--le-bg-canvas
--le-bg-surface
--le-bg-subtle
--le-bg-elevated
--le-border-subtle
--le-border-strong
--le-text-primary
--le-text-secondary
--le-text-muted
--le-accent
--le-accent-hover
--le-status-info
--le-status-success
--le-status-warning
--le-status-danger
--le-status-unknown
--le-focus-ring
```

### Surface hierarchy

1. Canvas: page background.
2. Surface: tables, cards, primary groups.
3. Subtle surface: local filter bars and grouped metadata.
4. Elevated surface: menus, drawers, dialogs.
5. Accent: current section, primary action, selected item—not every panel heading.

### Density

- Comfortable is the default: 36 px controls, 44–48 px table rows.
- Compact: 28–32 px controls, 36–40 px rows; available from View and remembered per user.
- Touch environments force at least 44 px targets regardless of density preference.
- Dense information uses alignment and hierarchy, not 11 px text or reduced contrast.

## 9. Data visualization rules

- Every chart states the question it answers and the scope/time window.
- Legends use full terms, not internal codes alone.
- Status is reinforced by label, shape, or pattern; color is never the sole carrier.
- Tooltips are supplementary. Essential values and relationships are keyboard/screen-reader accessible.
- A chart with fewer than two meaningful data points becomes a metric or sentence, not decorative geometry.
- Unknown, zero, not applicable, filtered out, and unavailable are distinct states.
- The Home KPI strip may show a sparkline only when the comparison period is explicit.

## 10. Motion and performance

- Use motion only for state continuity: drawer entry, ribbon collapse, selection change.
- Respect `prefers-reduced-motion`; no essential information depends on animation.
- Keep ribbon and app bar stable during route loading to avoid focus/layout shifts.
- Virtualize project/site/evidence collections and matrices when the real data volume requires it.
- Lazy-load Copilot and heavy visualization code when closed, but preserve an immediate launcher response.

## 11. Responsive acceptance matrix

| Scenario | 1920×1080 | 1440×900 | 1280×800 | 1024×768 | 390×844 |
|---|---|---|---|---|---|
| Home | Optional secondary inline | No rails; concise dashboard | No rails | compact ribbon | one-column actions/attention |
| Work summary | Full two-column core | two-column core | two-column or stacked by content | stacked core | stacked cards/list |
| Timeline | canvas + optional details | full canvas; details overlay | full canvas | command bar + canvas | table/list default, chart optional |
| Matrix | full grid | full grid | full grid | grid with overlay filters | structured list/table alternative |
| Projects/Sites | table + optional preview | table, preview overlay | table | prioritized columns | structured result cards |
| AI Setup | tabbed form, optional diagnostics | tabbed form | tabbed form | compact tabs/selector | staged full-screen steps |
| Copilot | thread list + conversation + context | thread list + conversation | collapsible thread list | thread list overlay | conversation-first full screen |

## 12. Release accessibility gate

The ribbon refactor cannot ship until all of the following pass:

- keyboard-only completion of primary tasks on all 15 canonical routes;
- no focus loss on route change, overflow migration, ribbon collapse, or drawer switch;
- semantic current-section state and one correct H1 per route;
- accessible names for icon buttons and status chips;
- 200% zoom and browser text enlargement without loss of controls or content;
- reflow at 320 CSS px for non-two-dimensional content;
- visible focus with sticky shell layers;
- no color-only status;
- screen-reader announcements for loading, errors, saved state, and drawer replacement;
- reduced-motion support;
- automated accessibility scan plus manual testing of ribbon, menus, grids, dialogs, and Copilot composer.
