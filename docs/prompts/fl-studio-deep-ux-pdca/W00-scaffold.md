# W00 — PDCA scaffold

**Program:** fl-studio-deep-ux-pdca · **Wave:** W0 · **Executor:** Claude (pack author) / Composer 2.5 verifies Check only

## Agent isolation

**Allowlist:**

- `workbench/studio-deep-ux-refactor/**`
- `docs/prompts/fl-studio-deep-ux-pdca/**`
- `scripts/fl-studio-deep-ux-pdca/**`
- `.cursor/rules/forge-lenses-deep-ux-pdca.mdc` (workspace root)

**Denylist:**

- `lenses-enterprise/src/**` (no UI in W00)
- Editing `.cursor/plans/*.plan.md`
- Pasting prototype HTML into production
- Commit unless the operator explicitly asked to implement the program

## Plan

Establish the deep UX PDCA harness: vendor UX packs under workbench, locked design synthesis, route ingest (`route-map.json`, command namespace), master sequence, ORDER (54 leaves), prompt template, STATUS, gate scripts, cursor runner rule. Cite `07-cursor-master-prompt.md`; do not duplicate it in leaf files.

Success: `./scripts/fl-studio-deep-ux-pdca/check-phase-gate.sh W00` is green.

## Do

1. Confirm both zips are vendored under `workbench/studio-deep-ux-refactor/_locked-design/` (refactor pack + all-screens HTML).
2. Write [`workbench/studio-deep-ux-refactor/_locked-design.md`](../../workbench/studio-deep-ux-refactor/_locked-design.md) (hybrid ribbon, section links, NavMode, remainder IA patterns, flags).
3. Write [`ingest/route-map.json`](../../workbench/studio-deep-ux-refactor/ingest/route-map.json) covering every `App.tsx` route and `SR.*` id; include `/environments` → `sr.publish.environments`.
4. Write [`ingest/command-namespace.md`](../../workbench/studio-deep-ux-refactor/ingest/command-namespace.md).
5. Author `docs/prompts/fl-studio-deep-ux-pdca/{ORDER.txt,00-master-sequence.md,_prompt-template.md,_locked-design.md,STATUS.md,W00-scaffold.md}`.
6. Author `scripts/fl-studio-deep-ux-pdca/{SEQUENCE.yaml,check-phase-gate.sh,cursor-agent-run-phase.sh}`; chmod `+x` on gate script.
7. Add workspace rule `.cursor/rules/forge-lenses-deep-ux-pdca.mdc`.
8. Do **not** implement shell, registry rows, or Playwright harness in this leaf.

## Check

```bash
cd forge-lenses
./scripts/fl-studio-deep-ux-pdca/check-phase-gate.sh W00
```

Manual:

- Every path in `lenses-enterprise/src/App.tsx` appears in `ingest/route-map.json`.
- `ORDER.txt` has 54 lines matching `00-master-sequence.md`.
- `07-cursor-master-prompt.md` exists in vendored pack (cited, not copied into prompts).

## Adjust

If Check is red: add missing scaffold files until W00 gate is green. Update STATUS.md when W00 completes. Proceed to **A00** only after W00 is green.
