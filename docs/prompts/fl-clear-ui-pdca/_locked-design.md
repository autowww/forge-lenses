# Locked design — Forge Lenses clear UI

This file is the contract every leaf cites. Only Fable (main chat) amends it, and only at a gate or as the recorded outcome of a third failed remediation. Each amendment is listed at the bottom with its date and reason.

Sources: `workbench/clear-ui-pack/docs/UX-REBUILD.md`, `docs/design/ux-interface/clear-ui/*.json`, and the plan that created this program.

## Vocabulary

- **Requirement** = one WBS Epic (id `^M\d+E\d+$`) and its OpenSpec change, in one repository.
- **Requirement key** = `<repo_hint>:<EPIC_ID>`, for example `alpha:M1E2`. The Epic id alone is not unique across repositories. The key is the only id the new API and the new routes use. In a URL path it is percent-encoded once (`alpha%3AM1E2`).
- **Column** = the existing Spec Flow column from `lenses.epic_spec_board.derive_column`: `intent`, `specify`, `ready`, `charged`, `apply`, `verify`, `archived`.
- **Overlay** = `blocked`, `banked`, `l4_hold`, `wiki_stale` (existing board payload).
- **Phase** = the five visible stages. **State** = the sub-state inside a phase.

## Phase mapping

Encoded once, in `lenses/requirements/phase.py`. The frontend never derives a phase or an action from a label.

| Column | Condition | Phase | State |
|---|---|---|---|
| `intent` | | `define` | `draft` |
| `specify` | | `plan` | `planning` |
| `ready` | | `plan` | `awaiting_approval` |
| `charged` | | `build` | `ready` |
| `apply` | `blocked` overlay, or the run's gate verdict is a failure | `build` | `blocked` |
| `apply` | otherwise | `build` | `running` |
| `verify` | evidence approval is valid (P4 onward) | `release` | `release_ready` |
| `verify` | `wiki_stale` overlay | `review` | `docs_stale` |
| `verify` | otherwise | `review` | `in_review` |
| `archived` | a rollout for this requirement completed | `release` | `shipped` |
| `archived` | no completed rollout | `release` | `closed` |

An unknown column is an error (`ValueError`), never a silent default.

State labels: `draft` Draft, `planning` Planning, `awaiting_approval` Awaiting approval, `ready` Ready to build, `running` Running, `blocked` Blocked, `in_review` In review, `docs_stale` Documentation is stale, `release_ready` Ready to release, `shipped` Shipped, `closed` Closed.

Phase labels: `define` Define, `plan` Plan, `build` Build, `review` Review, `release` Release. Record sections, in the same order: `overview`, `plan`, `agent`, `evidence`, `release`.

## Next action

`resolve_next_action` returns exactly one action per requirement:

```json
{"id": "plan.approve", "label": "Approve plan", "enabled": true, "blocked_reason": "", "section": "plan"}
```

| State | `id` | `label` | Section it opens |
|---|---|---|---|
| `draft` | `plan.request` | Create a plan | `overview` |
| `planning` | `plan.wait` | Waiting for the plan | `plan` |
| `awaiting_approval` | `plan.approve` | Approve plan | `plan` |
| `ready` | `assign` | Assign agent | `agent` |
| `running` | `run.follow` | Follow the run | `agent` |
| `blocked` | `fix` | Request a fix | `agent` |
| `docs_stale` | `docs.refresh` | Refresh documentation | `evidence` |
| `in_review` | `evidence.approve` | Approve evidence | `evidence` |
| `release_ready` | `release` | Prepare release | `release` |
| `shipped` | `none` | Shipped | `release` |
| `closed` | `none` | Closed | `release` |

Rules for `enabled` and `blocked_reason` (first match wins; `blocked_reason` is a full sentence, empty when enabled):

1. `plan.wait`, `run.follow`, `none` are informational: `enabled` is `false`, `blocked_reason` is empty.
2. Read-only caller: `enabled` false, "You have read-only access to this repository."
3. `l4_hold` overlay on a mutating action: "This change is on a cross-repository hold."
4. `assign` or `fix` with a dirty repository: "The repository has uncommitted changes."
5. `release` when deploy orchestration is off: "Release orchestration is turned off for this workspace."
6. Otherwise enabled.

`needs_you` is `true` exactly when the action is enabled. It drives the "Needs you" filter.

## Revisions

