# F02 — Requirement workspace

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P6 — Requirement record (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: F01 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/api/requirementActions.ts` — `fetchRequirement`, `RequirementRecord`, `postRequirementAction`. A 4xx does not throw. Each call sends a new `Idempotency-Key`.
2. `lenses-enterprise/src/features/clear/requirement/useRequirement.ts` — `useRequirement(key)` returns `status`, `data`, `error`, `stale`, `refreshing`, `refresh`.
3. `lenses-enterprise/src/features/clear/api/requirements.ts` — `SECTION_IDS`, `SectionId`, `requirementPath`, `NextAction`.
4. `lenses-enterprise/src/features/clear/requirements/RequirementsFlowPage.tsx` — the page head (`lc-page`, `lc-page-head__title`) and the stale notice that disables changes.
5. `lenses-enterprise/src/App.tsx` — `RequirementsFlowPage` is lazy, and the two `requirements/:id` routes still render `RequirementPage`.
6. `lenses/requirements/phase.py` — `SECTIONS` (ids `overview`, `plan`, `agent`, `evidence`, `release`; labels Define, Plan, Build, Review, Release) and `_NEXT_ACTIONS`.
7. `lenses-enterprise/src/features/clear/ui/Button.tsx` — `disabledReason` disables the button and points `aria-describedby` at the reason. A passed `aria-describedby` is kept when `disabledReason` is omitted.
8. `lenses-enterprise/src/features/clear/styles/clear-page.css` — reuse `lc-page`, `lc-page-head`, and `lc-notice`. Do not copy those rules.

### Contract excerpt

The clear UI opens this page at `/requirements/:key` and `/requirements/:key/:section`. The flag-off routes keep `RequirementPage`.

`fetchRequirement` also copies `title`, `epic_id`, and `state_label` (each a string, or `''` when the body has something else) and `sections` (each `{ id: string; label: string; current: boolean }`, or `[]` when the body has no array). A body that already satisfies F01 still returns. Do not throw for a missing title.

`RequirementWorkspace` reads `id` and `section` from the route and calls `useRequirement(decodeURIComponent(id))`.

The page has one `h1`. While loading or in error it reads `Requirement`. When a record is on screen it reads `title`, then `epic_id`, then the key, using the first one that is not empty. No outcome, proposal, spec, or other markdown is rendered. Author text belongs to later leaves, and it must not become an `h1`.

The section navigation is the only way to change section. It is a list of the record's five sections, in order, labeled with the server's labels. The link for the section in the URL has `aria-current="page"`. No other link has `aria-current`. No step is marked done or complete. An address with no section, or with a section that is not one of the five ids, replaces the URL with `requirementPath(key, currentId)`, where `currentId` is the section whose `current` is true, or `overview` when none is. The open section's body is a heading of that label and the sentence `This section is not built yet.`

The next step posts only these ids: `plan.request` → `plan/request`, `plan.approve` → `plan/approve`, `assign` → `assign`, `fix` → `fix`, `docs.refresh` → `docs/refresh`, `evidence.approve` → `evidence/approve`. The body is `{ requirement_revision, plan_revision }` from the record. `evidence.approve` also sends `run_id` and `commit` from `record.run` (each `''` when there is no run). `plan.wait`, `run.follow`, and `none` are text, not a button. `release` is a disabled button and is not posted; its reason is the server's `blocked_reason`, or `Release is not available from this page yet.` when that is empty.

A button is disabled when the action is not enabled, when `can_mutate` is false, when the record is stale, or while a post is in flight. A second click before the first post settles does not call `postRequirementAction` again. A disabled mutating action shows `blocked_reason`. While the record is stale, the notice `Refresh this requirement before changing or approving work.` is the description, and Refresh calls `refresh`. A status `200` whose body has `ok: true` clears any refusal and calls `refresh`. Any other status shows `body.detail` when that is a string, otherwise `The action was not recorded.`, and the record stays. A `409` also calls `refresh`.

A record whose `sections` are not exactly the five ids in that order is the unreadable-record error (`The server returned a requirement this version of Studio cannot read.`), with Try again calling `refresh`.

## Allowlist

- `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.tsx` — new
- `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.test.tsx` — new
- `lenses-enterprise/src/features/clear/styles/clear-record.css` — new
- `lenses-enterprise/src/features/clear/api/requirementActions.ts` — edit, copy the four fields above
- `lenses-enterprise/src/App.tsx` — edit, lazy `RequirementWorkspace` and the two requirement routes

## Denylist

- Any file not in the allowlist, including `requirementActions.test.ts`, `useRequirement.ts`, `http.ts`, `RequirementPage.tsx`, and `RequirementsFlowPage.tsx`.
- Rendering outcome, criteria, a plan, a run, evidence, or a release flow. The section body is the placeholder sentence.
- Posting `release`, `runs/link`, or `element/event`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** the page names the requirement, marks only the open section as current, and one click posts one action with the revisions on the record.

**Named tests** in `RequirementWorkspace.test.tsx`. Mock `./useRequirement` and `../api/requirementActions` so `useRequirement` and `postRequirementAction` are `vi.fn()`. Render with `MemoryRouter` and a location readout, the way `RequirementPage.key.test.tsx` does. Do not call `fetch`.

- `test_the_open_section_is_the_only_current_step` — route `/requirements/alpha%3AM1E3/plan` and a record titled `Ship the ledger` whose current section is `overview`. The only `h1` reads `Ship the ledger`. A navigation named `Requirement sections` has five links, Define, Plan, Build, Review, Release, and only Plan has `aria-current="page"`. The Plan link points at `/requirements/alpha%3AM1E3/plan`. The section shows `This section is not built yet.`
- `test_an_address_without_a_section_opens_the_current_one` — route `/requirements/alpha%3AM1E3` and current section `agent`. The location becomes `/requirements/alpha%3AM1E3/agent`.
- `test_an_unknown_section_opens_the_current_one` — route `/requirements/alpha%3AM1E3/nope` and current section `agent`. The location becomes `/requirements/alpha%3AM1E3/agent`.
- `test_an_enabled_action_posts_once` — `plan.approve` enabled. Two clicks before the post resolves call `postRequirementAction` once, with route `plan/approve` and body `{ requirement_revision: 'aa', plan_revision: 'bb' }`. A resolved `{ status: 200, body: { ok: true } }` calls `refresh`.
- `test_approving_evidence_sends_the_run_and_the_commit` — `evidence.approve` sends `run_id` `run-1` and `commit` `abc` from `record.run`.
- `test_a_refusal_stays_on_the_record` — a resolved `{ status: 409, body: { ok: false, detail: 'The plan has changed.' } }` leaves the `h1` in place, shows that sentence, and calls `refresh`.
- `test_a_stale_record_does_not_post` — `stale: true` shows the refresh sentence, the action button is disabled, and a click does not post.
- `test_release_is_not_posted` — an enabled `release` action renders a disabled button, shows `Release is not available from this page yet.`, and a click does not post.
- `test_loading_and_a_failed_load` — `status: 'loading'` shows `Loading the requirement` and an `h1` of `Requirement`. `status: 'error'` with `error` `The requirement could not be loaded.` shows that sentence, and Try again calls `refresh`.
- `test_the_clear_routes_render_this_page` — `App.tsx` has both `requirements/:id` and `requirements/:id/:section` choosing `RequirementWorkspace` when `lensesClearUiEnabled()` is true and `RequirementPage` otherwise.

**Styles** in `clear-record.css`. Selectors start with `.lc-`. No color literals and no custom properties of its own. `.lc-record-nav` is a five-column grid with `var(--lc-space-2)` gaps and no list markers. `.lc-record-nav__link` is centered, with no underline, `var(--lc-subtle)` background, and `var(--lc-muted)` text. `.lc-record-nav__link[aria-current="page"]` uses `var(--lc-accent-soft)`, `var(--lc-text)`, weight 600, and a 1px `var(--lc-accent-border)` border. At `max-width: 700px` the nav is one column. Do not set `overflow-x` to `auto` or `scroll`.

**Expected red-first failure:** `RequirementWorkspace.test.tsx` fails to resolve `./RequirementWorkspace`.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Widen `fetchRequirement`, add the workspace and the stylesheet, and switch the two routes in `App.tsx`. The lazy import matches `RequirementsFlowPage`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/requirement/RequirementWorkspace.test.tsx src/features/clear/api/requirementActions.test.ts src/features/clear/styles/featureStyles.test.ts
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh F02
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: F02
RESULT: green | red
FILES CHANGED:
- path (new|edit, +N/-M)
RED OUTPUT (before implementation):
<last 15 lines>
GREEN OUTPUT (check command):
<last 15 lines>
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
