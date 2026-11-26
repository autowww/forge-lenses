# Forge Lenses clear UI — master sequence

A complete redesign of Lenses Studio around four destinations (Requirements, Agents, Repos, Ship) plus Settings, with the backend that makes every action live. The new shell is built behind a flag, becomes the default at P12, and the three old shells are deleted at P13.

## Roles

| Role | Who | Owns |
|---|---|---|
| Orchestrator and remediator | Fable, main chat | leaf files, scenario lists, dispatch, independent verification, finding triage and fixes, commits, `STATUS.md`, gates |
| Executor and tester | Grok 4.7 High, one Task per step | test first, implementation inside the allowlist, the check command, Playwright specs and runs, the fixed-format report |

Grok never commits, edits `STATUS.md` or a leaf file, widens an allowlist, judges a gate, starts the next step, or changes product code during a test stage.

## Files

| File | Purpose |
|---|---|
| `ORDER.txt` | every step id in execution order |
| `STATUS.md` | one row per step: status, attempts, commit, evidence |
| `_locked-design.md` | the contract: phase mapping, API, invariants, tokens |
| `_leaf-template.md`, `_test-stage-template.md` | required sections for step files |
| `IMPLEMENTATION-MAP.md` | where each contract item lands in the code |
| `<STEP>-<slug>.md` | one leaf, written one phase ahead at the previous gate |
| `<letter>-T-<slug>.md` | the feature's test stage (T1 to T4) |
| `findings/<letter>.md` | Playwright findings for one feature |
| `scripts/fl-clear-ui-pdca/check-phase-gate.sh` | lint, scope, denylist, footprint, test-weakening, cumulative, findings, order and gate checks |
| `scripts/fl-clear-ui-pdca/cumulative.tsv` | files and patterns that must keep holding after each step |

## Per-leaf harness

1. **Preflight (Fable).** Prior step green, tree clean (`git status --ignore-submodules=dirty`), `check-phase-gate.sh --lint <STEP>`.
2. **Red first (Grok).** Test file written and failing for the predicted reason.
3. **Do (Grok).** Implementation inside the allowlist.
4. **Check (Grok).** The leaf's one command, then `check-phase-gate.sh <STEP>`.
5. **Report (Grok).** The fixed format.
6. **Verify (Fable).** Re-run the gate, read the whole diff against the acceptance evidence, confirm the changed files are inside the allowlist and no assertion was weakened.
7. **Remediate.** A note in the leaf's Adjust log, then the same leaf back to Grok. Two attempts at most. On the third failure Fable stops and either splits the leaf, amends `_locked-design.md` and rewrites the leaf, or asks the operator.
8. **Close (Fable).** Commit, then record hash, evidence and attempts in `STATUS.md` and add the step's rows to `cumulative.tsv`.

Never: skip a leaf, weaken or delete a test, widen an allowlist without a recorded reason, mark green on a partial pass.

## Leaf size

One behavior and one commit. At most 6 allowlisted files and about 400 changed lines outside tests. Every source file at or under about 700 lines. One check command under 30 seconds. Backend or frontend, never both. At most 8 files to read, with the contract excerpt copied into the leaf.

## Feature test stage

After the last leaf of every feature: T1 specs (Grok, from Fable's scenarios), T2 run and findings (Grok), T3 remediation (Fable), T4 re-test (Grok). T3 and T4 repeat until no blocker or major finding is open; three rounds on the same finding stops the stage. Backend features (P1, P4, P5, P7) use API specs with no browser. Frontend features use browser specs at 1440, 768 and 390 px in light and dark.

## Session safety on this workstation

- One Task at a time. One shell command per turn. No chained commands.
- Leaf checks under 30 seconds. Playwright: one spec file per command, one worker, headless, bundled Chromium, temporary profile.
- The fixture Studio is a transient user service (`fl-clear-ui-fixture.service`) on port 17561, stopped when the stage closes.
- Full pytest and vitest suites are operator-run at each gate.
- AppArmor denial, `Command failed to spawn: Aborted`, or session degradation: stop, do not retry, hand the exact command to the operator.
- Never lock the screen, log out, or kill session processes.

## Gates

| Gate | Closes | Extra checks |
|---|---|---|
| G0 | P0 scaffold | assumptions confirmed, canary result recorded, Testing review of the fixture and helpers |
| G1 | P1 read model | Architecture review |
| G2 | P2 shell and tokens | |
| G3 | P3 requirements flow | UX review |
| G4 | P4 ledger and guards | Architecture and Security reviews |
| G5 | P5 actions | Security review |
| G6 | P6 requirement record | UX review |
| G7 | P7 release and process | |
| G8 | P8 agents and release | UX review |
| G9 | P9 repos and ship | |
| G10 | P10 settings and optional | |
| G11 | P11 hardening | Testing review; every deferred minor finding closed |
| G12 | P12 flip and document | docs match code |
| G13 | P13 retire | final drift gate: code, tests and docs agree |

Run a gate with `./scripts/fl-clear-ui-pdca/check-phase-gate.sh --gate G<n>`.
