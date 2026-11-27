# E01 — Create a requirement

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P5 — Actions (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: G4 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/requirements/mutations.py` — the pipeline. You add one branch for `POST /api/requirements`. You do not change the evidence route.
2. `lenses/requirements/ledger.py` — `append_event`, `read_events`. An event type matches `^[a-z][a-z_]*(\.[a-z][a-z_]*)+$` and the actor is a non-empty string.
3. `lenses/requirements/record.py` — `build_requirement_record`. The record's `outcome` is the proposal excerpt, so a new draft has an empty outcome. Assert the outcome on the WBS file.
4. `lenses/requirements/revisions.py` — `revisions_for`.
5. `lenses/wbs_model.py` — `HEADING_RE` and `_milestone_key_from_heading` only.
6. `lenses/epic_spec_board.py` — `detect_execution_profile` only (about line 103).
7. `tests/clear_ui_ws.py` — `build_workspace`, `use_file_check_validate`. Every test that builds the fixture uses the file-check patch, or a present `openspec` CLI makes the run last minutes.
8. `tests/test_requirements_mutations.py` — `_post`, `test_an_unknown_route_is_404`, and `test_requests_at_once_with_different_keys_approve_once` for the thread shape. Copy what you need; do not import from this module.

### Contract excerpt

`POST /api/requirements` with `{repo, title, outcome, criteria}`. `criteria` is a list of strings. The first failure answers. Steps 1 to 4 store nothing.

1. Client: `403 allowed_from_loopback_or_lenses_allow_actions` with the pipeline's existing sentence.
2. `400 missing_repository` — `repo` is missing, not a string, or blank after stripping. "Name the repository this requirement belongs to."
3. Repository: `404 requirement_not_found` ("No requirements repository is named <repo>.") when it is unknown or the caller cannot read it; then `403 sign_in_required` or `403 read_only` with the pipeline's existing bodies.
4. Idempotency key: `400 idempotency_key_required`, `400 invalid_idempotency_key`, a stored replay with `Idempotent-Replay: true`, or `422 idempotency_key_reused`. The fingerprint is `fingerprint(actor, "/api/requirements", body)`.
5. Under one lock for that repository: `400 invalid_title`, `400 invalid_outcome`, `400 invalid_criteria`, then `409 repository_not_epic`. These four are stored under the key.
6. `200` with the fresh record.

After stripping, `title` is one line of 1 to 120 characters, `outcome` is one line of 1 to 2000, and `criteria` has 1 to 12 entries, each one line of 1 to 300. A line contains no `\n` and no `\r`. The sentences are "A requirement needs a title of one line, up to 120 characters.", "A requirement needs an outcome of one line, up to 2000 characters.", and "A requirement needs 1 to 12 acceptance criteria, each one line of up to 300 characters."

`409 repository_not_epic`: "This repository does not use the Epic execution profile, so a requirement cannot be added to it." The profile comes from `detect_execution_profile` on that repository. A Spark repository is left untouched.

The new Epic id is the next free `E` number in the highest milestone that has a heading (`M2` is higher than `M1`). A WBS with no milestone heading gains `## Milestone M1` and `M1E1`. The Epic heading uses the level of the Epic headings already in that milestone, otherwise two levels below the milestone heading and never deeper than 6. The section is inserted at the end of that milestone. Every earlier byte, and every byte after the insertion point, stays as it was. The inserted section is preceded by a blank line:

```
#### Epic: M1E9 — Title

Outcome: Outcome text

Acceptance criteria:

- First criterion
- Second criterion
```

The hashes in the example are the level. One event `requirement.created`, written after the WBS, bound to the new requirement revision, with an empty plan revision. `payload` is `{title, outcome, criteria}` with the stripped values. The actor is `access.actor`.

The same key and the same body return that one requirement, with `Idempotent-Replay: true`. The same key and another body are `422`. When the idempotency store has lost its answer and this repository's ledger already contains the key, create nothing and return that requirement, marked as a replay. Two creates for one repository at the same time receive two Epic ids.

`threading.Lock` is not reentrant. `create_requirement` takes no lock. The pipeline holds `_decision_lock("create:" + repo)` once around the call.

## Allowlist

- `lenses/requirements/create.py` — new
- `lenses/requirements/mutations.py` — edit (one branch; the evidence route stays)
- `tests/test_requirements_create.py` — new
- `tests/test_requirements_mutations.py` — edit (one string leaves one tuple)

## Denylist

- Any file not in the allowlist, including `lenses/requirements/record.py`, `read_model.py`, `phase.py`, `serve.py`, `STATUS.md`, `ORDER.txt`, `_locked-design.md`, other leaf files and this file.
- Any edit in `tests/test_requirements_mutations.py` other than removing the string `"/api/requirements"` from the tuple in `test_an_unknown_route_is_404`. The other four paths stay `404 not_found`.
- A second route, a change folder, a charge row, or a workcell.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or changing any other existing assertion.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `create.py` exposes `create_requirement(workspace_root, *, repo, body, actor, idempotency_key) -> tuple[str, bool]`. The bool is true when the ledger already held the key. It raises `ActionRefused` for the four step-5 answers and takes no lock.
- `POST /api/requirements` is answered by `handle_requirements_post` and every other path behaves as before.

**Named tests** in `tests/test_requirements_create.py`:

- `test_creating_a_requirement_appends_the_next_epic` — alpha, title "Notify on failure", an outcome and two criteria, answers `200` with key `alpha:M1E9`, column `intent`, phase `define`, state `draft`, title "Notify on failure", empty `plan_revision`, next action `plan.request` enabled. The new WBS bytes start with the old bytes minus a trailing newline. The file contains the heading and both criteria, and `#### Epic: M1E1` once. One event `requirement.created` with actor `local-dev@lenses.loopback`, `seq` 1, empty `plan_revision`, `requirement_revision` equal to the record's, and the stripped payload.
- `test_the_new_epic_lands_in_the_highest_milestone` — a hand-built repository `gamma` (WBS with milestones M1 and M2, `openspec/config.yaml` of `schema: forge-sdlc`) gains `gamma:M2E1` at the end of M2, and the M1 heading is still there.
- `test_a_wbs_without_a_milestone_gains_m1e1` — an Epic-profile repository whose WBS has no milestone heading gains `## Milestone M1` and `M1E1`.
- `test_a_repository_that_is_not_epic_is_refused` — a repository `spark` that has only a WBS answers `409 repository_not_epic` with the contract sentence, and the WBS bytes are equal before and after.
- `test_missing_and_invalid_fields_write_nothing` — missing `repo` is `400 missing_repository` and comes before the idempotency check (no key, and no store file). An unknown repository is `404` with no store file. A blank title is `400 invalid_title`, the WBS bytes are unchanged, and the store file exists.
- `test_a_caller_who_cannot_mutate_creates_nothing` — a viewer of alpha is `403 read_only`; a remote client with `LENSES_ALLOW_ACTIONS` and no session is `403 sign_in_required`; `client_allowed` false is the client `403` even when the repository does not exist. Each leaves the WBS unchanged.
- `test_the_same_key_creates_one_requirement` — two posts, one key, one body: one heading, and the second answer carries `Idempotent-Replay: true`.
- `test_the_same_key_with_another_body_is_422` — one heading.
- `test_a_lost_store_does_not_create_a_second_epic` — delete the store file, post the same key and body, still one heading, and the answer is a replay.
- `test_two_creates_at_once_get_different_epic_ids` — two threads, two keys, two titles: both `200`, and the keys are `alpha:M1E9` and `alpha:M1E10`.

**Expected red-first failure:** `test_creating_a_requirement_appends_the_next_epic` fails with `assert 404 == 200`, because `POST /api/requirements` is still an unknown route. Collection itself succeeds.

## Do

1. Write `tests/test_requirements_create.py` with every named test. Run the check command. Confirm the expected failure and keep the output. Leave the mutations tuple alone until the implementation is green, then remove the one string; the same check command covers both files.
2. Add `create.py`. Read the WBS as bytes and insert text so every byte outside the insertion stays. Milestone headings are `HEADING_RE` lines for which `_milestone_key_from_heading` returns a key. The highest milestone is the greatest `M` number. Epic ids already present match `\bM\d+E\d+\b`. The next `E` is one past the highest `E` in that milestone, or 1. Scan `.lenses-local/requirements/<repo>/*.events.jsonl` with `read_events` before allocating an id. Call `revisions_for` after the write. Append `requirement.created` with the idempotency key.
3. In `_answer`, when `post_path == "/api/requirements"`, run the create branch through `check_key`, `fingerprint` and `run_once`, and hold `_decision_lock("create:" + repo)` around `create_requirement` and the following `build_requirement_record`. A ledger replay returns that record with the replay flag. An `ActionRefused` becomes its status and body. Send nothing from the branch; the handler already sends once.
4. Run the check command until both files are green.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_create.py tests/test_requirements_mutations.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh E01
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: E01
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
