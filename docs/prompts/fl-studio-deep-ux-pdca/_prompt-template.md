# Example leaf — fl-studio-deep-ux-pdca

**Program:** fl-studio-deep-ux-pdca · **Wave:** W1 · **Executor:** Composer 2.5

Read [_locked-design.md](_locked-design.md) and [workbench locked design](../../workbench/studio-deep-ux-refactor/_locked-design.md). Prior leaf gate must be green.

## Agent isolation

**Allowlist:** (leaf-specific paths)

**Denylist:** paste prototype HTML into production; copy pack `ribbonConfig.ts` verbatim; `role="tab"` on section strip; invent backend metrics; default flags on; kitchensink consumer shell edits; mermaid in docs

## Plan

Acceptance bullets tied to `FLUX-*` backlog ids.

## Do

Implementation steps. One commit when the user asked to implement the program.

## Check

```bash
./scripts/fl-studio-deep-ux-pdca/check-phase-gate.sh <LEAF_ID>
```

Plus leaf-specific vitest/playwright/grep.

## Adjust

If Check is red: fix within allowlist; re-run gate before closing the leaf.
