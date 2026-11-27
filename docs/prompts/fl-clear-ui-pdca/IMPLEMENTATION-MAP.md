# Implementation map — Forge Lenses clear UI

Where each contract item lands, and what existing code it builds on. Read at the baseline commit on `feature/clear-ui`; Fable refreshes the affected rows at each gate before writing the next phase's leaves.

## Backend

New package `lenses/requirements/`. `lenses/serve.py` (about 6,700 lines) gets two dispatch hooks and no logic.

| Module | Leaf | Public surface | Builds on |
|---|---|---|---|
| `phase.py` | A01 | `PHASES`, `SECTIONS`, `STATE_LABELS`, `PhaseState`, `map_column()`, `section_for_phase()` | column names from `lenses.epic_spec_board.SPEC_FLOW_COLUMNS` |
| `phase.py` | A02 | `NextAction`, `resolve_next_action()` | — |
| `revisions.py` | A03 | `wbs_epic_section()`, `requirement_revision()`, `plan_revision()` | `lenses.wbs_model.HEADING_RE` |
| `read_model.py` | A04 | `split_key()`, `make_key()`, `discover_repos()`, `run_summary()`, `build_requirements_list()` | `build_epic_spec_board_payload`, `lenses.epic_apply.runner.epic_run_dir` and `load_workcell_result`, `lenses.scan.git_info` |
| `record.py` | A05 | `build_requirement_record()` | `build_epic_hub_payload`, `read_model` |
| `http.py` | A06 | `handle_requirements_get()` | pattern of `lenses/deploy_orchestrator/http.py` |
| `keys.py` | (Fable, before D06) | `make_key()`, `split_key()`; the read model re-exports both | — |
| `ledger.py` | D01 | `ledger_path()`, `read_events()`, `append_event()`, `find_by_idempotency_key()` | `.lenses-local/` convention, `keys.split_key` |
| `approvals.py` | D02, D03, D06, D08 | `ActionRefused`, `approve_plan()`, `approve_evidence()`, `approvals_from()`, `evidence_is_approved()`, `plan_approval_is_outdated()` | `ledger.py`, the record from `record.py` |
| `idempotency.py` | D04 | key check, fingerprint, store and replay | — |
| `access.py` | D05 | `RepoAccess`, `open_access()`, `resolve_access()` | `lenses.serve_rbac.project_access_bundle` and `resolve_facilitator_login`, `lenses.shell_actions.client_may_run_shell_actions` |
| `read_model.py`, `record.py`, `http.py` | D09 | the list, the record and the GET handler take access per repository | `access.py` |
| `revisions.py` | D07 | a ticked task does not change `plan_revision` | — |
| `phase.py`, `read_model.py` | D08 | `charged` with an outdated plan approval is `awaiting_approval` | `approvals.py` |
| `mutations.py` | D10 | `handle_requirements_post()`: the pipeline of `_locked-design.md`, and `POST …/evidence/approve` | `access.py`, `idempotency.py`, `approvals.py`, `record.py` |
| `create.py` | E01 | create requirement | `lenses.charge_mutate.scaffold_openspec_change` |
| `actions.py` | E02 to E05, E07, E08 | plan request and approve, assign, fix, docs refresh, run link, Element event (evidence approval is D10) | `apply_epic_spec_transition`, `run_epic_apply`, `run_dual_wiki_refresh`, `lenses.epic_hub_dialog` |
| `runs.py` | E07 | run discovery and linking | `.lenses-local/epic-runs/` |
| `release.py` | H01, H02 | release state machine and endpoint | `lenses/deploy_orchestrator/` (`state.py`, `promote.py`, `rollback.py`, `feature_flag.py`) |
| `process.py` | H03, H04 | process node state, `GET /api/agents/process` | `ledger.py`, `flow-map.json` |

`read_model.py` and `record.py` are separate files so neither approaches the footprint band once approvals, events and release are attached in P4 and P7.

### `serve.py` hook points

- `do_GET`: next to the `/api/deploy` and `/api/environments` hooks (search `handle_environments_get`). Local name for the request path is `path`; the handler must receive the full `self.path` so it can read the query string.
- `do_POST`: next to the `/api/environments` hook (search `handle_environments_post`). Body via `self._read_json_body(max_len=512_000)`; guard via `client_may_run_shell_actions`.

### Existing behavior the read model relies on