- `requirement_revision` = `sha256` over the Epic's WBS section text and, when the change folder has one, the `proposal.md` bytes. It is always present for a known Epic.
- `plan_revision` = `sha256` over the sorted relative paths and bytes of every file under the change's `specs/` plus `tasks.md` and `design.md` when present. It is the empty string when there is no change folder or the folder has none of those files.
- Both are lowercase hex truncated to 16 characters.
- Line endings are normalised to `\n` before hashing so a checkout on another platform keeps the same revision.
- In `tasks.md`, whether a task's checkbox is ticked is progress, not plan: `- [x]` and `- [ ]` hash the same (P4, D07). Any other change to the file changes the revision.
- The Epic's WBS section runs from its `Epic:` heading to the next heading of the same or a higher level.

## Discovery and runs

- A repository is a non-hidden direct child directory of the workspace root that has `docs/requirements/WBS.md`. One WBS per repository. A WBS at the workspace root itself is not a repository and is not listed.
- `dirty` is `git status --porcelain` being non-empty for that directory; a directory that is not a git work tree is not dirty.
- A run summary is read from `<workspace>/.lenses-local/epic-runs/<change_slug>/` (`workcell-request.json`, `workcell-result.json`):
  - `run_id` = result `forge_run_id`, else request `forge_run_id`, else the change slug
  - `verdict` = `pending` when there is a request and no result; `pass` when result `ok` is true or its `verdict`/`status` is one of `pass`, `passed`, `ok`, `success`, `green`; `fail` when result `ok` is false or its `verdict`/`status` is one of `fail`, `failed`, `error`, `red`, `blocked`; otherwise `unknown`
  - `gate` = result `failed_gate`, else `gate`, else empty
  - `commit` = result `commit`, else `head_commit`, else empty
  - no request and no result means no run (`null`)
- "The run's gate verdict is a failure" means `verdict == "fail"`.

## API (all additive)

Responses are JSON with `ok`. Errors use `{"ok": false, "error": "<snake_code>", "detail": "<sentence>"}`.

### `GET /api/requirements`

Query: `repo` (optional, repeatable filter).

```json
{
  "ok": true,
  "generated_at": "2026-11-26T10:00:00Z",
  "phases": [{"id": "define", "label": "Define"}],
  "repos": [{"name": "alpha", "wbs_rel": "alpha/docs/requirements/WBS.md", "profile": "epic", "dirty": false}],
  "requirements": [
    {
      "key": "alpha:M1E2",
      "epic_id": "M1E2",
      "repo": "alpha",
      "wbs_rel": "alpha/docs/requirements/WBS.md",
      "title": "…",
      "column": "ready",
      "phase": "plan",
      "state": "awaiting_approval",
      "state_label": "Awaiting approval",
      "overlays": [],
      "change_slug": "epic-m1e2",
      "agent": "",
      "next_action": {"id": "plan.approve", "label": "Approve plan", "enabled": true, "blocked_reason": "", "section": "plan"},
      "needs_you": true,
      "requirement_revision": "…16 hex…",
      "plan_revision": "…16 hex…"
    }
  ],
  "can_mutate": true
}
```

A repository whose profile is not `epic` appears in `repos` and contributes no requirements. A repository that fails to load is reported in `errors: [{"repo", "error"}]`; the rest of the list still returns.

### `GET /api/requirements/{key}`

The list item plus: `outcome` (proposal excerpt), `spec_excerpt`, `validate_ok`, `validate_summary`, `size_gate`, `dual_wiki`, `run` (`null` or `{run_id, request_path, verdict, gate, commit}`), `element_url`, `sections` (the five section ids with `label` and `current`), `approvals` and `events` (empty lists until P4), `release` (`null` until P7).

Errors: `400 invalid_key`, `404 requirement_not_found`.

### Mutations (P4 to P7)

`POST /api/requirements`, and `POST /api/requirements/{key}/plan/request | plan/approve | assign | fix | docs/refresh | evidence/approve | runs/link | element/event | release`.

Every mutation:

- needs `Idempotency-Key` (header) — a replay returns the stored status and body, with `Idempotent-Replay: true`
- is refused with `403 read_only` for a read-only caller, and with `403 allowed_from_loopback_or_lenses_allow_actions` off loopback
- carries the revisions it was decided on; a mismatch is `409 stale_revision` with the current revisions in the body
- appends one event to the ledger and returns the fresh record

