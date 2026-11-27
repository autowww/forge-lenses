# E09 — API route catalog

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P5 — Actions (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: E08 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `docs/prompts/fl-clear-ui-pdca/_locked-design.md` — section "Route catalog (E09)" only.
2. `generator/collect_lenses_api_routes.py` — `collect_api_route_signatures` and `_wizard_session_post_specs`. Copy that pattern for the requirements routes.
3. `generator/export_api_routes_docs.py` and `generator/export_openapi.py` — they write the committed files. Do not hand-edit those files.
4. `lenses/requirements/mutations.py` — `_ROUTES`.
5. `lenses/serve.py` — `do_OPTIONS`, the `Access-Control-Allow-Headers` value only. This file is over the footprint band. Change that one string and nothing else.
6. `tests/test_api_route_catalog.py` — `test_committed_api_routes_matches_serve_py` is already red: the committed catalog has 161 routes and the collector reports 182.

### Contract excerpt

The generated catalog lists every requirements route, not only the `PREFIX:/api/requirements` umbrella:

- `GET /api/requirements`
- `GET /api/requirements/<key>`
- `POST /api/requirements`
- `POST /api/requirements/<key>/<route>` for every key of `lenses.requirements.mutations._ROUTES`

`docs/generated/api-routes.json`, `docs/generated/api-routes.md`, and `docs/generated/openapi.json` match what the generators emit from the current server.

Dev-only preflight (`LENSES_ALLOW_DEV_CORS=1`, origin `http://127.0.0.1:5173`) answers `204` and `Access-Control-Allow-Headers` is `Content-Type, Accept, Cookie, Idempotency-Key`. With the variable unset, `OPTIONS /api/requirements` answers `404`.

## Allowlist

- `generator/collect_lenses_api_routes.py` — edit
- `docs/generated/api-routes.json` — regenerated
- `docs/generated/api-routes.md` — regenerated
- `docs/generated/openapi.json` — regenerated
- `lenses/serve.py` — edit the one header string
- `tests/test_api_route_catalog.py` — edit

## Denylist

- Any file not in the allowlist.
- Hand-editing the three generated files. Run the generators.
- Any other edit in `lenses/serve.py`.
- Weakening `test_committed_api_routes_matches_serve_py`, `.skip`, `.only`, `.fixme`, or `xfail`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- Full test suites, builds, servers left running, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** the committed catalog equals `build_catalog()`, every `_ROUTES` key has a POST signature, and the dev preflight names `Idempotency-Key`.

**Named tests** added in `tests/test_api_route_catalog.py`. Keep the three tests that are already there.

- `test_every_requirements_route_is_listed` — `build_catalog()` signatures include `GET /api/requirements`, `GET /api/requirements/<key>`, `POST /api/requirements`, and `POST /api/requirements/<key>/<route>` for each key of `_ROUTES`.
- `test_openapi_matches_the_catalog` — `docs/generated/openapi.json` equals `build_openapi_spec_from_disk()`.
- `test_dev_preflight_allows_the_idempotency_header` — start `LensesHandler` on `127.0.0.1` port 0 the way `tests/test_requirements_http.py` does. `OPTIONS /api/requirements` with `Origin: http://127.0.0.1:5173` and `LENSES_ALLOW_DEV_CORS=1` answers `204`, and the allow-headers value is `Content-Type, Accept, Cookie, Idempotency-Key`. The same request with the variable unset answers `404`. Stop the server before the test returns.

**Expected red-first failure:** `test_committed_api_routes_matches_serve_py` fails because `route_count` 161 does not equal 182, and `test_every_requirements_route_is_listed` fails because an action path is absent.

## Do

1. Add the three tests. Run the check command. Keep the red output.
2. Add the requirements signatures in the collector, beside the wizard specs.
3. Run `python3 generator/export_api_routes_docs.py` as its own command.
4. Run `python3 generator/export_openapi.py` as its own command.
5. Add `Idempotency-Key` to the one allow-headers string.
6. Run the check command until green, then the gate.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_api_route_catalog.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh E09
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: E09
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

- If the check is red after your implementation, fix the implementation inside the allowlist. Do not touch the freshness assertion.
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