- `build_epic_spec_board_payload(workspace_root, repo_hint=, wbs_rel=)` returns `cards[]` with `epic_id`, `title`, `column`, `change_slug`, `change_path`, `charge_status`, `actor`, `validate_ok`, `overlays`, `element_url`. A repository whose profile is not `epic` returns `cards: []`.
- `build_epic_hub_payload(...)` returns `proposal_excerpt`, `spec_excerpt`, `validate_ok`, `validate_summary`, `size_gate`, `dual_wiki`, `apply_run`.
- `scan_openspec_changes` shells out to `openspec validate` with an 8-second timeout and falls back to a file check when the CLI is missing. Unit tests must not depend on the CLI: build fixtures whose fallback result is the one the test needs (a `proposal.md` plus one file under `specs/` is "valid").
- Existing `/api/epic-*` endpoints stay; the Spark view in `PlanPage` still uses them.

### Known hazards in existing code

| Hazard | Where | Handled in |
|---|---|---|
| Runs are keyed by change slug only (`.lenses-local/epic-runs/<slug>/`), so two repositories with the same slug share a run. | `lenses/epic_apply/runner.py` `epic_run_dir` | E07 (`runs.py`): validate the run's repository against the requirement's; negative scenario in the P5 stage |
| Dual-wiki freshness falls back to handbook shells under `~/Code` when a proposal has no `## Dual wiki` table, so staleness can depend on the machine. | `lenses/dual_wiki.py` `_resolve_workspace_paths` | Fixtures always declare the table; E05 reports which shell was checked |
| `openspec validate` runs when the CLI is on `PATH` and a file check is used otherwise, so a change's column can differ between environments. | `lenses/epic_spec_board.py` `_openspec_validate_ok` | Tests pin the file check (`tests/clear_ui_ws.py`); the fixture service runs with a minimal `PATH` |
| `do_GET` routes on a path without its query string. Verified at the start of P7: `serve.py` passes `query=parsed.query` into `handle_deploy_get`, and that function reads the argument. `/api/deploy/state?project=…` is not stuck on `project_required`. | `lenses/serve.py` `/api/deploy` hook | Closed. No leaf. |

### Known gaps after the ledger and guards (P4)

Import order of the package, with no cycle: `keys` ← `ledger` ← `approvals` ← `read_model` ← `record` ← `http`, `mutations`. A new module that the read model needs must sit below `read_model` in this order.

| Gap | Effect | Handled in |
|---|---|---|
| `do_OPTIONS` allows the headers `Content-Type, Accept, Cookie` only. | A POST with `Idempotency-Key` from the Vite dev server (another origin, `LENSES_ALLOW_DEV_CORS`) fails its preflight. The built bundle is same-origin and is not affected. | E09, with a test: add `Idempotency-Key` to the allowed headers of the dev-only preflight |
| The next action is computed for a caller who may mutate; a caller who may not gets `allowed: false` and the read-only sentence, whatever the reason was. | A person who only has to sign in is told they have read-only access. | F02 (`NextAction` panel): the record carries `can_mutate`; P10 adds the sign-in hint. The POST already answers `403 sign_in_required` |
| `evidence.approve` is offered as allowed whenever the requirement is in review, and the server refuses with `409 run_not_passed` or `409 no_run` when the run did not pass. | The button can be pressed and then shows a refusal. | E-design for P5: the resolver takes the run into account, so button and guard agree before F02 wires the button |
| A caller without a session on a workspace with an enforced policy gets an empty list and nothing that says why. | Looks like an empty workspace. | P10 (sign-in hint in the shell) |
| The decision lock (F-D-001) is inside the server process. | A second process writing the same ledger (a second Studio on the same workspace, or a future worker) is not excluded. One Studio per workspace is the supported setup. | P7 decides whether the release worker writes the ledger itself or through the server; if itself, the lock becomes a file lock |
| The idempotency store is never pruned and keeps each answer (a whole record) per key. | The file grows with every decision. Slow growth: one entry per decision a person makes. | P11: prune entries older than 24 hours on write |
| The ledger keeps the idempotency key in clear text; the idempotency store keeps its hash. Events served by the API leave the key out. | A person who can read `.lenses-local/` can read old keys. They are single-use and name nothing. | Accepted |
| The ledger is an append-only file with no hash chain; a line that does not parse is skipped. | A person with write access to the workspace can edit history, exactly as they can edit the WBS. A skipped approval makes the requirement need approval again (fails safe). | Accepted for a local-first tool; stated in the ADR (P12) |
| Behind a reverse proxy every client looks like the loopback client. | With an unenforced policy every visitor acts as `local-dev@lenses.loopback`. Existing Studio behavior. | P12 docs: a proxied deployment enforces the access policy. Whether `deploy/user-gateway` already forces this was not checked; P11 checks it |
| In the review column a valid evidence approval decides before stale docs are looked at. | A requirement whose docs went stale after approval shows as ready to release. | P7 release guard checks docs freshness itself |
| A charge made before this program has no plan approval in the ledger and stays `ready`. | Old charges are not sent back to approval. | Accepted; revisit at G12 with the operator's real workspace |
| The record reads the ledger twice in one request (state, then approvals), and the list reads it once per requirement in `charged` or `verify`. | A few small file reads per request. | Measured at G6 with the record's polling |
| An empty `openspec/changes/<slug>/` that the board matches to an Epic has no `proposal.md`. Found while refusing `plan/request` on that folder (E02). | `GET /api/requirements/{key}` raises `FileNotFoundError`, which the pipeline turns into `500 mutation_failed`. `plan/request` answers `409 change_exists` before that read. | A read-path guard when the next route touches the hub, or at P11 |