`GET /api/agents/process` returns lanes, nodes, edges and per-node requirement queues derived from ledger events, plus `unlinked_runs`.

## Ledger

Append-only JSON lines at `<workspace>/.lenses-local/requirements/<repo>/<EPIC>.events.jsonl`. One event per line: `{seq, ts, type, actor, key, requirement_revision, plan_revision, run_id, commit, correlation_id, idempotency_key, payload}`. Events are never rewritten or deleted; an approval that a later revision invalidates stays in the file and is reported as `valid: false`.

Rules (P4):

- `seq` starts at 1 and grows by one per event in that file. `ts` is UTC, `YYYY-MM-DDTHH:MM:SSZ`.
- `type` is lowercase dotted (`plan.approved`, `evidence.approved`; P5 and P7 add theirs). `payload` is a JSON object.
- One event is one `write` of one line, flushed and synced, under a lock held per file (a thread lock, and an advisory file lock where the platform has one).
- A line that is not a JSON object is damage, not data: readers skip it, appends continue after it on a new line, and `seq` never repeats.
- The repository and Epic id in the path come from a key that `split_key` accepted. Nothing else reaches the file system.

## Access (P4)

`lenses/requirements/access.py` answers one question per repository for one caller:

| Field | Meaning |
|---|---|
| `can_read` | `project_access_bundle(...)["can_read_project"]` |
| `can_mutate` | `can_read`, and the client passes `client_may_run_shell_actions`, and the actor is not `anonymous`, and the bundle's `can_write_project` |
| `reason` | empty, or `allowed_from_loopback_or_lenses_allow_actions`, or `sign_in_required`, or `read_only` — the first that applies, in that order |
| `actor` | the session login; else `local-dev@lenses.loopback` for a loopback client of a workspace whose policy is not enforced; else `anonymous` |

- A decision is recorded under a name. `LENSES_ALLOW_ACTIONS` lets a remote client in but gives it no name, so a remote client without a session reads and cannot mutate (`403 sign_in_required`). Decided at G4 (F-D-003); before that such a client could approve as `anonymous`.
- Behind a reverse proxy every client looks like the loopback client. A proxied deployment must enforce the access policy, or every visitor acts as `local-dev@lenses.loopback`. This is how the rest of Studio already behaves; it is not changed here.
- A repository the caller cannot read is treated exactly like one that does not exist: absent from the list, `404 requirement_not_found` for its records and for mutations on them, with the same body.
- The list carries `can_mutate` per repository (`repos[].can_mutate`); the top-level `can_mutate` is true when at least one listed repository can be mutated. Each requirement's next action is resolved with its own repository's access.
- `errors[].error` in the list is the exception's type name only, like a failed request. The message stays on the server.

## Approvals (P4)

Two event types, both in `lenses/requirements/approvals.py`. Each function takes the fresh record of the requirement and refuses with a status, a code and a sentence; it appends nothing when it refuses.

| | `plan.approved` | `evidence.approved` |
|---|---|---|
| Caller sends | `requirement_revision`, `plan_revision` | the same, plus `run_id`, `commit` |
| Bound to | both revisions | both revisions, the run and its commit |
| Required next action | `plan.approve`, enabled | `evidence.approve`, enabled |

Checks, in this order; the first that fails answers:

1. `400 missing_revision` — a revision is missing or empty. Evidence only, next: `400 missing_evidence` — `run_id` or `commit` is missing or empty.
2. `409 stale_revision` — a revision differs from the record's; the body carries `current: {requirement_revision, plan_revision}`.
3. `409 action_not_available` — the record's next action is another one, or it is not enabled; `detail` is the record's `blocked_reason` when it has one; the body carries `next_action`.
4. Evidence only: `409 run_not_passed` when there is no run or its verdict is not `pass`; `409 run_has_no_commit` when the run reports no commit; `409 stale_evidence` when `run_id` or `commit` differs from the run's, with `current: {run_id, commit}`.

Validity, computed on every read and never stored:

- A plan approval is valid while both of its revisions equal the current ones.
- An evidence approval is valid while both revisions equal the current ones, the current run has the same `run_id` and `commit`, and the run's verdict is `pass`.
- An approval that is no longer valid stays in the ledger and in `approvals`, with `valid: false` and a sentence in `invalid_reason`.

