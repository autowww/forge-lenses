# A-T — Feature test stage for P1 — Read model

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P1 — Read model (backend)
- Tester: Grok (one Task per step: T1, T2, T4)
- Remediator: Fable (main chat, T3)
- Kind: API specs through Playwright's request context, no browser

You are testing a delivered feature. You do not change product code. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

The feature under test is two read-only endpoints on the fixture Studio at `http://127.0.0.1:17561`:

- `GET /api/requirements` (optional repeatable query `repo`) returns `{ok, generated_at, phases[], repos[], requirements[], errors[], can_mutate}`.
- `GET /api/requirements/{key}` returns the list item plus `outcome`, `spec_excerpt`, `validate_ok`, `validate_summary`, `size_gate`, `dual_wiki`, `run`, `element_url`, `repo_dirty`, `sections[]`, `approvals`, `events`, `release`, `can_mutate`.

A requirement key is `<repo>:<EPIC_ID>`. In a URL it is one path segment (`helpers.keySegment(key)` encodes it).

The fixture workspace holds exactly these requirements. This table is the oracle; it is the same data as `EXPECTED` in `tests/fixtures/clear_ui_workspace/build_workspace.py`.

| Key | Column | Phase | State | Next action id | Enabled |
|---|---|---|---|---|---|
| `alpha:M1E1` | `intent` | `define` | `draft` | `plan.request` | yes |
| `alpha:M1E2` | `specify` | `plan` | `planning` | `plan.wait` | no |
| `alpha:M1E3` | `ready` | `plan` | `awaiting_approval` | `plan.approve` | yes |
| `alpha:M1E4` | `charged` | `build` | `ready` | `assign` | yes |
| `alpha:M1E5` | `apply` | `build` | `running` | `run.follow` | no |
| `alpha:M1E6` | `apply` | `build` | `blocked` | `fix` | yes |
| `alpha:M1E7` | `verify` | `review` | `in_review` | `evidence.approve` | yes |
| `alpha:M1E8` | `archived` | `release` | `closed` | `none` | no |
| `beta:M1E1` | `charged` | `build` | `ready` | `assign` | no |
| `beta:M1E2` | `apply` | `build` | `blocked` | `fix` | no |
| `beta:M1E3` | `verify` | `review` | `docs_stale` | `docs.refresh` | yes |

Repository `beta` has uncommitted changes; `alpha` is clean. The dirty reason is exactly `The repository has uncommitted changes.`

## Scenarios

- **A-S01** — Given the fixture Studio, when the list is requested, then it is `200` with `ok` true and exactly the eleven keys above, in the order alpha `M1E1` to `M1E8` then beta `M1E1` to `M1E3`.
- **A-S02** — For every row of the oracle table, the list item's `column`, `phase`, `state`, `next_action.id` and `next_action.enabled` match.
- **A-S03** — `phases` is the five pairs Define, Plan, Build, Review, Release with ids `define`, `plan`, `build`, `review`, `release`, in that order; every item's `phase` is one of those ids.
- **A-S04** — The shared Epic id resolves per repository: `alpha:M1E1` and `beta:M1E1` are both present, with different `phase`, `title` and `requirement_revision`, and each record endpoint returns its own.
- **A-S05** — For every key, the record endpoint is `200` and its `key`, `phase`, `state`, `next_action`, `requirement_revision` and `plan_revision` equal the list item's (the list and the record never disagree).
- **A-S06** — Every record has five `sections` with ids `overview`, `plan`, `agent`, `evidence`, `release` in order, and exactly one is `current`; it is the section of the record's phase (`define` overview, `plan` plan, `build` agent, `review` evidence, `release` release).
- **A-S07** — Every item has a `next_action` with the five fields `id`, `label`, `enabled`, `blocked_reason`, `section`; `needs_you` equals `next_action.enabled`; a disabled mutating action (`beta:M1E1`, `beta:M1E2`) has a non-empty `blocked_reason` and an enabled action has an empty one.
- **A-S08** — A dirty repository blocks only what it must: `beta:M1E1` and `beta:M1E2` carry the dirty reason; `beta:M1E3` (`docs.refresh`) stays enabled; `repos` reports `dirty` true for `beta` and false for `alpha`. (Invariant 6.)
- **A-S09** — A failed gate is reported from the run, not from a label: `alpha:M1E6` is `blocked`, its record's `run.verdict` is `fail` and `run.gate` is `unit-tests`, and its `overlays` do not contain `blocked`. `alpha:M1E5` has `run.verdict` `pending`; `alpha:M1E7` has `run.verdict` `pass` with a 40-character `run.commit`.
- **A-S10** — Revisions are well formed: every `requirement_revision` is 16 lowercase hex characters; `plan_revision` is 16 lowercase hex characters for every requirement except `alpha:M1E1` and `alpha:M1E2`, where it is the empty string; two requests return identical revisions.
- **A-S11** — The repository filter: `?repo=beta` returns only the three beta keys and one repository; `?repo=alpha&repo=beta` returns all eleven; `?repo=nosuch` returns `200` with no requirements.
- **A-S12** — (negative) An unknown requirement is a clean error: `alpha:M9E9` and `nosuchrepo:M1E1` return `404`, `ok` false, `error` `requirement_not_found`, a non-empty `detail`, and a JSON content type.
- **A-S13** — (negative) A malformed key is a clean error: `M1E3`, `alpha:`, `alpha:M1E3S1` return `400` and `error` `invalid_key`.
- **A-S14** — (negative) A key cannot leave the workspace: `..%2Falpha%3AM1E3`, `%2Fetc%3AM1E1` and `.git%3AM1E1` return `400` `invalid_key`, and the response body does not contain `/home`, `/tmp` or the workspace path from `fixtureInfo().workspace`.
- **A-S15** — (negative) A deeper path is not served by the read model: `GET /api/requirements/alpha%3AM1E3/plan` is `404` with `error` `not_found`.
- **A-S16** — The encoded and the plain colon are the same requirement: `/api/requirements/alpha%3AM1E3` and `/api/requirements/alpha:M1E3` return the same `key` and revisions; a lower-case Epic id (`alpha%3Am1e3`) returns the record whose `key` is `alpha:M1E3`.
- **A-S17** — The read model is read-only: after all of the requests above, `git status --porcelain` in the fixture's `alpha` is still empty and `beta` still shows only `UNCOMMITTED.txt`. Check it through the list (`repos[].dirty` unchanged) and by reading the workspace directory named in `fixtureInfo()` with `node:child_process` `execFileSync('git', ['-C', dir, 'status', '--porcelain'])`.
- **A-S18** — The existing board endpoint still answers: `GET /api/epic-spec-board?wbs_p=alpha/docs/requirements/WBS.md&repo=alpha` is `200` with eight cards (the new hook shadowed nothing).
- **A-S19** — `can_mutate` is `true` in the list and in a record for this loopback client, and `generated_at` matches `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$`.
- **A-S20** — (negative) No POST is accepted yet: `POST /api/requirements` and `POST /api/requirements/alpha%3AM1E3/plan/approve` do not return `200`, and a following list request returns the same states as before.