### Known gaps after the actions (P5)

| Gap | Effect | Handled in |
|---|---|---|
| The decision lock is per requirement. Two requirements can link the same orphan run at the same moment: both read an empty `epic_id`, both append `run.linked`, and both records then show that run. One after the other is refused (`409 run_already_linked`), and that case is tested. | A run can be claimed twice only under that overlap. | A lock keyed by the run slug, taken after the requirement lock. `actions.py` is at the 700-line band, so the lock waits for the next backend leaf that is allowed to touch it, and before P8's link dialog is the only writer. |
| `assign`, `fix` and `docs/refresh` start their work on a daemon thread after the answer is stored. The handbook script can run for up to 1800 seconds as the Studio user. A failed invoke leaves the run pending. | The HTTP answer does not include the script's outcome. The returned docs record stays stale on purpose. | Kept. The same client check as every other mutation. P7 must not hold a lock across a release run. |
| `actions.py` is at the footprint band. E08 packed one function onto fewer lines to stay inside it. | Another route added there fails the footprint check. | P7 release lives in its own module. |

## Frontend

Everything new under `lenses-enterprise/src/features/clear/`. Edited existing files: `util/lensesStudioFlags.ts` (B01), `components/Layout.tsx` (B03), `App.tsx` (B06, C07 and later page assemblies), `pages/ShipPage.tsx` (B06), `nav/destUxRoutes.ts` (J05; B06 calls it and leaves it unchanged).

### Known gaps in the clear shell (P2)

| Gap | Effect | Handled in |
|---|---|---|
| No Electron drag region or window controls in `TopBar`. | In the desktop app the clear shell's window cannot be dragged by its top bar. The flag is off by default and is not auto-enabled in Electron, so nobody meets this unasked. | P11 hardening, before the P12 flip |
| No host for the traceability drawer or the copilot rail. | A legacy page that opens either gets nothing inside the clear shell. | The pages that open them are replaced in P6 and P8; P11 checks none is left |
| Fourteen legacy routes are declared `fold` and still serve the old page at the old path (`legacyRouteOutcomes.ts`). | The old screens stay reachable by URL inside the clear shell. | P6, P8 and P9 turn each into a redirect; a P11 check requires none pending |
| `/plan?id=…` lands on the record's default section, not on `/plan`. | One more click to reach the plan. | P6, when the sections exist |
| `components/Layout.tsx:139` fails eslint (`useRef(Date.now())`, `react-hooks/purity`); the error predates this program. | `npx eslint src/components/Layout.tsx` exits 1, so leaf lint commands leave that file out. | P13, when `Layout.tsx` loses the old shells |
| `pages/AgentsPage.tsx:43` (`react-hooks/set-state-in-effect`) and `components/page/TechnicalDetails.tsx` (`react-refresh/only-export-components`, two exports) fail eslint; both predate this program. | Lint on those two files exits 1. | `AgentsPage.tsx` is replaced in P8; `TechnicalDetails.tsx` is decided in P13 |
| The server answers a full page load of `/studio/wizards` (and `/wizards`) itself: `serve.py` `_serve_wizards`, and `deploy/user-gateway/gateway.py` in a deployment. Found as F-B-003; accepted. | A typed or bookmarked `/studio/wizards` shows the server's setup page without the Studio shell. In-app moves to `/wizards` land on `/settings/setup`, whose link opens that server page on purpose. | Stays. The wizards are a server-rendered operator tool by design |
| The server injects a sticky bar (`#lenses-setup-wizards`) at the top of the Studio index (`serve.py` `_inject_setup_wizards_link`). Found as F-B-002. | Without a countermeasure it takes the first tab stop and covers the top of the sidebar. `useHideLegacySetupBar` hides it while the clear shell is mounted; the old shells still show it. | P13 removes the injection together with the old shells; P10 gives Settings the setup entry |
| Until P3, `/requirements` is the old `RequirementsPage`, which adds its own scope query (`wbs_p`, `repo`) after it loads. Found as F-B-001. | A redirect to `/requirements` ends with that query attached. Browser specs compare the path only for this landing. | Closed in P3: the clear page answers the route and the specs compare path and query again |
| `handle_environments_delete` reads `purge_volumes` from a path that never carries the query (the GET handlers had the same defect, fixed as F-B-004). | `DELETE /api/environments/<id>?purge_volumes=1` never purges volumes. No clear-UI screen calls it yet. | P9, with a test, when Ship environments get a delete action |

