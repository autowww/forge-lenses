# K01 — Repository list

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P9 — Repos and Ship (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: G8 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/api/requirements.ts` — `fetchRequirements` already returns `repos` (`name`, `wbs_rel`, `profile`, `dirty`) and `requirements` (`repo`, `state`). Do not add a field.
2. `lenses-enterprise/src/features/clear/requirements/RequirementsFlowPage.tsx` — one `h1`, `FocusButton`, and `StatePanel` for loading and error.
3. `lenses-enterprise/src/App.tsx` — `path="repos"` always renders `ProjectsPage`. The agents route is the flag pattern to copy.
4. `lenses-enterprise/src/features/clear/agents/AgentsProcessPage.test.tsx` — `test_the_agents_route_uses_this_page_when_the_flag_is_on` reads `App.tsx` as text.
5. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. No new `h1` inside a list row.
6. `lenses/requirements/read_model.py` — the list item has no run. This page does not show a run.
7. `lenses/requirements/phase.py` — `shipped` and `closed` are the two states that are not open.
8. `docs/prompts/fl-clear-ui-pdca/_locked-design.md` — the dirty sentence is `The repository has uncommitted changes.`

### Contract excerpt

`rowsOf` reads a requirements list and returns one row per repository, sorted by `name`.

A repository is kept only when `name` is a non-empty string. `dirty` is true only when the repo's `dirty` is `true`. `open` is the count of requirements whose `repo` equals that name and whose `state` is neither `shipped` nor `closed`. A requirement with any other state, including a missing state, counts as open. Do not copy `wbs_rel`, `profile`, or `can_mutate`.

`ReposPage` loads `fetchRequirements` once. There is no timer.

- While the first load has not finished: `StatePanel` title `Loading repositories`.
- When the load throws and there are no rows: `StatePanel` title `The repositories could not be loaded.` and a `Try again` button that loads again.
- When there are rows: an `h1` `Repos`, the lead `Which repositories have open requirements, and which have uncommitted changes.`, and `FocusButton`.
- No rows: one paragraph `No repositories.`
- Each row is a link named with the repository name, href `/repos/{name}`, then the text `Open {n}`. When `dirty` is true, the same row also shows `The repository has uncommitted changes.` A clean row does not show that sentence.
- Do not render `wbs_rel`, a filesystem path, or a run id.

`App.tsx`: `path="repos"` renders `ReposPage` when `lensesClearUiEnabled()` is true and `ProjectsPage` otherwise. Add a lazy import the way `AgentsProcessPage` is imported. Do not change another route.

## Allowlist

- `lenses-enterprise/src/features/clear/repos/repoList.ts` — new
- `lenses-enterprise/src/features/clear/repos/repoList.test.ts` — new
- `lenses-enterprise/src/features/clear/repos/ReposPage.tsx` — new
- `lenses-enterprise/src/features/clear/repos/ReposPage.test.tsx` — new
- `lenses-enterprise/src/App.tsx` — edit, the repos route only

## Denylist

- Any file not in the allowlist.
- A new API, a new field on the requirements list, or a fetch other than `fetchRequirements`.
- A timer, `setInterval`, or a poll.
- Showing a run, a commit, `wbs_rel`, or a filesystem path.
- An `h1` other than `Repos`.
- Changing any route except `repos`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** The repos page lists each repository from `GET /api/requirements`, counts requirements that are not shipped or closed, and flags a dirty repository with the locked sentence.

**Named tests.** Do not call the real `fetch`. Wrap rendered links in `MemoryRouter`.

In `repoList.test.ts`:

- `test_rows_of_counts_open_requirements_and_keeps_dirty` — repos `beta` (`dirty: true`, `wbs_rel: 'beta/docs/requirements/WBS.md'`) and `alpha` (`dirty: false`). Requirements: `alpha` state `shipped`, `alpha` state `define`, `beta` state `closed`, `beta` with no state. Rows equal `[{ name: 'alpha', dirty: false, open: 1 }, { name: 'beta', dirty: true, open: 1 }]`. The beta row has no `wbs_rel`.
- `test_rows_of_drops_a_repo_without_a_name` — a repo whose name is `''` is absent. `rowsOf({})` equals `[]`.

In `ReposPage.test.tsx`:

- `test_a_dirty_repository_is_flagged` — render `ReposPage` after `fetchRequirements` resolves with the beta and alpha repos above and no requirements. The link `beta` has href `/repos/beta`. The page shows `The repository has uncommitted changes.` once. The alpha row does not contain that sentence. The page shows `Open 0` twice. `document.body` does not contain `WBS.md`.
- `test_a_clean_repository_is_not_flagged` — one clean repo `alpha` and no requirements. The page does not show `The repository has uncommitted changes.`
- `test_the_page_says_when_the_list_is_loading` — `fetchRequirements` returns a promise that does not resolve. The page shows `Loading repositories` and no `h1`.
- `test_the_page_says_when_the_list_fails` — `fetchRequirements` rejects. The page shows `The repositories could not be loaded.` A `Try again` button is present.
- `test_the_repos_route_uses_this_page_when_the_flag_is_on` — `App.tsx` matches `/<Route\s+path="repos"\s+element=\{lensesClearUiEnabled\(\) \? <ReposPage \/> : <ProjectsPage \/>\} \/>/`.

**Expected red-first failure:** `repoList.test.ts` fails to resolve `./repoList`.

## Do

1. Write both test files. Run the check command. Confirm the expected failure and keep the output.
2. Add `rowsOf`, `ReposPage`, and the repos route.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/repos/repoList.test.ts src/features/clear/repos/ReposPage.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh K01
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: K01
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

If the check fails, fix the implementation and re-run the same command. Do not weaken a named test. Do not edit this leaf. If a file outside the allowlist must change, stop and name it.

## Adjust log

- (none) — first attempt green. Loading and error omit the page heading because the named loading test requires no `h1`.
