# <letter>-T — Feature test stage for <P n — name>

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: <P n — name>
- Tester: Grok (one Task per step: T1, T2, T4)
- Remediator: Fable (main chat, T3)
- Kind: <API specs through Playwright's request context, no browser | browser specs at 1440, 768 and 390 px, light and dark>

You are testing a delivered feature. You do not change product code. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Scenarios

Written by Fable from `interaction-contract.json`, `screen-map.json`, `flow-map.json`, the pack's `QA.md` and the feature's acceptance evidence. Every scenario becomes at least one test whose title starts with the scenario id.

- **<letter>-S01** — Given … when … then … (positive)
- **<letter>-S02** — … (negative)

## Allowlist

- `lenses-enterprise/e2e/clear-ui/<feature>.spec.ts` — new
- `docs/prompts/fl-clear-ui-pdca/findings/<letter>.md` — the detail sections only; Fable owns the index table's status, class, fix commit and re-test columns

Not allowed: any product source file, `helpers.ts` (report a helper gap as a finding), the fixture workspace, this file.

## T1 Specs

1. Read `lenses-enterprise/e2e/clear-ui/helpers.ts` and `lenses-enterprise/playwright.clear-ui.config.ts`.
2. Write one test per scenario, title prefixed with the scenario id (`'<letter>-S01 …'`). Use the helpers; never re-implement the inherited checks, never skip when the server is down.
3. You may add exploratory tests on top, titled `'<letter>-X01 …'`. You may not drop or merge scenarios.
4. Do not run anything in T1 except `npx tsc --noEmit -p lenses-enterprise/e2e/clear-ui/tsconfig.json` if it exists.

## T2 Run

One command per turn, in this order:

1. `systemctl --user is-active fl-clear-ui-fixture.service` — if it is not active, start it with the exact `systemd-run` command in `lenses-enterprise/scripts/e2e-clear-ui-with-fixture.sh --help`.
2. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/<feature>.spec.ts --project=<project>` from `lenses-enterprise/`, one spec file and one project per command.
3. Write `findings/<letter>.md` in the format below. A passing scenario gets no finding. Record the pass and fail counts read from that run.

## T3 Remediate

Fable only. Classify each finding (product defect, spec defect, fixture or environment defect, accepted deviation with a reason). One fix, one commit. Add a unit test where the defect reproduces below the browser. Missing scope becomes a new leaf.

## T4 Re-test

Re-run the spec files Fable lists in the Round log, one file per command. For each finding append the re-test result and evidence path to its detail section. Do not edit the index table's status.

## Run limits

- One Playwright command per turn, one spec file per command, one worker, headless only.
- No headed mode, UI mode, debug mode or report server.
- Bundled Chromium with a temporary profile. Never the operator's Edge profile, never ports 9222 or 9223.
- Never build implicitly. The bundle is built once per stage by Fable.
- Each spec file finishes in about 90 seconds; the per-test timeout is 30 seconds.
- Stop signals: an AppArmor denial, `Command failed to spawn: Aborted`, or any sign of the desktop session degrading. Do not retry. Report the exact command so the operator can run it.
- Never lock the screen, log out, or kill session processes.

## Report

```
STEP: <letter>-T1 | <letter>-T2 | <letter>-T4
SPEC FILES:
- path (N tests)
SCENARIO COVERAGE:
- <letter>-S01 -> test title
RUN (T2/T4 only):
- command -> passed N, failed M, duration
FINDINGS FILE: path (N findings: b blocker, m major, n minor)
STOP SIGNALS: none | what happened and the exact command
OPEN QUESTIONS:
- none | question
```

### Findings file format

```
# Findings — <P n — name>

Run: <date>, <command count> commands, passed N, failed M.

| id | scenario | severity | status | class | fix commit | re-test |
|---|---|---|---|---|---|---|
| F-<letter>-001 | <letter>-S02 | major | open | | | |

## F-<letter>-001

- Spec and test: `e2e/clear-ui/<feature>.spec.ts` › `<title>`
- Severity: blocker (journey cannot complete, or an invariant is violated) | major (an acceptance criterion fails) | minor (visual deviation that does not affect the task)
- Expected: …
- Observed: …
- Evidence: path to trace, screenshot or response body
- Suspected area: file or module
- Re-test: (appended in T4)
```

## Round log

Appended by Fable: round number, findings triaged, fix commits, the spec files to re-run.

- (none)
