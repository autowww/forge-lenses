# K02 — Repository detail and working-tree dialog

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P9 — Repos and Ship (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: K01 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/repos/ReposPage.tsx` — how the list loads `fetchRequirements` and says a repository is dirty.
2. `lenses-enterprise/src/features/clear/repos/repoList.ts` — `rowsOf`. Reuse it. Do not copy `wbs_rel`.
3. `lenses-enterprise/src/features/clear/api/requirements.ts` — `RequirementItem` has `key`, `repo`, `title`, `state`. `requirementPath(key)` is the link. The list has no run and no branch.
4. `lenses-enterprise/src/features/clear/ui/Dialog.tsx` — `Dialog({ open, onClose, title, description, footer })`.
5. `lenses-enterprise/src/features/clear/ui/testing/dialogStandIn.ts` — call `installDialogStandIn()` once in the new test.
6. `lenses-enterprise/src/App.tsx` — `path="repos/:name"` always renders `ProjectDetailPage`.
7. `docs/prompts/fl-clear-ui-pdca/_locked-design.md` — the dirty sentence is `The repository has uncommitted changes.`
8. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. One `h1` on the ready page.

### Contract excerpt

`RepoDetailPage` reads the `:name` param and loads `fetchRequirements` once. There is no timer. There is no second request. The page does not invent a branch, a file name, a run, or a commit. The prototype's sample files are not product data.

- Loading: `StatePanel` title `Loading the repository`. No `h1`.
- The load throws: `StatePanel` title `The repository could not be loaded.` and `Try again`.
- The name is not one of `rowsOf(list)`: an `h1` `Repository not found` and a link `Repos` to `/repos`. No dialog.
- Ready: an `h1` whose text is the repository name. A link `Repos` to `/repos`.
- When the row is dirty, the page shows `The repository has uncommitted changes.` and a button `Review changes`. The button opens a dialog. Title `Uncommitted changes`. Description `Review the working tree in the repository before starting another run.` Footer button `Close`. Close closes the dialog and posts nothing. The dialog does not name a file.
- When the row is clean, the page shows `The working tree is clean.` and has no `Review changes` button.
- Under an `h2` `Requirements`, each requirement whose `repo` equals the name is a link. The link name is the title when it is a non-empty string, otherwise the key. The href is `requirementPath(key)`. Skip a requirement with no non-empty key. When none remain, one paragraph `No requirements.`

`App.tsx`: `path="repos/:name"` renders `RepoDetailPage` when `lensesClearUiEnabled()` is true and `ProjectDetailPage` otherwise. Lazy-import `RepoDetailPage` the way `ReposPage` is imported. Do not change another route.

## Allowlist

- `lenses-enterprise/src/features/clear/repos/RepoDetailPage.tsx` — new
- `lenses-enterprise/src/features/clear/repos/RepoDetailPage.test.tsx` — new
- `lenses-enterprise/src/App.tsx` — edit, the `repos/:name` route only

## Denylist

- Any file not in the allowlist, including `repoList.ts` and `ReposPage.tsx`.
- A new API, `git status`, or a fetch other than `fetchRequirements`.
- A file name, a branch, a run id, a commit, `wbs_rel`, or a filesystem path in the UI.
- A button that cleans the repository or posts an action.
- A timer.
- An `h1` other than the repository name or `Repository not found`.
- Changing any route except `repos/:name`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** Opening a dirty repository shows the locked sentence, and Review changes opens a dialog that names no file and posts nothing.

**Named tests.** Mock `fetchRequirements`. Render through `MemoryRouter` with the route `/repos/:name` and the initial entry given below. Call `installDialogStandIn()` once.

- `test_a_dirty_repository_opens_its_dialog` — entry `/repos/beta`. The list has repo `beta` with `dirty: true` and `wbs_rel: 'beta/docs/requirements/WBS.md'`, and one requirement `{ key: 'beta:M1E1', repo: 'beta', title: 'Note the gap', state: 'define' }`. The `h1` is `beta`. The page shows `The repository has uncommitted changes.` Click `Review changes`. The dialog shows `Uncommitted changes` and `Review the working tree in the repository before starting another run.` The dialog text does not contain `WBS.md` or `SavedViews`. Click `Close`. The dialog title is gone. No function that posts was called, because the page imports none.
- `test_a_clean_repository_has_no_review_button` — entry `/repos/alpha`. Repo `alpha` with `dirty: false` and no requirements. The page shows `The working tree is clean.` and `No requirements.` There is no button `Review changes`.
- `test_an_unknown_repository_is_not_found` — entry `/repos/gamma`. The list has only `alpha`. The `h1` is `Repository not found`. The link `Repos` has href `/repos`.
- `test_the_repo_route_uses_this_page_when_the_flag_is_on` — `App.tsx` matches `/<Route\s+path="repos\/:name"\s+element=\{lensesClearUiEnabled\(\) \? <RepoDetailPage \/> : <ProjectDetailPage \/>\} \/>/`.

**Expected red-first failure:** `RepoDetailPage.test.tsx` fails to resolve `./RepoDetailPage`.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Add `RepoDetailPage` and the route.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/repos/RepoDetailPage.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh K02
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: K02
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

- (none)
