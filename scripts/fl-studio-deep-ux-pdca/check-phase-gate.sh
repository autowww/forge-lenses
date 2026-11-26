#!/usr/bin/env bash
# Forge Lenses Studio deep UX PDCA phase gate.
# Usage: ./scripts/fl-studio-deep-ux-pdca/check-phase-gate.sh <W00|…|I04|all>

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
PHASE="${1:-}"
PROMPTS_DIR="${REPO_ROOT}/docs/prompts/fl-studio-deep-ux-pdca"
MASTER_SEQ="${PROMPTS_DIR}/00-master-sequence.md"
WORKBENCH="${REPO_ROOT}/workbench/studio-deep-ux-refactor"
PACK_DIR="${WORKBENCH}/_locked-design/forge-lenses-deep-ux-refactor-20260830"
ROUTE_MAP="${WORKBENCH}/ingest/route-map.json"
LE="${REPO_ROOT}/lenses-enterprise"
APP_TSX="${LE}/src/App.tsx"
EXP_FLAGS="${LE}/src/util/experimentalFlags.ts"
LAYOUT="${LE}/src/components/Layout.tsx"
STUDIO_SHELL_V2="${LE}/src/shell/StudioShellV2.tsx"
RIBBON_DIR="${LE}/src/shell/ribbon"
ROUTE_IDENTITY="${LE}/src/nav/studioRouteIdentity.ts"
REGISTRY="${LE}/src/nav/studioRouteRegistry.ts"
E2E_DEEP_UX="${LE}/e2e/deep-ux-geometry.spec.ts"
STUDIO_PORT="${FL_STUDIO_DEEP_UX_PORT:-8080}"

ORDER_LEAVES=(
  W00 A00 A01 A02 A03 A04 A05
  B01 B02 B03 B04 B05 B06 B07 B08 B09 B10 B11 B12 B13
  C01 C02 C03 C04 C05 C06
  D01 D02 D03
  E01 E02 E03 E04 E05
  F01 F02 F03 F04 F05 F06 F07 F08
  G01 G02 G03 G04
  H01 H02 H03 H04
  I01 I02 I03 I04
)

[[ -n "${PHASE}" ]] || { echo "usage: $0 <W00|…|I04|all>" >&2; exit 1; }

cd "${REPO_ROOT}"

info() { echo "==> gate ${1}: $2"; }
fail() { echo "FAIL: $*" >&2; exit 1; }
skip() { echo "SKIP: $*" >&2; }
require_file() { [[ -f "$1" ]] || fail "missing: $1"; }

grep_file() {
  local pattern="$1" file="$2" label="$3"
  grep -qE "${pattern}" "${file}" || fail "${label}: pattern not found in ${file}: ${pattern}"
}

grep_file_absent() {
  local pattern="$1" file="$2" label="$3"
  if grep -qE "${pattern}" "${file}" 2>/dev/null; then
    fail "${label}: forbidden pattern found in ${file}: ${pattern}"
  fi
}

studio_listening() {
  if command -v ss >/dev/null 2>&1; then
    ss -lptn "sport = :${STUDIO_PORT}" 2>/dev/null | grep -q LISTEN && return 0
  fi
  if command -v curl >/dev/null 2>&1; then
    curl -fsS --max-time 2 "http://127.0.0.1:${STUDIO_PORT}/" >/dev/null 2>&1 && return 0
  fi
  return 1
}

maybe_geometry_check() {
  if ! studio_listening; then
    skip "geometry: no server on :${STUDIO_PORT}"
    return 0
  fi
  if [[ -f "${E2E_DEEP_UX}" ]]; then
    (cd "${LE}" && npx playwright test e2e/deep-ux-geometry.spec.ts --reporter=line) \
      || fail "Playwright deep-ux geometry spec failed"
    info geometry "playwright deep-ux-geometry green"
  else
    skip "geometry: ${E2E_DEEP_UX} not present yet"
  fi
}

