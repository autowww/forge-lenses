#!/usr/bin/env bash
# Forge Lenses clear UI PDCA gate.
#
#   check-phase-gate.sh --lint <STEP>   leaf or test-stage file has every required section
#   check-phase-gate.sh <STEP>          lint + scope + denylist + footprint + test-weakening + cumulative + findings
#   check-phase-gate.sh --order         ORDER.txt, STATUS.md and step files agree
#   check-phase-gate.sh --gate <Gn>     phase boundary: order + every step of the phase green + findings closed
#
# Read-only: never writes, commits, builds or starts a server. Runs in well under 30 seconds.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
PACK="docs/prompts/fl-clear-ui-pdca"
ORDER_FILE="${PACK}/ORDER.txt"
STATUS_FILE="${PACK}/STATUS.md"
FINDINGS_DIR="${PACK}/findings"
CUMULATIVE="scripts/fl-clear-ui-pdca/cumulative.tsv"
CLEAR_SRC="lenses-enterprise/src/features/clear"
BAND=700          # tight footprint band (lines)
LEGACY_GROWTH=40  # a file already above the band at HEAD may grow by at most this many lines per leaf

# Feature letters in delivery order. G is reserved for gates.
PHASE_LETTERS=(S A B C D E F H J K L M N R)

cd "${REPO_ROOT}"

info() { echo "==> ${1}: ${2}"; }
fail() { echo "FAIL: $*" >&2; exit 1; }

usage() {
  echo "usage: $0 [--lint] <STEP> | --order | --gate <Gn>" >&2
  exit 2
}

# ---------------------------------------------------------------- helpers

order_ids() { grep -vE '^\s*(#|$)' "${ORDER_FILE}" | awk '{print $1}'; }

is_stage_step() { [[ "$1" =~ ^[A-Z]-T[1-4]$ ]]; }
is_gate_step() { [[ "$1" =~ ^G[0-9]+$ ]]; }

step_letter() { echo "${1:0:1}"; }

letter_index() {
  local i
  for i in "${!PHASE_LETTERS[@]}"; do
    [[ "${PHASE_LETTERS[$i]}" == "$1" ]] && { echo "$i"; return 0; }
  done
  echo "-1"
}