### Known gaps after the requirements flow (P3)

| Gap | Effect | Handled in |
|---|---|---|
| The requirement record is still the old `RequirementPage` with `EpicHubPanel`. Since C09 it opens `/requirements/<key>/<section>` by asking `GET /api/requirements/<key>` for the scope. | A card's action is a link to the record's section, not the action itself. The record keeps the old look inside the clear shell. | P5 adds the action endpoints, P6 the new record and live actions |
| Quick inspect shows state, lifecycle and next step, and no outcome text: the list read model carries none. | To read the outcome a person opens the requirement. | P6, with the record read model |
| Old pages inside the clear shell on a dark project keep their own, light-palette text colours: muted text such as the record's purpose line is dark on the dark page background. Seen in the G3 screenshots. | Parts of old pages are hard to read on a dark project while the flag is on. The flag is off by default. | Each page is replaced in P6, P8, P9 and P10; P11 checks every remaining route in dark before the P12 flip |
| The clear shell still mounts the old application's providers, including the blog provider, which posts `/api/forgesdlc-blog/sync` whenever the application loads. Found as F-C-002. | One write request on every load that the clear UI does not use. | P10 decides which providers the clear shell needs; P13 removes the rest |
| The shared site theme (`/__ks/css/forge-theme.css`) styles bare elements (`h1` to `h6`, and others) from the old palette. Found as F-C-005. | A clear-UI element without its own rule can take a colour or margin from that theme. Headings are covered by a rule on the clear root. | P11 audits the other bare-element rules of that theme against the clear tree; P13 removes the theme links when the old shells go |
| Focus is returned to a remembered element only when a click focused it. Safari and Firefox on macOS do not focus a button on click. | There, closing a dialog can leave focus on the page instead of on the control that opened it. | P11 accessibility pass |
| On a 390 px screen the filter labels "Needs you" and "In progress" wrap onto two lines. | Cosmetic. | P11 responsive pass |
| On a 390 px screen the flow shows about one and a half of its five columns and pans sideways inside its region; the cut-off column is the only hint that there is more. The List view reads better at that width. | A phone user has to discover the panning, or switch to List. | P11 responsive pass decides: List as the default below 700 px when the address names no view, or a visible hint |