The record's `approvals` are `{kind: "plan"|"evidence", seq, ts, actor, requirement_revision, plan_revision, run_id, commit, valid, invalid_reason}`, oldest first. Its `events` are the ledger's events, oldest first, each without its `idempotency_key`.

Only the newest plan approval decides whether a `charged` requirement returns to approval; evidence approvals do not count for that rule, and a run that is under way (`apply`) is not interrupted (D08).

Effects on the phase mapping:

- `verify` with a valid evidence approval is `release` / `release_ready` (the row above).
- `charged` whose newest plan approval is not valid is `plan` / `awaiting_approval`: a plan that changed after approval is approved again before an agent is assigned. A `charged` requirement with no plan approval in its ledger (it was charged from the old board) stays `build` / `ready`.

## Idempotency (P4)

- Header `Idempotency-Key`: 8 to 128 characters of `A-Z a-z 0-9 . _ : -`. Missing is `400 idempotency_key_required`; any other value is `400 invalid_idempotency_key`.
- The store is `<workspace>/.lenses-local/requirements-idempotency/<first two hex>/<sha256 of the key>.json`: `{fingerprint, status, body, created_at}`. The key itself is not stored.
- The fingerprint is a hash of the actor, the request path and the body as canonical JSON. The same key with another fingerprint is `422 idempotency_key_reused`, and nothing is run.
- A stored answer is replayed with its status and body and the header `Idempotent-Replay: true`. Answers of status 500 and above are not stored.
- Two requests with the same key never run the action twice: the second waits for the first and replays it.
- The ledger is the last word: if the requirement's ledger already holds an event with this key and the store has no answer (the server stopped between the two writes), the action is not run again; the answer is the fresh record, marked as a replay.

## Mutation pipeline (P4)

`lenses/requirements/mutations.py` runs every `POST /api/requirements/...` through these steps; the first that fails answers:

1. Route and key: `404 not_found`, `400 invalid_key`.
2. Client: `403 allowed_from_loopback_or_lenses_allow_actions`.
3. Repository: `404 requirement_not_found` when it is unknown or the caller cannot read it; `403 sign_in_required` when the caller has no name; `403 read_only` when the caller cannot mutate it.
4. Idempotency key: the two `400` answers above.
5. Replay, or `422 idempotency_key_reused`.
6. The fresh record (`404 requirement_not_found`), then the ledger check for this key.
7. The action, with its own checks (for approvals, the list above).
8. `200` with the fresh record.

Answers from step 6 on are stored under the key. P4 routes one action through it, `POST /api/requirements/{key}/evidence/approve`; P5 adds the others.

- Steps 1 to 4 write nothing.
- The fingerprint uses the canonical path `/api/requirements/<repo>:<EPIC>/<route>`, so an encoded or lower-case key is the same request.
- A stored refusal is replayed like a success. A client uses a new key for each attempt a person makes, and the same key only to retry a request whose answer it did not receive.
- An unexpected exception is `500 mutation_failed` with the exception's type name; nothing is stored.
- Step 6 to step 8 run under one lock per requirement, so two decisions on one requirement are never checked against the same record (F-D-001). The lock is inside the server process; another process writing the same ledger is not excluded.
- The answer is worked out first and sent once (F-D-002).

## Production invariants

Each has at least one automated negative test by gate G11 (matrix in leaf M05).

1. A UI approval is a recorded decision, not proof of execution. Only workcell or orchestrator events complete a run or a release.
2. Element commands keep the requirement key, run id, correlation id and approved revision. "Prepared" and "copied" are the only states Lenses records by itself; "sent" and "acknowledged" need an authoritative event.
3. Plan approval binds to one requirement revision and one plan revision.
4. Evidence binds to one run and one commit.
5. Linking an orphan run never changes its verdict.
6. A dirty repository, an unfinished gate or stale Studio data blocks the affected action.
7. Dispatch and release are idempotent.
8. Read-only users see the same evidence with controls disabled and a reason.
9. Only server-authorized changes affect approval policy, capability or deployment.
10. Optional legacy modules stay reachable through a deliberate entry; hiding an entry never deletes a route.

## Frontend structure

Everything new lives under `lenses-enterprise/src/features/clear/`: `shell/`, `ui/`, `requirements/`, `requirement/`, `agents/`, `repos/`, `ship/`, `settings/`, `api/`, `styles/clear-ui.css`.