# Leaf file: <STEP>-<slug>.md. A feature's four test steps share one file: <letter>-T-<slug>.md.
step_file() {
  local step="$1" prefix matches
  if is_stage_step "${step}"; then prefix="$(step_letter "${step}")-T-"; else prefix="${step}-"; fi
  matches=()
  while IFS= read -r f; do matches+=("$f"); done < <(compgen -G "${PACK}/${prefix}*.md" || true)
  [[ ${#matches[@]} -le 1 ]] || fail "step ${step}: more than one file matches ${PACK}/${prefix}*.md"
  [[ ${#matches[@]} -eq 1 ]] && echo "${matches[0]}"
  return 0
}

status_of() {
  awk -F'|' -v id="$1" '{ k=$2; gsub(/[ `]/,"",k); if (k==id) { s=$3; gsub(/ /,"",s); print s; exit } }' "${STATUS_FILE}"
}

# Files changed against HEAD plus untracked files. Submodule content is not ours to judge.
changed_files() {
  {
    git diff --name-only --ignore-submodules=all HEAD
    git ls-files --others --exclude-standard
  } | sort -u
}

is_test_path() {
  [[ "$1" =~ (^|/)tests/ || "$1" =~ (^|/)e2e/ || "$1" =~ \.(test|spec)\.(ts|tsx|mjs|js)$ || "$1" =~ (^|/)test_[^/]*\.py$ ]]
}

is_source_path() {
  [[ "$1" =~ \.(py|ts|tsx|css|sh|mjs|js)$ ]] || return 1
  [[ "$1" == lenses/static/* || "$1" == workbench/* || "$1" == tests/fixtures/* ]] && return 1
  return 0
}

# Lines added by the working tree to one file (whole file when untracked).
added_lines() {
  local f="$1"
  if git ls-files --error-unmatch -- "$f" >/dev/null 2>&1; then
    git diff --ignore-submodules=all -U0 HEAD -- "$f" | grep -E '^\+' | grep -vE '^\+\+\+' || true
  else
    sed 's/^/+/' "$f"
  fi
}

# ---------------------------------------------------------------- guards

LEAF_SECTIONS=(
  '^## Read first' '^## Allowlist' '^## Denylist' '^## Plan' '^## Do'
  '^## Check' '^## Report' '^## Adjust$' '^## Adjust log'
)
LEAF_HEADER=('^- Program:' '^- Phase:' '^- Executor: Grok' '^- Orchestrator: Fable' '^- Prior step:')
STAGE_SECTIONS=(
  '^## Scenarios' '^## Allowlist' '^## T1 Specs' '^## T2 Run' '^## T3 Remediate'
  '^## T4 Re-test' '^## Run limits' '^## Report' '^## Round log'
)
STAGE_HEADER=('^- Program:' '^- Phase:' '^- Tester: Grok' '^- Remediator: Fable' '^- Kind:')

guard_lint() {
  local step="$1" file pat
  file="$(step_file "${step}")"
  [[ -n "${file}" ]] || fail "lint ${step}: no step file under ${PACK}/"
  local -a sections header
  if is_stage_step "${step}"; then
    sections=("${STAGE_SECTIONS[@]}"); header=("${STAGE_HEADER[@]}")
  else
    sections=("${LEAF_SECTIONS[@]}"); header=("${LEAF_HEADER[@]}")
  fi
  for pat in "${header[@]}" "${sections[@]}"; do
    grep -qE "${pat}" "${file}" || fail "lint ${step}: ${file} lacks ${pat}"
  done
  if ! is_stage_step "${step}"; then
    local n
    n="$(allowlist_of "${file}" | wc -l)"
    [[ "${n}" -ge 1 ]] || fail "lint ${step}: allowlist is empty"
    [[ "${n}" -le 6 ]] || fail "lint ${step}: allowlist has ${n} files (limit 6); split the leaf"
    [[ "$(grep -cE '^(pytest|python3 -m pytest|npx vitest run|\.venv/bin/python -m pytest) ' "${file}")" -ge 1 ]] \
      || fail "lint ${step}: no single check command found in ## Check"
  fi
  grep -q '```mermaid' "${file}" && fail "lint ${step}: Mermaid fence in ${file}"
  info lint "${step} ok (${file})"
}

# Backticked paths on bullet lines between "## Allowlist" and the next "## " heading.
allowlist_of() {
  awk '/^## Allowlist/{on=1; next} /^## /{on=0} on && /^- `/{ s=$0; sub(/^- `/,"",s); sub(/`.*/,"",s); print s }' "$1"
}

guard_scope() {
  local step="$1" file f a ok
  file="$(step_file "${step}")"
  local -a allow=()
  while IFS= read -r a; do allow+=("$a"); done < <(allowlist_of "${file}")
  while IFS= read -r f; do
    [[ -n "$f" ]] || continue
    # Exempt: the built bundle and its version bump (committed once per feature), and Fable-owned records.
    case "$f" in
      lenses/static/studio/*|lenses-enterprise/package.json|lenses-enterprise/package-lock.json) continue ;;
      "${STATUS_FILE}"|"${FINDINGS_DIR}"/*|"${file}"|"${CUMULATIVE}") continue ;;
    esac
    ok=0
    for a in "${allow[@]}"; do
      # An allowlist entry is an exact path, or a directory prefix when it ends with "/".
      if [[ "$f" == "$a" ]] || { [[ "$a" == */ ]] && [[ "$f" == "$a"* ]]; }; then ok=1; break; fi
    done
    [[ "${ok}" -eq 1 ]] || fail "scope ${step}: ${f} is outside the allowlist of ${file}"
  done < <(changed_files)
  info scope "${step} ok"
}

guard_denylist() {
  local f hits
  if [[ -d "${CLEAR_SRC}" ]]; then
    hits="$(grep -rnE 'LENSES_SEED|lenses-clear-v1|example\.org|sessionStorage' "${CLEAR_SRC}" || true)"
    [[ -z "${hits}" ]] || fail "denylist: prototype data or sessionStorage under ${CLEAR_SRC}:"$'\n'"${hits}"
    # Timers may not stand in for a server transition. A real need carries an lc-timer-ok note with its reason.
    hits="$(grep -rnE '\b(setTimeout|setInterval)\(' "${CLEAR_SRC}" --include='*.ts' --include='*.tsx' \
      | grep -vE '\.(test|spec)\.tsx?:' | grep -v 'lc-timer-ok:' || true)"
    [[ -z "${hits}" ]] || fail "denylist: timer without an lc-timer-ok reason under ${CLEAR_SRC}:"$'\n'"${hits}"
  fi
  if [[ -d lenses/requirements ]]; then
    hits="$(grep -rnE 'LENSES_SEED|lenses-clear-v1|example\.org' lenses/requirements || true)"
    [[ -z "${hits}" ]] || fail "denylist: prototype data under lenses/requirements:"$'\n'"${hits}"
  fi
  while IFS= read -r f; do
    [[ "$f" == *.md && -f "$f" && "$f" != workbench/* ]] || continue
    grep -q '```mermaid' "$f" && fail "denylist: Mermaid fence in ${f}"
  done < <(changed_files)
  info denylist ok
}

guard_footprint() {
  local f now before
  while IFS= read -r f; do
    [[ -f "$f" ]] || continue
    is_source_path "$f" || continue
    now="$(wc -l < "$f")"
    [[ "${now}" -gt "${BAND}" ]] || continue
    before="$(git show "HEAD:${f}" 2>/dev/null | wc -l || true)"
    before="${before:-0}"
    if [[ "${before}" -le "${BAND}" ]]; then
      fail "footprint: ${f} is ${now} lines (band ${BAND}); it was ${before} at HEAD"
    fi
    [[ $((now - before)) -le "${LEGACY_GROWTH}" ]] \
      || fail "footprint: ${f} was already above the band and grew by $((now - before)) lines (limit ${LEGACY_GROWTH})"
  done < <(changed_files)
  info footprint ok
}

guard_test_weakening() {
  local f hits
  while IFS= read -r f; do
    [[ -f "$f" ]] || continue
    is_test_path "$f" || continue
    hits="$(added_lines "$f" | grep -nE '\.(skip|only|fixme)\(|\bxfail\b|pytest\.mark\.skip|pytest\.skip\(|unittest\.skip|skipIf|skipUnless|\bxit\(|\bxdescribe\(' || true)"
    [[ -z "${hits}" ]] || fail "test weakening: skip, only, fixme or xfail added in ${f}:"$'\n'"${hits}"
  done < <(changed_files)
  info test-weakening ok
}

# cumulative.tsv rows: STEP <TAB> path <TAB> optional extended regex. Fable appends rows when a step closes.
guard_cumulative() {
  local upto="$1" reached=0 id step path pattern
  [[ -f "${CUMULATIVE}" ]] || fail "cumulative: missing ${CUMULATIVE}"
  local -a wanted=()
  while IFS= read -r id; do
    wanted+=("${id}")
    [[ "${id}" == "${upto}" ]] && { reached=1; break; }
  done < <(order_ids)
  [[ "${reached}" -eq 1 ]] || fail "cumulative: ${upto} is not in ${ORDER_FILE}"
  while IFS=$'\t' read -r step path pattern; do
    [[ -n "${step}" && "${step}" != \#* ]] || continue
    [[ " ${wanted[*]} " == *" ${step} "* ]] || continue
    # A step's own rows apply once it is closed; while it is in flight they are its acceptance, not a precondition.
    if [[ "${step}" == "${upto}" && "$(status_of "${step}")" != "green" ]]; then continue; fi
    [[ -e "${path}" ]] || fail "cumulative: ${step} requires ${path}"
    if [[ -n "${pattern:-}" ]]; then
      grep -qE -- "${pattern}" "${path}" || fail "cumulative: ${step} requires /${pattern}/ in ${path}"
    fi
  done < "${CUMULATIVE}"
  info cumulative "ok up to ${upto}"
}

# Index row: | F-<letter>-nnn | scenario | severity | status | class | fix commit | re-test |
open_blocking_findings() {
  grep -HnE '^\| *F-[A-Z]-[0-9]+ *\|[^|]*\| *(blocker|major) *\| *open *\|' "$@" 2>/dev/null || true
}

guard_findings_before() {
  local letter="$1" idx i f hits
  idx="$(letter_index "${letter}")"
  [[ "${idx}" -ge 0 ]] || fail "findings: unknown phase letter ${letter}"
  for ((i = 0; i < idx; i++)); do
    f="${FINDINGS_DIR}/${PHASE_LETTERS[$i]}.md"
    [[ -f "$f" ]] || continue
    hits="$(open_blocking_findings "$f")"
    [[ -z "${hits}" ]] || fail "findings: open blocker or major finding in an earlier feature:"$'\n'"${hits}"
  done
  info findings "no open blocker or major before phase ${letter}"
}

guard_order() {
  local id n_order n_status missing=0 st file
  n_order="$(order_ids | wc -l)"
  n_status="$(grep -cE '^\| *`?[A-Z][A-Z0-9-]* *`? *\| *(planned|ready|red|green|blocked|n/a) *\|' "${STATUS_FILE}" || true)"
  [[ "${n_order}" -eq "${n_status}" ]] || fail "order: ${ORDER_FILE} has ${n_order} steps, ${STATUS_FILE} has ${n_status} rows"
  [[ "$(order_ids | sort | uniq -d | wc -l)" -eq 0 ]] || fail "order: duplicate id in ${ORDER_FILE}"
  while IFS= read -r id; do
    st="$(status_of "${id}")"
    [[ -n "${st}" ]] || { echo "order: ${id} has no STATUS row" >&2; missing=1; continue; }
    is_gate_step "${id}" && continue
    # P0 scaffold steps are done by Fable directly and have no leaf file.
    [[ "$(step_letter "${id}")" == "S" ]] && continue
    file="$(step_file "${id}")"
    # Step files are written one phase at a time; a planned step may not have its file yet.
    if [[ "${st}" != "planned" && "${st}" != "n/a" && -z "${file}" ]]; then
      echo "order: ${id} is ${st} but has no step file" >&2; missing=1
    fi
  done < <(order_ids)
  [[ "${missing}" -eq 0 ]] || fail "order: ORDER.txt, STATUS.md and step files disagree"
  info order "${n_order} steps agree"
}

guard_gate() {
  local gate="$1" id st seen=0 last="" letter="" bad=0 f hits
  guard_order
  # A gate closes every step listed after the previous gate and before itself.
  local -a members=()
  while IFS= read -r id; do
    if is_gate_step "${id}"; then
      [[ "${id}" == "${gate}" ]] && { seen=1; break; }
      members=()
      continue
    fi
    members+=("${id}")
  done < <(order_ids)
  [[ "${seen}" -eq 1 ]] || fail "gate: ${gate} is not in ${ORDER_FILE}"
  for id in "${members[@]}"; do
    st="$(status_of "${id}")"
    [[ "${st}" == "green" || "${st}" == "n/a" ]] || { echo "gate ${gate}: ${id} is ${st}" >&2; bad=1; }
    last="${id}"
  done
  [[ "${bad}" -eq 0 ]] || fail "gate ${gate}: not every step is green"
  letter="$(step_letter "${last}")"
  if [[ "${letter}" != "S" ]]; then
    f="${FINDINGS_DIR}/${letter}.md"
    [[ -f "$f" ]] || fail "gate ${gate}: missing findings file ${f}"
    hits="$(open_blocking_findings "$f")"
    [[ -z "${hits}" ]] || fail "gate ${gate}: open blocker or major finding:"$'\n'"${hits}"
    # Every scenario id declared in the stage file must appear in at least one spec.
    local stage sc
    stage="$(step_file "${letter}-T1")"
    [[ -n "${stage}" ]] || fail "gate ${gate}: missing test-stage file for phase ${letter}"
    while IFS= read -r sc; do
      grep -rqF -- "${sc}" lenses-enterprise/e2e/clear-ui || fail "gate ${gate}: scenario ${sc} has no Playwright test"
    done < <(grep -oE "^- \*\*${letter}-S[0-9]+\*\*" "${stage}" | grep -oE "${letter}-S[0-9]+")
  fi
  guard_findings_before "${letter}"
  guard_cumulative "${last}"
  guard_denylist
  info gate "${gate} ok (${#members[@]} steps)"
}

# ---------------------------------------------------------------- main

[[ $# -ge 1 ]] || usage
for required in "${ORDER_FILE}" "${STATUS_FILE}"; do
  [[ -f "${required}" ]] || fail "missing ${required}"
done

case "$1" in
  --lint)
    [[ $# -eq 2 ]] || usage
    guard_lint "$2"
    ;;
  --order)
    guard_order
    ;;
  --gate)
    [[ $# -eq 2 ]] || usage
    guard_gate "$2"
    ;;
  -*)
    usage
    ;;
  *)
    STEP="$1"
    order_ids | grep -qx -- "${STEP}" || fail "${STEP} is not in ${ORDER_FILE}"
    is_gate_step "${STEP}" && fail "${STEP} is a gate; use --gate ${STEP}"
    guard_lint "${STEP}"
    if ! is_stage_step "${STEP}"; then
      guard_scope "${STEP}"
      guard_footprint
    fi
    guard_denylist
    guard_test_weakening
    guard_cumulative "${STEP}"
    guard_findings_before "$(step_letter "${STEP}")"
    info gate "${STEP} ok"
    ;;
esac
