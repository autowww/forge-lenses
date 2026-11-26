# Findings

One file per feature, named by its phase letter (`A.md` for P1, `B.md` for P2, and so on). Grok writes the file in step T2 and appends re-test results in T4. Fable owns the index table's `status`, `class`, `fix commit` and `re-test` columns.

- **status:** `open`, `fixed` (fix committed, re-test pending), `closed` (re-test passed), `accepted` (deviation accepted with a written reason), `deferred` (minor only, with a reason and a target phase; all closed by G11).
- **class:** `product`, `spec`, `fixture`, `deviation`.

`check-phase-gate.sh` fails a step or a gate while any earlier feature has a `blocker` or `major` finding that is `open`. The format is in `../_test-stage-template.md`.