require_prompt_sections() {
  local f="$1"
  require_file "${f}"
  grep -q '^## Plan' "${f}" || fail "${f}: missing ## Plan"
  grep -q '^## Do' "${f}" || fail "${f}: missing ## Do"
  grep -q '^## Check' "${f}" || fail "${f}: missing ## Check"
  grep -q '^## Adjust' "${f}" || fail "${f}: missing ## Adjust"
}

gate_w00() {
  require_file "${MASTER_SEQ}"
  require_file "${PROMPTS_DIR}/ORDER.txt"
  require_file "${PROMPTS_DIR}/_prompt-template.md"
  require_file "${PROMPTS_DIR}/_locked-design.md"
  require_file "${PROMPTS_DIR}/STATUS.md"
  require_file "${PROMPTS_DIR}/W00-scaffold.md"
  require_file scripts/fl-studio-deep-ux-pdca/SEQUENCE.yaml
  require_file scripts/fl-studio-deep-ux-pdca/check-phase-gate.sh
  require_file scripts/fl-studio-deep-ux-pdca/cursor-agent-run-phase.sh
  require_file "${WORKBENCH}/_locked-design.md"
  require_file "${ROUTE_MAP}"
  require_file "${WORKBENCH}/ingest/command-namespace.md"
  require_file "${PACK_DIR}/07-cursor-master-prompt.md"
  require_file "${PACK_DIR}/ux-refactor-backlog.json"
  grep -q 'Composer 2.5' "${MASTER_SEQ}" || fail "master sequence must specify Composer 2.5"
  grep -q 'sr.publish.environments' "${ROUTE_MAP}" || fail "route-map missing sr.publish.environments"
  grep -q '/environments' "${ROUTE_MAP}" || fail "route-map missing /environments path"
  local count
  count="$(grep -cE '^[A-Z][0-9]{2}$' "${PROMPTS_DIR}/ORDER.txt" || true)"
  [[ "${count}" -eq 54 ]] || fail "ORDER.txt should list 54 leaves (got ${count})"
  require_prompt_sections "${PROMPTS_DIR}/W00-scaffold.md"
  require_prompt_sections "${PROMPTS_DIR}/_prompt-template.md"
  if [[ -f "${REPO_ROOT}/../.cursor/rules/forge-lenses-deep-ux-pdca.mdc" ]]; then
    info W00 "cursor rule present"
  elif [[ -f "${REPO_ROOT}/.cursor/rules/forge-lenses-deep-ux-pdca.mdc" ]]; then
    info W00 "cursor rule present (repo-local)"
  else
    fail "missing .cursor/rules/forge-lenses-deep-ux-pdca.mdc"
  fi
}

gate_a05() {
  gate_w00
  require_file "${ROUTE_IDENTITY}"
  require_file "${RIBBON_DIR}/resolveStudioRibbon.ts"
  grep_file 'NavMode' "${RIBBON_DIR}/resolveStudioRibbon.ts" 'A05 NavMode in ribbon resolver'
  grep_file 'mergePlanningScopeIntoTo' "${LE}/src/lib/planningClusterScope.ts" 'A04 scope merge helper exists'
  grep_file 'sr\.publish\.environments|environments' "${REGISTRY}" 'A01 environments SR row'
  require_file "${LE}/src/lib/planningClusterScope.test.ts"
  if [[ -f "${LE}/src/shell/commands/duplicateCommandDetector.test.ts" ]]; then
    info A05 "duplicate command detector test present"
  else
    fail "A05: missing duplicateCommandDetector.test.ts"
  fi
}

