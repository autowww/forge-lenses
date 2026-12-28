// Test data only. Never import this module from product code.
import type {
  NextAction,
  PhaseId,
  RequirementItem,
  RequirementsList,
  SectionId,
} from '../../api/requirements'

const DIRTY_REPO = 'The repository has uncommitted changes.'

function action(
  id: string,
  label: string,
  enabled: boolean,
  section: SectionId,
  blockedReason = '',
): NextAction {
  return {
    id,
    label,
    enabled,
    blocked_reason: blockedReason,
    section,
  }
}

function item(fields: {
  repo: string
  epicId: string
  title: string
  column: string
  phase: PhaseId
  state: string
  stateLabel: string
  agent: string
  action: NextAction
  needsYou: boolean
  overlays?: string[]
}): RequirementItem {
  const key = `${fields.repo}:${fields.epicId}`
  return {
    key,
    epic_id: fields.epicId,
    repo: fields.repo,
    wbs_rel: `${fields.repo}/docs/requirements/WBS.md`,
    title: fields.title,
    column: fields.column,
    phase: fields.phase,
    state: fields.state,
    state_label: fields.stateLabel,
    overlays: fields.overlays ?? [],
    change_slug: `epic-${fields.epicId.toLowerCase()}`,
    agent: fields.agent,
    next_action: fields.action,
    needs_you: fields.needsYou,
    requirement_revision: `req-${key}`,
    plan_revision: `plan-${key}`,
  }
}

export function sampleList(): RequirementsList {
  return {
    generated_at: '2026-11-26T10:00:00Z',
    phases: [
      { id: 'define', label: 'Define' },
      { id: 'plan', label: 'Plan' },
      { id: 'build', label: 'Build' },
      { id: 'review', label: 'Review' },
      { id: 'release', label: 'Release' },
    ],
    repos: [
      {
        name: 'alpha',
        wbs_rel: 'alpha/docs/requirements/WBS.md',
        profile: 'epic',
        dirty: false,
      },
      {
        name: 'beta',
        wbs_rel: 'beta/docs/requirements/WBS.md',
        profile: 'epic',
        dirty: true,
      },
    ],
    requirements: [
      item({
        repo: 'alpha',
        epicId: 'M1E1',
        title: 'Capture the onboarding outcome',
        column: 'intent',
        phase: 'define',
        state: 'draft',
        stateLabel: 'Draft',
        agent: '',
        action: action('plan.request', 'Create a plan', true, 'overview'),
        needsYou: true,
      }),
      item({
        repo: 'alpha',
        epicId: 'M1E2',
        title: 'Search across repositories',
        column: 'specify',
        phase: 'plan',
        state: 'planning',
        stateLabel: 'Planning',
        agent: '',
        action: action('plan.wait', 'Waiting for the plan', false, 'plan'),
        needsYou: false,
      }),
      item({
        repo: 'alpha',
        epicId: 'M1E3',
        title: 'Export requirement evidence',
        column: 'ready',
        phase: 'plan',
        state: 'awaiting_approval',
        stateLabel: 'Awaiting approval',
        agent: '',
        action: action('plan.approve', 'Approve plan', true, 'plan'),
        needsYou: true,
      }),
      item({
        repo: 'alpha',
        epicId: 'M1E4',
        title: 'Notify owners on approval',
        column: 'charged',
        phase: 'build',
        state: 'ready',
        stateLabel: 'Ready to build',
        agent: 'builder',
        action: action('assign', 'Assign agent', true, 'agent'),
        needsYou: true,
      }),
      item({
        repo: 'alpha',
        epicId: 'M1E5',
        title: 'Rate-limit the public API',
        column: 'apply',
        phase: 'build',
        state: 'running',
        stateLabel: 'Running',
        agent: 'builder',
        action: action('run.follow', 'Follow the run', false, 'agent'),
        needsYou: false,
      }),
      item({
        repo: 'alpha',
        epicId: 'M1E6',
        title: 'Migrate settings storage',
        column: 'apply',
        phase: 'build',
        state: 'blocked',
        stateLabel: 'Blocked',
        agent: 'builder',
        action: action('fix', 'Request a fix', true, 'agent'),
        needsYou: true,
      }),
      item({
        repo: 'alpha',
        epicId: 'M1E7',
        title: 'Audit trail for approvals',
        column: 'verify',
        phase: 'review',
        state: 'in_review',
        stateLabel: 'In review',
        agent: 'builder',
        action: action('evidence.approve', 'Approve evidence', true, 'evidence'),
        needsYou: true,
      }),
      item({
        repo: 'alpha',
        epicId: 'M1E8',
        title: 'Retire the old importer',
        column: 'archived',
        phase: 'release',
        state: 'closed',
        stateLabel: 'Closed',
        agent: '',
        action: action('none', 'Closed', false, 'release'),
        needsYou: false,
      }),
      item({
        repo: 'beta',
        epicId: 'M1E1',
        title: 'Sync labels from the tracker',
        column: 'charged',
        phase: 'build',
        state: 'ready',
        stateLabel: 'Ready to build',
        agent: 'builder',
        action: action('assign', 'Assign agent', false, 'agent', DIRTY_REPO),
        needsYou: false,
      }),
      item({
        repo: 'beta',
        epicId: 'M1E2',
        title: 'Cache build artifacts',
        column: 'apply',
        phase: 'build',
        state: 'blocked',
        stateLabel: 'Blocked',
        agent: 'builder',
        action: action('fix', 'Request a fix', false, 'agent', DIRTY_REPO),
        needsYou: false,
        overlays: ['blocked'],
      }),
      item({
        repo: 'beta',
        epicId: 'M1E3',
        title: 'Publish the operator guide',
        column: 'verify',
        phase: 'review',
        state: 'docs_stale',
        stateLabel: 'Documentation is stale',
        agent: 'builder',
        action: action('docs.refresh', 'Refresh documentation', true, 'evidence'),
        needsYou: true,
        overlays: ['wiki_stale'],
      }),
    ],
    can_mutate: true,
    errors: [],
  }
}
