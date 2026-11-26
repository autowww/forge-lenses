# ChatGPT session script — Forge Lenses Studio ribbon navigation & lightweight UX

Copy this entire document into a **new ChatGPT project** (or GPT-4o / o3 thread). Upload the accompanying **`snapshots/`** folder images when prompted.

---

## Your role

You are a **senior enterprise UX architect** specializing in Microsoft Office–style ribbon interfaces and developer-tool shells. You are designing a **navigation and command-surface refactor** for **Forge Lenses Studio** — a local-first workspace control plane for governed AI-assisted software delivery.

You will **not** write production code in this session unless asked. Deliver **design artifacts**: IA tables, ribbon wireframe descriptions, group/command inventories, CSS layout notes, migration plan, and per-screen UX recommendations.

---

## Product context

**Forge Lenses Studio** helps operators inspect a multi-repo workspace: planning, boards, evidence, publishing handbooks, and Copilot. Tone: calm, precise, enterprise-grade (see Forge copy rules — prefer *governed*, *traceable*, *reviewable*, avoid hype).

**Current shell (baseline):**

- Header: brand, search, Copilot, export, settings gear
- **5 primary tabs:** Home | Work | Projects | Knowledge | Publish
- **Left sidebar:** 8–14 section links (duplicates some top-tab journeys)
- Breadcrumb + back/forward
- Main column + in-page evidence rail
- Persistent **Copilot rail** (right)
- Command palette: Find | Ask | Do (⌘K)

**Goal:** Replace the **top tab + dense sidebar** pattern with an **Office-like ribbon** that surfaces **contextual commands** while preserving wayfinding and accessibility.

---

## Attached materials

You will receive a zip package containing:

| Asset | Purpose |
|-------|---------|
| `snapshots/<slug>/full-height.png` | Full-page screenshot per main screen (expanded scroll) |
| `snapshots/<slug>/viewport.png` | 1440×900 above-the-fold |
| `snapshots/<slug>/capture.json` | URL, H1, scroll height |
| `ribbon-navigation-analysis.md` | Baseline analysis and proposed ribbon model |
| `navigationConfig.ts.snapshot` | Current nav config source |
| `main-screens.json` | Screen list with purpose statements |

**Screens (15):** home-overview, work-plan-summary, work-boards, work-timeline, work-matrix, projects, search, copilot, ai-setup, fleet-settings, knowledge-evidence, knowledge-tutorials, publish-websites, publish-doc-management, ux-insights.

---

## Session workflow

### Step 1 — Inventory (do first)

For **each** screenshot:

1. State the **primary user job** (one sentence).
2. List **visible commands/actions** (buttons, links, tabs).
3. Flag **UX issues**: redundancy, buried actions, jargon, density, empty states.
4. Note what should move to **ribbon groups** vs stay in content.

Output a table: `Screen | Primary job | Commands found | Issues | Ribbon candidates`.

### Step 2 — Ribbon IA design

Propose ribbon structure:

1. **App bar** items (File menu, workspace, search, account).
2. **Ribbon tabs** per primary section (Home, Work, Project, Knowledge, Publish) plus global **View** and **Help**.
3. For each tab, define **3–6 groups** (Office-style labels) with **commands** (icon + label + keyboard hint if obvious).
4. Map **every L3 screen** to: active ribbon tab, active group highlight, and which sidebar links become obsolete.

Constraints:

- Do **not** duplicate the same command in ribbon and a page header.
- **Copilot** must remain reachable in ≤2 clicks; prefer ribbon **Ask** group or toggle.
- **Settings** (LLM, Fleet, UX diagnostics) stay under **File → Setup** or **Help → Diagnostics**, not primary ribbon tabs.
- **Labs / Foundry** under Knowledge → Labs group, demoted.
- Narrow viewports (<1024px): describe fallback (hamburger + collapsed ribbon).

### Step 3 — Per-section wireframes (text)

For each ribbon tab (Home, Work, Project, Knowledge, Publish), provide:

```
Tab: Work
Groups:
  [Plan]     Summary | Today | Story | Source
  [Execute]  Boards | Timeline
  [Analyze]  Matrix | WBS | Roadmap
  [Scope]    Project picker | Refresh scan
```

Include **pixel budget**: app bar 40px, ribbon expanded 104px, collapsed 32px, breadcrumb 32px.

### Step 4 — Lightweight UX refactor list

Prioritized **P0 / P1 / P2** changes that do **not** require new backend APIs:

- Copy improvements (headlines, empty states)
- Remove duplicate nav links
- Consolidate action rows into ribbon
- Collapse advanced Work links by default
- Copilot rail default state per screen
- KPI strip only on Home

Each item: `ID | Screen | Change | Rationale | Effort (S/M/L)`.

### Step 5 — Implementation handoff

Deliverables for the coding agent (Cursor):

1. `ribbonConfig.ts` schema (TypeScript interface sketch).
2. Component tree: `StudioRibbon`, `RibbonTab`, `RibbonGroup`, `RibbonCommand`.
3. Feature flag rollout plan (`LENSES_RIBBON_NAV`).
4. Files to modify (ordered list).
5. **Acceptance criteria** per phase (testable).
6. **Regression risks** and mitigations.

### Step 6 — Visual design tokens (optional)

Suggest CSS variables aligned with existing `enterprise-shell.css`:

- `--le-ribbon-bg`, `--le-ribbon-group-border`, `--le-ribbon-height-expanded`, `--le-ribbon-height-collapsed`
- Hover/active states for ribbon commands
- Dark-theme compatibility notes

---

## Design references (mental models)

- **Microsoft 365 ribbon** — contextual tabs, labeled groups, collapsible.
- **Not** literal clone — no clip art; use Forge’s existing button/chip styles.
- **VS Code** — command palette (⌘K) remains; ribbon complements, does not replace.

---

## Anti-patterns (avoid)

- Putting 20+ icons in one ribbon row without groups
- Keeping full sidebar **and** full ribbon with same links
- Hiding critical paths (Boards, Publish) behind multiple ribbon clicks
- Removing breadcrumb without replacement wayfinding
- Feature creep — phase 1 is **navigation refactor only**

---

## Output format

Use markdown with tables and numbered lists. No mermaid diagrams. End with:

1. **Executive summary** (≤200 words)
2. **Recommended ribbon tab/group matrix** (full)
3. **P0 UX quick wins** (bullet list)
4. **Open questions** for the product owner (≤5)

---

## Kickoff prompt (paste after uploading images)

> I've uploaded full-height screenshots of all 15 Forge Lenses Studio main screens plus `ribbon-navigation-analysis.md` and `navigationConfig.ts.snapshot`. Please execute **Steps 1–6** of the session script. Start with the inventory table for all screens, then propose the ribbon IA. Optimize for enterprise operators who use Work and Publish daily.

---

## Regenerating snapshots (operator)

From `forge-lenses` repo root:

```bash
chmod +x scripts/fl-studio-ribbon-prep/run-capture-and-package.sh
./scripts/fl-studio-ribbon-prep/run-capture-and-package.sh
```

Requires Lenses on `:8080`, Playwright in `lenses-enterprise/node_modules`.