## Allowlist

- `lenses-enterprise/e2e/clear-ui/read-model.api.spec.ts` — new
- `docs/prompts/fl-clear-ui-pdca/findings/A.md` — new; the detail sections only; Fable owns the index table's status, class, fix commit and re-test columns

Not allowed: any product source file, `helpers.ts` (report a helper gap as a finding), the fixture workspace or its builder, `canary.spec.ts`, this file, `STATUS.md`. No `git commit`.

## T1 Specs

1. Read `lenses-enterprise/e2e/clear-ui/helpers.ts`, `lenses-enterprise/e2e/clear-ui/canary.spec.ts` and `lenses-enterprise/playwright.clear-ui.config.ts`.
2. Write `read-model.api.spec.ts`. Import `test`, `expect`, `apiGet`, `keySegment`, `fixtureInfo`, `ORIGIN` from `./helpers`. Use only the `request` fixture; never `page`, so no browser starts.
3. One test per scenario, title prefixed with the scenario id (`'A-S01 list returns the eleven fixture requirements in order'`). Put the oracle table in the spec as a typed constant; do not fetch expectations from the server.
4. You may add exploratory tests titled `'A-X01 …'`. You may not drop or merge scenarios.
5. Do not run Playwright in T1.

## T2 Run

One command per turn, in this order:

1. `systemctl --user is-active fl-clear-ui-fixture.service` — if it is not `active`, stop and report; Fable starts it.
2. From `lenses-enterprise/`: `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/read-model.api.spec.ts --project=api`
3. Write `docs/prompts/fl-clear-ui-pdca/findings/A.md` in the format of `_test-stage-template.md`. A passing scenario gets no finding. Record the pass and fail counts read from that run. If everything passed, the index table has a header and no rows.

## T3 Remediate

Fable only. Classify each finding (product defect, spec defect, fixture or environment defect, accepted deviation with a reason). One fix, one commit. Add a unit test where the defect reproduces below the browser. Missing scope becomes a new leaf.

## T4 Re-test

Re-run the spec files Fable lists in the Round log, one file per command. For each finding append the re-test result and evidence path to its detail section. Do not edit the index table's status.

## Run limits

- One Playwright command per turn, one spec file per command, one worker, headless only. This stage uses the `api` project only: no browser.
- No headed mode, UI mode, debug mode or report server.
- Never the operator's Edge profile, never ports 9222 or 9223.
- Never build. Never start or stop the fixture service.
- The spec file finishes in about 90 seconds; the per-test timeout is 30 seconds.
- Stop signals: an AppArmor denial, `Command failed to spawn: Aborted`, or any sign of the desktop session degrading. Do not retry. Report the exact command so the operator can run it.
- Never lock the screen, log out, or kill session processes.

## Report

```
STEP: A-T1 | A-T2 | A-T4
SPEC FILES:
- path (N tests)
SCENARIO COVERAGE:
- A-S01 -> test title
RUN (T2/T4 only):
- command -> passed N, failed M, duration
FINDINGS FILE: path (N findings: b blocker, m major, n minor)
STOP SIGNALS: none | what happened and the exact command
OPEN QUESTIONS:
- none | question
```

## Round log

Appended by Fable: round number, findings triaged, fix commits, the spec files to re-run.

- Round 1 (2026-11-26): T2 passed 20 of 20. Fable raised F-A-001 from a live record (absolute host path in `run.request_path`); classified product, minor; fixed in `lenses/requirements/read_model.py` with unit tests. Re-run for T4: `e2e/clear-ui/read-model.api.spec.ts`, after adding `A-X01 no response body contains a host path` (the list and all eleven records must not contain `fixtureInfo().workspace`, and every non-null `run.request_path` must not start with `/`). The fixture service was restarted after the fix.
