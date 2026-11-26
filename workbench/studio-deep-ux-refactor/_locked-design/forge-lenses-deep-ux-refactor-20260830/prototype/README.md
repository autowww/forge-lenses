# Offline reference prototype

This folder demonstrates the target Forge Lenses Studio shell and page hierarchy without a build step or backend. It is a **behavioral and spatial reference**, not production application code.

## Open it

Open `index.html` in a modern Chromium, Edge, Firefox, or Safari browser. The prototype has no network dependencies.

For a local HTTP origin:

```bash
python3 -m http.server 8765 --directory prototype
```

Then open `http://127.0.0.1:8765/index.html#home`.

## Routes represented

- `#home`
- `#work-plan`
- `#work-boards`
- `#work-timeline`
- `#work-matrix`
- `#projects`
- `#search`
- `#copilot`
- `#ai-setup`
- `#fleet`
- `#evidence`
- `#tutorials`
- `#sites`
- `#doc-management`
- `#ux-insights`

## Behaviors to exercise

- Switch sections in the section strip or mobile section menu.
- Collapse and expand the contextual ribbon.
- Use **Ctrl/Cmd+K** to open the shared Find / Ask / Do palette.
- Open Copilot as an optional drawer and close it with **Escape**.
- Open item details from attention rows, tables, timeline bars, and matrix cells.
- Resize from desktop to compact and mobile widths to see command prioritization, overflow, one-column reflow, and overlay behavior.
- Use the View command mode to switch density or reveal the optional navigation pane.

Most commands intentionally show a toast or reference drawer rather than fabricating backend behavior. Navigation commands are wired; data mutations are not.

## Files

- `index.html` — semantic shell and overlays
- `styles.css` — target visual system and responsive composition
- `app.js` — route, ribbon, drawer, palette, and representative page behavior
- `qa_playwright.py` — repeatable route/viewport and interaction smoke test
- `screenshots/` — rendered desktop, compact, and mobile evidence

## Re-run QA

The included test uses Python Playwright plus a local Chromium executable:

```bash
python3 prototype/qa_playwright.py
```

It verifies all 15 routes at 1440×900, 1024×768, and 390×844; exercises core shell interactions; recreates selected screenshots; and writes `validation-results.json` at the package root.

The test loads the files with `page.set_content()` so it remains usable in locked-down environments that block `file://` and localhost navigation. On a normal development machine, the prototype can still be opened directly or served over HTTP.

## Production boundary

The real implementation must reuse the repository router, data hooks, permissions, telemetry, design-system primitives, query-parameter preservation, feature flags, and existing actions. Use `07-cursor-master-prompt.md` and `06-implementation-handoff.md` rather than transplanting this vanilla JavaScript prototype wholesale.
