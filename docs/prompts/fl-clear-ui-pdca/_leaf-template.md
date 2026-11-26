# <STEP> — <one-sentence behavior>

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: <P n — name> (<backend | frontend>)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: <STEP> (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

At most 8 files. Read these and nothing else unless a step below sends you to a named symbol.

1. `path` — why
2. …

### Contract excerpt

The part of `_locked-design.md` (or the pack) this leaf implements, copied here in full so it cannot drift.

## Allowlist

You may create or edit only these files (at most 6).

- `path` — new | edit

## Denylist

- Any file not in the allowlist, including `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or deleting or loosening an existing assertion.
- Prototype data (`LENSES_SEED`, `lenses-clear-v1`, `example.org`), timers that stand in for a server transition, `sessionStorage`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence** (decided before implementation):

- …

**Named tests** in `<test file>`:

- `test_name` — what it proves

**Expected red-first failure:** the exact reason the test file fails before the implementation exists (for example `ModuleNotFoundError: No module named 'lenses.requirements.phase'`).

## Do

1. Write the test file with every named test. Run the check command. Confirm it fails for the expected reason and keep the output.
2. …
3. Run the check command until green. Do not edit the tests to get there unless the test itself contradicts the contract excerpt; if so, stop and report it as an open question.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/<file>.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh <STEP>
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: <STEP>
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
