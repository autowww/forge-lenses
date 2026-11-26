# B01 — Add the clear UI flag, default off

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P2 — Shell and tokens (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: G1 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/util/lensesStudioFlags.ts` — the file you extend. Note the private `flag()` helper: it turns a flag on by default inside the Electron studio. The clear flag must not use it.
2. `lenses-enterprise/src/lib/studioElectronMode.ts` — `lensesElectronStudioMode()`, which your test mocks.

### Contract excerpt

`lensesClearUiEnabled()` decides whether the new shell is shown. First match wins:

1. localStorage `lenses_clear_ui` is `'1'`: on. It is `'0'`: off.
2. Vite env `VITE_LENSES_CLEAR_UI` is `1`, `true`, `yes` or `on`: on.
3. Otherwise off. Running inside the Electron studio does not turn it on.

A storage read that throws (blocked storage) counts as "no override", never as an exception.

## Allowlist

- `lenses-enterprise/src/util/lensesStudioFlags.ts` — edit (add only; do not change the existing functions)
- `lenses-enterprise/src/util/lensesStudioFlags.clear.test.ts` — new

## Denylist

- Any file not in the allowlist, including `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion.
- Using the private `flag()` helper for the new flag, or changing what any existing flag returns.
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `lensesStudioFlags.ts` additionally exports:
  - `LENSES_CLEAR_UI_STORAGE_KEY = 'lenses_clear_ui'`
  - `LENSES_CLEAR_UI_ENV_KEY = 'VITE_LENSES_CLEAR_UI'`
  - `lensesClearUiEnabled(): boolean` implementing the three rules above.
- The existing flag functions return what they returned before.

**Named tests** in `lensesStudioFlags.clear.test.ts` (use `vi.stubEnv`, `vi.unstubAllEnvs`, `window.localStorage`, and `vi.mock('../lib/studioElectronMode', …)` with a mutable return value; clear storage and env in `beforeEach`):

- `is off by default` — no storage value, no env value.
- `local storage 1 turns it on` and `local storage 0 turns it off even when the env is on`.
- `env turns it on for 1, true, yes and on` — a loop over the four values.
- `env values 0, false and empty leave it off`.
- `other local storage values are ignored` — `'true'`, `'yes'`, `''` fall through to the env rule.
- `electron studio mode does not turn it on` — with the mock returning `'studio'`, `lensesClearUiEnabled()` is `false` while `lensesRibbonNavEnabled()` is `true` in the same test (this proves the mock is in effect).
- `a throwing storage read counts as no override` — `vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })`; the function returns `false` without throwing, and returns `true` when the env is on.

**Expected red-first failure:** the test file fails because `lensesClearUiEnabled` is not exported (a `TypeError: … is not a function` or an import error).

## Do

1. Write the test file with every named test. Run the check command from `lenses-enterprise/`. Confirm it fails for the expected reason and keep the output.
2. Add the two constants and the function at the end of `lensesStudioFlags.ts`. Reuse `envTruthy`. Do not call `flag()`.
3. Run the check command until green, then the lint command, then the gate command.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/util/lensesStudioFlags.clear.test.ts
```

Then, from `lenses-enterprise/`:

```
npx eslint src/util/lensesStudioFlags.ts src/util/lensesStudioFlags.clear.test.ts
```

Then the gate, from the repository root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh B01
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: B01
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
