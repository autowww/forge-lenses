<!-- studio-ux-pdca: suggestion 1/3 — implement this change only -->

# Studio UX PDCA — suggestion 1 of 3 (layout)

## Before you edit

- Read `wiki-context.md` in this cycle dir — understand intended functionality (Phase 1).
- Review `before.png` in this cycle dir — layout/IA context from studio (Phase 2).
- This suggestion is **layout** phase — layout/IA before control polish.
- Do not bundle other ranked suggestions from the same assessment.

## Scope

Implement **only** this ranked change: **At most one primary scroll job without mode tabs; peer regions or H2 budget.**.
Do not bundle other remounts from the assessment in this pass.

## Plan

- Remediate `DET.STUDIO.JOB_BUDGET` on this route.
- Axis: job_budget.

## Do

- Apply the handbook remediation for `DET.STUDIO.JOB_BUDGET`: At most one primary scroll job without mode tabs; peer regions or H2 budget..
- Keep the change scoped to this route; do not bundle unrelated polish.

## Check

- pytest -q
- Playwright (manifest glob): `lenses-enterprise/e2e/studio-human-copy-oracle.spec.ts`
- Re-run DET for this job's rule_id (tools/website-ux-auditor/auditor-tests/invoke-det-ruleset-harness.sh --only-rule <RULE_ID> or Studio audit-pdca-page / ui-app-audit). Do not re-run ChatGPT assess.

## Adjust

- If gates fail, revert cosmetic tweaks and keep this suggestion's IA change.
