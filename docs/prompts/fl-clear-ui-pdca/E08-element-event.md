# E08 — Element prepare and copy

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P5 — Actions (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: E07 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `docs/prompts/fl-clear-ui-pdca/_locked-design.md` — section "Element events (E08)" only.
2. `lenses/requirements/actions.py` — `link_run` shows an action that is not a next action.
3. `lenses/requirements/mutations.py` — `_ROUTES`.
4. `lenses/requirements/ledger.py` — `append_event` takes `run_id`, `correlation_id`, and both revisions.
5. `tests/test_requirements_link_run.py` — copy `_post`. Do not import it.

### Contract excerpt

`POST /api/requirements/{key}/element/event` with `{kind, correlation_id}`.

`kind` is `prepared` or `copied`. Anything else, including `sent` and `acknowledged`, is `400 invalid_element_event` with detail `Lenses records only that a reply was prepared or copied. Sending and acknowledgement come from Element.`

`correlation_id` is one non-empty line of at most 128 characters: a string matching `^[^\n\r]{1,128}$`. Otherwise `400 invalid_correlation` with detail `The correlation id is one line of up to 128 characters.` Check the kind first.

When `record["run"]` is not a dict, the answer is `409 no_run` with detail `This requirement has no run to attach the reply to.` Nothing is written.

Otherwise append `element.prepared` or `element.copied`. Set `run_id` to `record["run"]["run_id"]`, `correlation_id` to the body's value, and both revisions from the record. The payload is `{}`. Change no other file. The column, phase, state and next action stay as they were.

## Allowlist

- `lenses/requirements/actions.py` — edit
- `lenses/requirements/mutations.py` — edit (one route)
- `tests/test_requirements_element_event.py` — new

## Denylist

- Any file not in the allowlist.
- Writing any file other than the requirement's ledger.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or editing an existing test.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** `_ROUTES` contains `element/event`. Preparing a reply on a requirement that has a run records `element.prepared` and leaves the phase in review. `sent` is refused.

**Named tests** in `tests/test_requirements_element_event.py`. Each builds the fixture with `use_file_check_validate`.

- `test_preparing_a_reply_records_the_event_and_stays_in_review` — read the bytes of `alpha/forge/charge.md` and `.lenses-local/epic-runs/epic-m1e7/workcell-result.json` first. `alpha:M1E7` with `{kind: prepared, correlation_id: corr-1}` answers `200`. The record's `column` is `verify`, `state` is `in_review`, and `next_action.id` is `evidence.approve`. One event `element.prepared` has `run_id` `run-epic-m1e7-1`, `correlation_id` `corr-1`, `payload` `{}`, and the record's two revisions. Both byte strings equal the bytes read first.
- `test_copying_a_reply_records_the_event` — `alpha:M1E7` with `{kind: copied, correlation_id: corr-2}` answers `200` and has one `element.copied` event with `correlation_id` `corr-2`.
- `test_sent_and_acknowledged_are_refused` — kinds `sent` and `acknowledged` on `alpha:M1E7` each answer `400 invalid_element_event`. No event of type `element.sent` or `element.acknowledged` exists.
- `test_a_correlation_id_must_be_one_short_line` — `kind` `prepared` with correlation id `""`, `"a\nb"`, and 129 `x` characters each answer `400 invalid_correlation`. No `element.prepared` event exists.
- `test_a_requirement_with_no_run_is_refused` — `alpha:M1E1` with `{kind: prepared, correlation_id: corr-1}` answers `409 no_run`.

**Expected red-first failure:** `test_preparing_a_reply_records_the_event_and_stays_in_review` fails with `assert 404 == 200`.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Add `record_element_event` and register `element/event`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_element_event.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh E08
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: E08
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

- Attempt 1, accepted. `record_element_event` is packed onto fewer lines so `actions.py` stays inside the 700-line footprint band. The behavior matches the contract.