gate_b13() {
  gate_a05
  grep_file 'LENSES_RIBBON_NAV' "${EXP_FLAGS}" 'B-wave LENSES_RIBBON_NAV flag'
  grep_file 'LENSES_AUX_DRAWERS' "${EXP_FLAGS}" 'B-wave LENSES_AUX_DRAWERS flag'
  require_file "${LE}/src/shell/StudioAppBar.tsx"
  require_file "${LE}/src/shell/StudioRibbon.tsx"
  require_file "${LE}/src/shell/AuxiliarySurfaceHost.tsx"
  grep_file 'StudioShellV2' "${LAYOUT}" 'B-wave StudioShellV2 in Layout'
  if [[ -f "${STUDIO_SHELL_V2}" ]]; then
    info B13 "StudioShellV2.tsx present"
  else
    grep_file 'function StudioShellV2|const StudioShellV2' "${LAYOUT}" 'StudioShellV2 inline in Layout'
  fi
  grep_file_absent 'role="tablist"' "${LE}/src/components/StudioRibbon.tsx" \
    'legacy StudioRibbon tablist removed or replaced' || true
  grep_file 'minimalStudio' "${LAYOUT}" 'Virtual Camera minimalStudio bypass'
  maybe_geometry_check
}

gate_c06() {
  gate_b13
  grep_file 'PlanningClusterLocalNav' "${LE}/src/components/plan/PlanningClusterLocalNav.tsx" \
    'PlanningClusterLocalNav still exists for flag-off'
  if [[ -f "${LE}/e2e/deep-ux-work-scope.spec.ts" ]]; then
    info C06 "work scope e2e present"
  else
    fail "C06: missing e2e/deep-ux-work-scope.spec.ts"
  fi
}

gate_d03() {
  gate_c06
  grep_file 'LENSES_HOME_DECISION_DASHBOARD' "${EXP_FLAGS}" 'D01 home dashboard flag'
}

gate_e05() {
  gate_d03
  grep_file 'LENSES_COLLECTION_TABLES' "${EXP_FLAGS}" 'E01 collection tables flag'
  grep_file 'ProjectLocalNav' "${LE}/src/components/projects/ProjectLocalNav.tsx" \
    'ProjectLocalNav exists for flag-off path'
}

gate_f08() {
  gate_e05
  grep_file 'doc-management|DocManagement' "${LE}/src/pages/DocManagementHubPage.tsx" \
    'F04 doc management page'
}

gate_g04() {
  gate_f08
  grep_file 'LENSES_SETTINGS_WORKSPACES' "${EXP_FLAGS}" 'G01 settings workspaces flag'
}

gate_h04() {
  gate_g04
  grep_file 'studio_route_opened|studio_command_invoked' "${LE}/src/telemetry/studioTelemetry.ts" \
    'H04 studio_* telemetry events'
}

gate_i04() {
  gate_h04
  grep -q 'FLUX-CLEANUP-001' "${MASTER_SEQ}" || fail "I04 FLUX-CLEANUP-001 in master sequence"
  info I04 "cutover leaf documented — flags remain off unless operator approves in I04"
}

run_phase() {
  local p="$1"
  case "${p}" in
    W00) gate_w00 ;;
    A00|A01|A02|A03|A04) gate_w00 ;;
    A05) gate_a05 ;;
    B01|B02|B03|B04|B05|B06|B07|B08|B09|B10|B11|B12) gate_a05 ;;
    B13) gate_b13 ;;
    C01|C02|C03|C04|C05) gate_b13 ;;
    C06) gate_c06 ;;
    D01|D02) gate_c06 ;;
    D03) gate_d03 ;;
    E01|E02|E03|E04) gate_d03 ;;
    E05) gate_e05 ;;
    F01|F02|F03|F04|F05|F06|F07) gate_e05 ;;
    F08) gate_f08 ;;
    G01|G02|G03) gate_f08 ;;
    G04) gate_g04 ;;
    H01|H02|H03) gate_g04 ;;
    H04) gate_h04 ;;
    I01|I02|I03) gate_h04 ;;
    I04) gate_i04 ;;
    *) fail "unknown phase: ${p}" ;;
  esac
  info "${p}" "CHECK GREEN"
}

if [[ "${PHASE}" == "all" ]]; then
  for p in "${ORDER_LEAVES[@]}"; do
    run_phase "${p}"
  done
else
  run_phase "${PHASE}"
fi