| Area | Leaves | New files | Supersedes (deleted in P13) |
|---|---|---|---|
| Flag | B01 | `lensesClearUiEnabled()` | — |
| Tokens and primitives | B02, B05 | `styles/clear-ui.css`, `ui/Badge.tsx`, `ui/Button.tsx`, `ui/StatePanel.tsx`, `ui/Dialog.tsx`, `shell/useClearTheme.ts` | `--le-*` usage inside the new tree |
| Shell | B03, B04 | `shell/ClearShell.tsx`, `PrimaryNav.tsx`, `TopBar.tsx`, `MobileNav.tsx` | legacy header, `StudioShellV2`, `StudioShellV3`, `StudioIconRail`, ribbon |
| Routes | B06, B07 | `shell/clearRoutes.ts`, `shell/legacyRouteOutcomes.ts` | `?panel=` forms |
| Requirements flow | C01 to C09 | `api/requirements.ts`, `requirements/*`, `styles/clear-flow.css`, `clear-requirements.css`, `clear-page.css`, `shell/focusModeContext.ts`, `ui/FocusButton.tsx`; interim `requirement/legacyRecordScope.ts` and `useLegacyKeyScope.ts` (deleted in P6 with the old record page) | `pages/RequirementsPage.tsx`, `components/plan/SpecFlowBoard.tsx` |
| Requirement record | F01 to F06, J01 | `api/requirementActions.ts`, `requirement/*` | `pages/RequirementPage.tsx`, `components/plan/EpicHubPanel.tsx` |
| Agents | J02 to J06 | `agents/*` | `pages/AgentsPage.tsx`, `sessionStorage` run linking in `nav/destUxRoutes.ts` |
| Repos | K01, K02 | `repos/*` | wraps data from `ProjectsPage` and `ProjectDetailPage` |
| Ship | K03 to K05 | `ship/*` | `pages/ShipPage.tsx` panels |
| Settings, search, guide | L01 to L04 | `settings/*`, `shell/GlobalSearch.tsx`, `shell/Guide.tsx` | — |

Existing facts the frontend leaves rely on:

- `BrowserRouter basename="/studio"`; Playwright must `goto('/studio/…')` because `baseURL` is origin-only.
- `Layout.tsx` picks the shell: ribbon flag and not minimal Studio, then square UI flag chooses `StudioShellV3` over `StudioShellV2`, else the legacy header. The clear shell check goes first.
- `util/lensesStudioFlags.ts` has a private `flag(envKey, storageKey, defaultOn)` helper that turns flags on by default inside Electron; the clear flag must not use that default.
- `npm run build` bumps the patch version in `lenses-enterprise/package.json` and rewrites `lenses/static/studio/`. Both are exempt from the scope guard and committed once per feature.

## Playwright

| File | Purpose |
|---|---|
| `lenses-enterprise/playwright.clear-ui.config.ts` | port 17561, one worker, headless bundled Chromium, projects `api`, `desktop-light`, `desktop-dark`, `tablet-light`, `tablet-dark`, `mobile-light`, `mobile-dark`; no `webServer` |
| `lenses-enterprise/scripts/e2e-clear-ui-with-fixture.sh` | builds a disposable workspace from the fixture and runs Lenses on it in the foreground; started as the transient user service `fl-clear-ui-fixture.service` |
| `tests/fixtures/clear_ui_workspace/` | repositories `alpha` and `beta` (Epic profile, both with `M1E1`), a fake workcell command and a fake Fleet endpoint |
| `lenses-enterprise/e2e/clear-ui/helpers.ts` | `requireServer`, the inherited page checks, the flag init script |
| `lenses-enterprise/e2e/clear-ui/<feature>.spec.ts` | one file per feature area |

### Fixture requirements

| Key | Column | Extra | Expected phase / state | Expected next action |
|---|---|---|---|---|
| `alpha:M1E1` | `intent` | | define / draft | `plan.request` enabled |
| `alpha:M1E2` | `specify` | change folder without specs | plan / planning | `plan.wait` |
| `alpha:M1E3` | `ready` | valid change, not on the charge | plan / awaiting_approval | `plan.approve` enabled |
| `alpha:M1E4` | `charged` | status planned | build / ready | `assign` enabled |
| `alpha:M1E5` | `apply` | request without result | build / running | `run.follow` |
| `alpha:M1E6` | `apply` | result with a failed gate | build / blocked | `fix` enabled |
| `alpha:M1E7` | `verify` | | review / in_review | `evidence.approve` enabled |
| `alpha:M1E8` | `archived` | no rollout | release / closed | `none` |
| `beta:M1E1` | `charged` | repository made dirty after its first commit | build / ready | `assign` disabled, dirty reason |
| `beta:M1E2` | `apply` | `blocked` overlay from the charge's Blockers table | build / blocked | `fix` disabled, dirty reason |
| `beta:M1E3` | `verify` | handbook side declared and stale | review / docs_stale | `docs.refresh` enabled |

An unlinked run lives at `.lenses-local/epic-runs/orphan-run-1/` with a passing result and no Epic that points at it.
