# B02 — Scoped tokens, light and dark, with Button, Badge and StatePanel

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P2 — Shell and tokens (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: B01 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `workbench/clear-ui-pack/dist/styles.css` — the design source. Lines 1 and 2 hold the light (`:root{…}`) and dark (`[data-theme=dark]{…}`) token values; line 3 holds `.button`, `.badge`, `.empty-state`, `.callout`, `.skeleton` and `.spinner`. The file is minified: read it, do not copy it wholesale.
2. `lenses-enterprise/src/components/page/StatePanel.tsx` if it exists — the legacy panel, for naming only. Do not import it.
3. `lenses-enterprise/src/blueprints-wizard/clarificationMerge.golden.test.ts` lines 1 to 10 — how a test in this repo reads a file from disk.

### Contract excerpt

The new UI lives under `lenses-enterprise/src/features/clear/`. Its CSS must not leak into, or collide with, the legacy `--le-*` styles:

- Every selector in `clear-ui.css` contains a class that starts with `.lc-`. No bare element selector, no `:root`, `html`, `body` or `*` at the start of a selector.
- Every custom property is named `--lc-…`. No `--le-…` appears anywhere in the file.
- Tokens are declared on `.lc-root` (light) and on `.lc-root[data-lc-theme='dark']` (dark).
- Every `@keyframes` name starts with `lc-`.

Locked token values (light, dark):

| Token | Light | Dark |
|---|---|---|
| `--lc-bg` | `#f8fafc` | `#070b12` |
| `--lc-surface` | `#ffffff` | `#111827` |
| `--lc-text` | `#0b1220` | `#f8fafc` |
| `--lc-muted` | `#526173` | `#b6c0cf` |
| `--lc-accent` | `#a34c0a` | `#fbbf24` |
| `--lc-border` | `#dce2e8` | `#303d50` |

Port the remaining pack tokens with the same rename (`--sidebar` becomes `--lc-sidebar`, and so on for `subtle`, `accent-hover`, `accent-soft`, `accent-border`, `green`, `green-soft`, `blue`, `blue-soft`, `red`, `red-soft`, `purple`, `purple-soft`, `shadow`, `radius`, `sans`, `mono`), in both themes where the pack defines both. Add, on `.lc-root` only: `--lc-sidebar-width: 184px`, `--lc-topbar-height: 56px`, and the spacing scale `--lc-space-1` to `--lc-space-8` as `4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`, `40px`.

Write the CSS readable (one declaration per line), not minified.

## Allowlist

- `lenses-enterprise/src/features/clear/styles/clear-ui.css` — new
- `lenses-enterprise/src/features/clear/styles/clear-ui.test.ts` — new
- `lenses-enterprise/src/features/clear/ui/Button.tsx` — new
- `lenses-enterprise/src/features/clear/ui/Badge.tsx` — new
- `lenses-enterprise/src/features/clear/ui/StatePanel.tsx` — new
- `lenses-enterprise/src/features/clear/ui/primitives.test.tsx` — new

## Denylist

- Any file not in the allowlist, including `lenses-enterprise/src/index.css`, `main.tsx`, `STATUS.md`, `ORDER.txt`, other leaf files and this file. Nothing imports `clear-ui.css` yet; leaf B03 does that.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion.
- Importing anything from `src/components/`, `src/styles/` or any `le-` class into the new files. No new npm dependency.
- Prototype data or keys (`LENSES_SEED`, `lenses-clear-v1`, `example.org`), timers, `sessionStorage`.
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `clear-ui.css` contains, all scoped as above:
  - the token blocks;
  - a base rule on `.lc-root` (`background: var(--lc-bg)`, `color: var(--lc-text)`, `font-family: var(--lc-sans)`, `font-size: 16px`, `line-height: 1.5`) and `box-sizing: border-box` for `.lc-root` and its descendants (written as `.lc-root, .lc-root *, .lc-root *::before, .lc-root *::after`);
  - a visible focus ring for interactive elements inside `.lc-root` (`outline: 3px solid var(--lc-blue); outline-offset: 3px` on `:focus-visible`);
  - `.lc-sr-only` (visually hidden, still read by screen readers);
  - `.lc-button` with modifiers `--primary`, `--quiet`, `--danger`, `--compact`, a disabled style, and `.lc-button__reason` (13 px, muted, shown next to a disabled button);
  - `.lc-badge` with tone modifiers `--neutral`, `--amber`, `--blue`, `--green`, `--red`, `--purple`;
  - `.lc-state` with modifiers `--loading`, `--empty`, `--error`, `--stale`, and `.lc-state__title`, `.lc-state__description`, `.lc-state__action`, `.lc-spinner`;
  - `@keyframes lc-spin`;
  - a `@media (prefers-reduced-motion: reduce)` block that removes animation and transition inside `.lc-root`.
- `Button.tsx` exports `Button`, a `forwardRef<HTMLButtonElement, ButtonProps>`. `ButtonProps` is the native button props plus `variant?: 'default' | 'primary' | 'quiet' | 'danger'`, `compact?: boolean`, `disabledReason?: string`. `type` defaults to `'button'`. Classes: `lc-button`, plus `lc-button--<variant>` when the variant is not `default`, plus `lc-button--compact`, plus any `className` passed in. When `disabledReason` is a non-empty string the button is `disabled`, the reason is rendered as visible text in a `span.lc-button__reason` directly after the button, and the button's `aria-describedby` points at that span (`useId`). Without a reason no span is rendered.
- `Badge.tsx` exports `Badge` (`tone?: BadgeTone`, default `'neutral'`; renders `span.lc-badge.lc-badge--<tone>`), the type `BadgeTone`, and `stateTone(state: string): BadgeTone`: `draft` neutral, `planning` blue, `awaiting_approval` amber, `ready` blue, `running` blue, `blocked` red, `in_review` purple, `docs_stale` amber, `release_ready` green, `shipped` green, `closed` neutral, anything else neutral. Keep the table as data.
- `StatePanel.tsx` exports `StatePanel` with props `variant: 'loading' | 'empty' | 'error' | 'stale'`, `title: string`, `description?: string`, `action?: ReactNode`, `headingLevel?: 2 | 3` (default 2). It renders `div.lc-state.lc-state--<variant>`; the title in an `h2` or `h3` with class `lc-state__title`; the description in a `p`; the action in `div.lc-state__action`. `loading` has `role="status"` and `aria-busy="true"` and shows a `span.lc-spinner` with `aria-hidden="true"`; `error` has `role="alert"`; `stale` has `role="status"`; `empty` has no role.
- No file is over 200 lines except the CSS.

**Named tests** in `styles/clear-ui.test.ts` (read the CSS file from disk with `node:fs`; strip `/* … */` comments before parsing):

- `every selector is scoped to an lc class` — for every rule outside `@keyframes`, each comma-separated selector contains `.lc-`.
- `no global selector starts a rule` — no selector starts with `:root`, `html`, `body` or `*`.
- `every custom property is in the lc namespace` — every `--name:` declaration and every `var(--name` reference starts with `--lc-`; the text `--le-` does not occur.
- `light tokens match the locked table` and `dark tokens match the locked table` — the six rows above, read from the `.lc-root` block and from the `.lc-root[data-lc-theme='dark']` block (accept single or double quotes, and `#fff` is not accepted for `#ffffff`: write the six-digit form).
- `layout constants are declared` — `--lc-sidebar-width: 184px`, `--lc-topbar-height: 56px`, and the eight spacing values.
- `keyframes are namespaced` — every `@keyframes` name starts with `lc-`.
- `reduced motion is honoured` — the file has a `prefers-reduced-motion: reduce` block.

**Named tests** in `ui/primitives.test.tsx` (`@testing-library/react`):

- `Button defaults to type button and the base class`.
- `Button applies variant, compact and extra class names`.
- `Button forwards its ref and native props` — `onClick` fires; `ref.current` is the button element.
- `Button with a disabled reason is disabled and described by the visible reason` — the reason text is in the document, `aria-describedby` resolves to it, and a click does not call `onClick`.
- `Button without a reason renders no reason element`.
- `Badge renders the tone class and defaults to neutral`.
- `stateTone maps every known state and falls back to neutral` — all eleven states plus `'nonsense'`.
- `StatePanel loading is a busy status with a hidden spinner`.
- `StatePanel error is an alert` and `StatePanel stale is a status` and `StatePanel empty has no role`.
- `StatePanel renders title, description and action, and honours the heading level`.

**Expected red-first failure:** both test files fail to import the modules under test (the CSS file and the three components do not exist yet).

## Do

1. Write both test files with every named test. Run the check command from `lenses-enterprise/`. Confirm it fails for the expected reason and keep the output.
2. Write `clear-ui.css`, then the three components.
3. Run the check command until green, then the lint command, then the gate command.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/styles/clear-ui.test.ts src/features/clear/ui/primitives.test.tsx
```

Then, from `lenses-enterprise/`:

```
npx eslint src/features/clear
```

Then the gate, from the repository root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh B02
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: B02
RESULT: green | red
FILES CHANGED:
- path (new|edit, +N/-M)
RED OUTPUT (before implementation):
<last 15 lines>
GREEN OUTPUT (check command):
<last 15 lines>
LINT OUTPUT:
<last 10 lines, or "clean">
GATE OUTPUT:
<last 10 lines>
DEVIATIONS FROM THE LEAF:
- none | what and why
OPEN QUESTIONS:
- none | question
```

## Adjust

- If the check is red after your implementation, fix the implementation inside the allowlist. Do not touch the tests' assertions.
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
