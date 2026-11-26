# Lenses — clear delivery prototype

A lightweight, clickable redesign of Forge Lenses Studio based on `lenses-ux-external-pack-20261125.zip` and its destination interface contract. Updated 26 November 2026 with requirements flow and agent process maps.

## Open it

- Open `lenses-clear-prototype.html` directly in a modern browser. It is self-contained, works offline, and needs no installation.
- Or open `dist/index.html` to work with separate HTML, CSS, JavaScript, and sample-data files.
- For a local HTTP preview, run `python3 -m http.server 8080 --directory dist` from this folder, then open `http://localhost:8080`.

No dependencies, external fonts, CDNs, images, or API connections are required. Sample changes persist in browser local storage when available. File-origin storage behavior depends on the browser; use the local HTTP option for consistent persistence. Browser clipboard restrictions fall back to selectable text.

## Try this first

1. Scan the five-stage **Requirements → Flow**. Click **Add source citations to market insights** (REQ-142).
2. Open **Plan**, approve the plan, and assign **Builder**.
3. The sample workcell completes after a few seconds. Open **Review** and approve the evidence.
4. Prepare a release, choose an environment, and approve the sample release.
5. Open **Ship → Pipeline** to see the release linked to its requirement.

Other useful paths: create a requirement; search with Ctrl/⌘ K; refresh stale documentation on REQ-139; resolve the failed gate on REQ-137; link the unassigned run in Agents; inspect the working-tree issue in Repos; switch Flow/List; group the flow into Repository or Agent swimlanes; collapse a lane; click a stage to inspect its queue; trace a requirement through Agents; use Focus to maximize the map; change light/dark theme. **Guide & shortcuts** includes loading, empty, error, and stale-state previews. **Settings → Features → Reset sample workspace** restores the fixture.

## What changed

Four destinations: Requirements, Agents, Repos, Ship. Settings lives at the bottom. The first screen shows a connected sequence: Define → Plan → Build → Review → Release. Flow is the default; optional repository or agent swimlanes expose responsibility without making the main workspace taller by default. Agents is a three-lane process map: People, Agents, Workcells, with directed handoffs, approval decisions, and a fix-and-retest loop. One requirement keeps its overview, plan, agent result, evidence, and release together. A compact next-step banner tells the operator what to do. Search, discussions, logs, and advanced details open when needed.

There is no landing dashboard, persistent copilot rail, duplicated ribbon navigation, or default grid of performance cards. Cards and list rows use readable titles, status, and a concrete next action. The requirement lifecycle is its only section navigation. A process step opens its queue and handoff details below the map. On mobile the same four destinations become a bottom navigation bar and each requirement section occupies one screen.

## What is included

| File | Purpose |
|---|---|
| `lenses-clear-prototype.html` | Complete offline prototype in one file |
| `dist/index.html` | Application entry point |
| `dist/styles.css` | Reusable tokens, components, layout, responsive rules |
| `dist/flow-ui.css` | Compact full-width layout, cards, flow, process map, focus and responsive rules |
| `dist/flow-ui.js` | Requirements flow, grouping, lifecycle, process topology, queues and trace selection |
| `dist/data.js` | Clearly labelled sample requirements, runs, repos, releases |
| `dist/app.js` | Routing, screens, dialogs, state transitions, interaction handlers |
| `docs/UX-REBUILD.md` | Design decisions, component boundaries, behavior and acceptance criteria |
| `docs/IMPLEMENTATION-PROMPT.md` | Prompt for implementing the redesign in the existing repository |
| `docs/flow-map.json` | Phase/status mapping, three responsibility lanes, node ownership and directed connections |
| `docs/screen-map.json` | New routes and mapping to stable contract slots |
| `docs/legacy-route-map.json` | Every one of the 64 existing screen routes with its supplied migration disposition |
| `docs/interaction-contract.json` | Status/action transitions and production invariants |
| `docs/source-interface.to-be.json` | Unmodified destination contract from the uploaded pack |
| `docs/QA.md` | Checks performed and prototype limitations |
| `scripts/build-standalone.py` | Rebuild the single-file prototype from `dist` |

## Boundaries

This is a UI reference, not a production delivery system. Planning, checks, execution, evidence, connections, and deployments are simulations. Sample Element room addresses use `example.org`. No message is sent, code executed, provider contacted, repository modified, or deployment triggered by the prototype's controls. The actual production responsibilities remain: **Lenses shows and approves; the workcell executes; Element carries execution replies.**

The supplied pack records 64 current screens and seven destination screen types. This prototype implements those seven core types and their main sections; it does not reproduce every optional legacy module. The migration inventory preserves those modules and their disposition so the rebuild does not accidentally delete them.

The UI files are intentionally framework-free for easy review and reuse. Port the components into your existing React app and bind them to existing contracts. Do not copy the fixture storage, fake timers, or sample evidence into production.
