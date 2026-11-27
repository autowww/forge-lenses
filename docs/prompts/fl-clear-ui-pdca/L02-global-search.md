# L02 — Global search

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P10 — Settings and optional surfaces (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: L01 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/shell/TopBar.tsx` — the top bar has the theme button and no search control.
2. `lenses-enterprise/src/features/clear/api/requirements.ts` — `fetchRequirements` returns `requirements` (`key`, `title`, `epic_id`, `repo`) and `repos` (`name`). `requirementPath(key)` is the requirement link. Do not add a field.
3. `lenses-enterprise/src/features/clear/ui/Dialog.tsx` — `Dialog({ open, onClose, title, children })`. A native dialog closes on Escape.
4. `lenses-enterprise/src/features/clear/ui/testing/dialogStandIn.ts` — call `installDialogStandIn()` once in the new test.
5. `lenses-enterprise/src/features/clear/repos/repoList.ts` — `rowsOf` is the pattern for a pure reader.
6. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. The dialog title is an `h2`. Do not add an `h1`.
7. `lenses/serve.py` — `GET /api/search` reads a search index. This leaf does not call it. The fixture may have no index.
8. `docs/prompts/fl-clear-ui-pdca/B03-clear-shell.md` — the four destinations and Settings. Ship's href is `/ship/environments`. Settings' href is `/settings/models`.

### Contract excerpt

`searchHits(query, list)` returns at most 8 hits. A blank or whitespace query returns `[]`.

A requirement is a hit when `key` is a non-empty string and the query, compared case-insensitively, occurs in `title`, `key`, or `epic_id`. The hit is `{ kind: 'requirement', label, href, key }`. `label` is the title when it is a non-empty string, otherwise the key. `href` is `requirementPath(key)`. Sort these by `key`.

A repository is a hit when `name` is a non-empty string and the query occurs in that name. The hit is `{ kind: 'repository', label: name, href: '/repos/' + encodeURIComponent(name) }`. Sort these by name.

A page is a hit when the query occurs in its label. The pages, in this order, are Requirements `/requirements`, Agents `/agents`, Repos `/repos`, Ship `/ship/environments`, Settings `/settings/models`. The hit is `{ kind: 'page', label, href }`.

Copy no other field. Do not copy `wbs_rel`.

`GlobalSearch` is mounted from `TopBar`.

- A button `Search` opens the dialog.
- `Ctrl+K` and `Meta+K` open it and call `preventDefault`. `Alt` or `Shift` with that key does not. The listener is not a timer.
- Dialog title `Search`. The text field is labelled `Search`.
- The dialog loads `fetchRequirements` once when it opens. While that load has not finished, the text is `Loading search.`
- When the load throws, the text is `The requirements could not be loaded.` Page hits still work from the fixed list.
- An empty field shows `Type a requirement, repository, or page.` and no result link.
- A field with no hits shows `No results.`
- Each hit is a link named with its label. The same link shows the key when `kind` is `requirement`. Choosing a link closes the dialog.

Do not change the `/search` route.

## Allowlist

- `lenses-enterprise/src/features/clear/search/searchHits.ts` — new
- `lenses-enterprise/src/features/clear/search/searchHits.test.ts` — new
- `lenses-enterprise/src/features/clear/search/GlobalSearch.tsx` — new
- `lenses-enterprise/src/features/clear/search/GlobalSearch.test.tsx` — new
- `lenses-enterprise/src/features/clear/shell/TopBar.tsx` — edit, mount `GlobalSearch`

## Denylist

- Any file not in the allowlist, including `App.tsx`.
- `GET /api/search` or any search-index request.
- A timer.
- An `h1`.
- Rendering `wbs_rel` or a filesystem path.
- Changing the `/search` route.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** Ctrl+K or Meta+K opens search, an empty field asks for text, and a matching requirement is a link to that requirement.

**Named tests.** Mock `fetchRequirements`. Call `installDialogStandIn()` once. Render through `MemoryRouter`.

In `searchHits.test.ts`:

- `test_search_hits_match_a_requirement` — query `onboarding`. The list has requirement `{ key: 'alpha:M1E1', title: 'Capture the onboarding outcome', epic_id: 'M1E1', repo: 'alpha', wbs_rel: 'alpha/docs/requirements/WBS.md' }` and repo `{ name: 'beta' }`. The hits include `{ kind: 'requirement', label: 'Capture the onboarding outcome', href: '/requirements/alpha%3AM1E1', key: 'alpha:M1E1' }`. That hit has no `wbs_rel`. Query `   ` equals `[]`.
- `test_search_hits_include_a_page` — query `ship` on an empty list equals `[{ kind: 'page', label: 'Ship', href: '/ship/environments' }]`.

In `GlobalSearch.test.tsx`, render `TopBar` with `theme="light"` and an `onToggleTheme` spy:

- `test_search_opens_from_the_keyboard` — `fetchRequirements` returns a promise that does not resolve. Dispatch a `keydown` of `k` with `metaKey: true` on `window`. The dialog shows `Search` and `Loading search.` A `keydown` of `k` with `ctrlKey: true` and `shiftKey: true` does not open a second dialog: there is still one dialog.
- `test_an_empty_query_asks_for_text` — `fetchRequirements` resolves `{ requirements: [], repos: [] }`. Click `Search`. The dialog shows `Type a requirement, repository, or page.` There is no link named `Ship`.
- `test_a_result_links_the_requirement` — the list resolves with the `alpha:M1E1` requirement above and no repos. Click `Search`. Type `onboarding` into the field `Search`. The link `Capture the onboarding outcome` has href `/requirements/alpha%3AM1E1`. The page text does not contain `WBS.md`.

**Expected red-first failure:** `searchHits.test.ts` fails to resolve `./searchHits`.

## Do

1. Write both test files. Run the check command. Confirm the expected failure and keep the output.
2. Add `searchHits`, `GlobalSearch`, and mount it from `TopBar`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/search/searchHits.test.ts src/features/clear/search/GlobalSearch.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh L02
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: L02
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
