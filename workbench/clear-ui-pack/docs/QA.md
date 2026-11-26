# Verification record — updated 26 November 2026

## Flow/process update checks

- Desktop visual review of requirements Flow and three-lane Agents process map.
- Card quick inspection → Plan approval → agent assignment → simulated completion; confirmed the requirement advanced to Review.
- Repository swimlane collapse/expand, Agent grouping selection, Flow/List switch, and scoped Runs view.
- One-requirement trace, process-node queue selection, Focus mode and Escape restoration.
- Stale documentation refresh for REQ-139; verified the trace inspector automatically moved from Test & check docs to Accept evidence.
- Removed duplicate requirement navigation; its lifecycle alone opens Define/Plan/Build/Review/Release.
- Responsive frames at 390px and 768px; Requirements and Agents maps pan within their own regions. Body width equalled scroll width (375/375 and 753/753 CSS pixels including scrollbar effects).
- Inspected light/dark map rendering and mobile bottom navigation.
- JavaScript syntax checks and standalone embedding/ZIP integrity validation after final source updates.

## Previous retained checks (25 November)

- JavaScript syntax checked with `node --check` for `app.js` and `data.js`.
- Desktop browser: Requirements list, requirement Plan, approval dialog, agent assignment, simulated run completion, evidence review, release preparation, release confirmation, completed rollout.
- New requirement: entered title/outcome/two criteria; created REQ-147; generated its sample plan; observed the review state.
- Global search: searched documentation; opened REQ-139 from the result.
- Stale documentation: refreshed the two wiki views and observed the transition to an available evidence-approval action.
- Unlinked run: associated RUN-2085 with a requirement and observed the updated Agents row.
- Responsive inspection: embedded 390px and 768px viewports; Requirements and a requirement detail. No body horizontal overflow in either measured view (375px and 753px content width with scrollbars).
- Mobile interaction: opened a requirement, switched to Plan, and changed to dark mode. Verified the bottom navigation, stacked content, and single visible section.
- Corrected a tablet top-bar wrapping issue, a skip-link routing issue, and dynamic acceptance-criterion counts found during review.
- Previous browser checks: list/board switching (superseded by Flow/List), error-state retry, Settings navigation, sample workspace reset, and return to light theme.
- Source migration mapping: all 64 existing screen IDs covered once; source dispositions preserved; seven essential destination screen types represented.

## Verification limits

Browser QA exercises the primary flow and selected exception paths; it is not an exhaustive automated regression suite. Responsive testing used viewport-sized frames, not physical devices. The prototype's sample timers, records, evidence, preferences, and releases do not validate any production API, provider, repository, workcell, Element room, permission system, or deployment. No current production React source was present in the input archive.

## Rebuild acceptance checklist

- [ ] Bind all core views to authoritative existing data.
- [ ] Verify immutable requirement/plan/evidence/run/commit relationships.
- [ ] Test UI approval separately from Element message delivery and workcell execution.
- [ ] Verify stale, blocked, dirty repo, disconnected, and permission-denied actions.
- [ ] Verify rollback and failed releases; never infer success from a submitted command.
- [ ] Check all 64 legacy route dispositions with actual query and entity context.
- [ ] Exercise keyboard-only navigation, focus restoration, screen reader labels, reduced motion, and actual mobile devices.
- [ ] Confirm no fixture data, fake success responses, or demo local storage can be used by the production build.