- Flag: `lensesClearUiEnabled()` — env `VITE_LENSES_CLEAR_UI`, localStorage `lenses_clear_ui` (`'1'` on, `'0'` off), default off until N01, no Electron auto-on.
- Class prefix `lc-`, root scope `.lc-root`, theme attribute `data-lc-theme="light|dark"` on the root, theme stored under localStorage `lenses_clear_theme`.
- Routes (under the `/studio` basename): `/requirements`, `/requirements/:key/:section`, `/agents`, `/repos`, `/repos/:name`, `/ship/:panel` (`environments`, `pipeline`, `flows`), `/settings/models`, `/settings/fleet`, `/settings/features`, `/settings/setup`. `/requirements/:key` redirects to its current section. Old `?panel=` forms redirect to the path form.
- No drag-to-transition. No permanent right rail. No floating assistant launcher.
- Native `button`, `a`, `input`, `select`, `details`, `dialog`. `aria-current` on current navigation, `aria-pressed` on toggles, one live status region.

### Tokens

| Role | Light | Dark |
|---|---|---|
| Canvas | `#f8fafc` | `#070b12` |
| Surface | `#ffffff` | `#111827` |
| Primary text | `#0b1220` | `#f8fafc` |
| Secondary text | `#526173` | `#b6c0cf` |
| Main action | `#a34c0a` | `#fbbf24` |
| Border | `#dce2e8` | `#303d50` |

Sidebar 184 px, top bar 56 px, breakpoints 700, 900 and 1200 px, bottom navigation at 700 px and below, process canvas 340 px high. Base type 16 px system sans; spacing 4, 8, 12, 16, 20, 24, 32, 40 px; radii 6 to 10 px. The full token list is `workbench/clear-ui-pack/dist/styles.css` and `dist/flow-ui.css`.

### Process map

Lanes People, Agents, Workcells. Nodes `define`, `plan`, `approve`, `assign`, `execute`, `verify`, `evidence`, `release`, `deploy`. One return edge `verify` to `assign`, labelled "Fix & retest", dashed. Node state comes from ledger events, including retried and failed steps. Full node and edge list: `docs/design/ux-interface/clear-ui/flow-map.json`.

## Forbidden in product code

- Prototype data or keys: `LENSES_SEED`, `lenses-clear-v1`, `example.org`.
- A timer that stands in for a server transition. A timer with a real purpose carries a `lc-timer-ok: <reason>` comment on the same line.
- `sessionStorage` for run linking, approvals or any authorization decision.
- Secrets or authorization decisions in browser storage.
- Mermaid in any Markdown file.

## Amendments

| Date | Step | Change | Reason |
|---|---|---|---|
| 2026-11-26 | S02 | Initial version. | Program start. |
| 2026-11-26 | S03 | `next_action` carries `section`. The record read model is its own module (`record.py`), and P5 actions share `actions.py`; the plan listed one `read_model.py`. | The frontend needs the section an action opens without a label lookup. Separate modules keep each file well inside the footprint band once approvals, events and release attach. |
| 2026-11-26 | S03 | `requirement_revision` is always present for a known Epic; only `plan_revision` is empty without a change folder. | A draft requirement has no change folder yet and still needs a revision to bind "Create a plan" to. |
| 2026-11-27 | G3 | Sections "Access", "Approvals", "Idempotency" and "Mutation pipeline" added, and the ledger rules. | P4 needs the order of checks and the stored shapes fixed before its leaves are written. |
| 2026-11-27 | G3 | P4 gains four leaves: D07 (task checkboxes are not part of the plan revision), D08 (a `charged` requirement whose plan changed after approval returns to `awaiting_approval`), D09 (the list and the record answer per caller; the second half of D05, which was seven files as one leaf) and D10 (the mutation pipeline with the evidence approval route). E06 in P5 is delivered by D10. | An agent ticks `tasks.md` while it builds, which would make every plan approval look outdated. "A changed revision invalidates readiness" needs a state the person can act on. The P4 test stage is over HTTP and needs one whole route; evidence approval is whole with the ledger and the read model alone, while plan approval also moves the Epic on the charge and stays in P5 (E02). |
| 2026-11-27 | G3 | A repository the caller cannot read is answered like one that does not exist. `errors[].error` carries the exception type only. | Decided ahead of the G4 Security review (G1 concern 3): no repository name or host path reaches a caller who may not see it. |
