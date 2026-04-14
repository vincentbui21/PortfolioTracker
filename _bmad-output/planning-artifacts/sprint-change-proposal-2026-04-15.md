# Sprint Change Proposal

**Project:** PortfolioTracker  
**Date:** 2026-04-15  
**Prepared For:** KIET  
**Prepared By:** GitHub Copilot (GPT-5.3-Codex)  
**Mode:** Batch (assumed from direct CC invocation)

## Section 1: Issue Summary

### Triggering Issue
- Triggering story: Epic 4, Story 4.3 (Reconnect Recovery UX for Partial Failures)
- Discovery context: Implementation readiness assessment found a critical sequencing defect.

### Core Problem Statement
Epic 4 Story 4.3 depends on FR31 sync-state behavior that is primarily implemented in Epic 5. This creates a forward dependency that breaks epic independence and can block delivery when epics are executed in sequence.

### Evidence
- Readiness report finding (critical): "Epic 4 Story 4.3 relies on FR31 sync-state semantics that are primarily implemented in Epic 5."
- Current epics mapping:
  - FR31 primary ownership: Epic 5
  - Story 4.3 includes FR31 and FR37

## Section 2: Impact Analysis

### Checklist Execution Status

#### 1) Understand Trigger and Context
- [x] 1.1 Trigger story identified (Epic 4 Story 4.3)
- [x] 1.2 Core problem defined (mis-sequenced dependency)
- [x] 1.3 Evidence gathered (readiness findings + FR coverage map)

#### 2) Epic Impact Assessment
- [x] 2.1 Current epic viability reviewed
- [x] 2.2 Epic-level changes identified
- [x] 2.3 Future epics reviewed for dependency impact
- [x] 2.4 Invalidated/new epic check completed (no new epic required)
- [x] 2.5 Epic order/priority check completed (order guidance needed)

#### 3) Artifact Conflict and Impact Analysis
- [x] 3.1 PRD conflict check (no core goal conflict)
- [x] 3.2 Architecture conflict check (needs explicit execution contract artifacts)
- [x] 3.3 UX conflict check (no flow conflict; depends on sync-state availability)
- [!] 3.4 Secondary artifacts impact (sprint-status not yet initialized in implementation artifacts)

#### 4) Path Forward Evaluation
- [x] 4.1 Direct Adjustment evaluated
- [x] 4.2 Potential Rollback evaluated
- [x] 4.3 PRD MVP Review evaluated
- [x] 4.4 Recommended path selected

#### 5) Proposal Components
- [x] 5.1 Issue summary prepared
- [x] 5.2 Epic and artifact impact documented
- [x] 5.3 Recommended path and rationale documented
- [x] 5.4 MVP impact and action plan defined
- [x] 5.5 Agent handoff plan defined

#### 6) Final Review and Handoff
- [x] 6.1 Checklist reviewed
- [x] 6.2 Proposal validated for consistency
- [ ] 6.3 User approval pending
- [N/A] 6.4 sprint-status.yaml update pending until approval and artifact creation
- [ ] 6.5 Next-step confirmation pending

### Epic Impact
- Epic 4 impacted: Story 4.3 should no longer own FR31 capability that is architecturally rooted in Epic 5.
- Epic 5 impacted: must explicitly provide reusable sync-status contract before/for Epic 4 reconnect UX.
- Epic sequencing impacted: explicit execution assumptions are required.

### Story Impact
- Story 4.3 requires scope narrowing to FR37-focused reconnect failure handling.
- Story 5.2/5.5 should explicitly define sync state contract and telemetry contract availability.
- Several stories need stronger negative-path acceptance criteria: 1.2, 2.1, 3.3, 6.1.

### Artifact Conflict Summary
- PRD: no mandatory scope reduction required.
- Epics: requires edits to FR mapping and Story 4.3 acceptance criteria.
- Architecture: add concrete pre-coding artifacts already recommended by architecture/readiness:
  1. Offline safety matrix
  2. Canonical sync event schema
  3. Canonical valuation specification
- UX spec: no structural conflict; dependent on explicit sync-state contract delivery.

### Technical Impact
- No rollback required.
- Moderate planning update required to prevent blocked implementation and AC ambiguity.
- Timeline impact: low to medium (planning refinement sprint, not architecture redesign).

## Section 3: Recommended Approach

### Options Evaluated

1. Option 1: Direct Adjustment
- Viable: Yes
- Effort: Medium
- Risk: Low
- Notes: Resolve dependency by re-scoping stories and clarifying ownership/contracts.

2. Option 2: Potential Rollback
- Viable: No
- Effort: High
- Risk: Medium
- Notes: No implemented code to rollback; planning-stage corrections are sufficient.

3. Option 3: PRD MVP Review
- Viable: Partially
- Effort: Medium
- Risk: Medium
- Notes: MVP itself remains valid; no scope cut required if epic/story updates are made now.

### Selected Approach
- Selected approach: Hybrid leaning Option 1 (Direct Adjustment + planning guardrails)

### Rationale
This resolves the critical forward dependency without reducing MVP value, preserves momentum, and improves implementation quality by making acceptance criteria and execution contracts explicit.

## Section 4: Detailed Change Proposals

### A) Epics and Stories Changes

#### Change A1: Story 4.3 scope correction (remove FR31 ownership)

Artifact: _bmad-output/planning-artifacts/epics.md  
Story: Epic 4, Story 4.3  
Section: FR mapping

OLD:
- FRs: FR31, FR37

NEW:
- FRs: FR37
- Dependency note: Consumes sync-status contract delivered by Epic 5 foundational sync state stories.

Rationale:
Removes forward ownership conflict while preserving reconnect recovery behavior.

#### Change A2: Add execution-order assumptions section

Artifact: _bmad-output/planning-artifacts/epics.md  
Section: New section under epic list summary

OLD:
- (No explicit epic execution assumptions section)

NEW:
- Add "Epic Execution Assumptions" with:
  - Epic 5 provides canonical sync status state model prior to or in parallel with Epic 4 Story 4.3 integration.
  - Epic 4 focuses on offline-safe behavior and reconnect UX consumption, not ownership of global sync-state contract.

Rationale:
Prevents interpretation drift during sprint planning.

#### Change A3: Strengthen ACs with failure/negative paths

Artifact: _bmad-output/planning-artifacts/epics.md  
Stories: 1.2, 2.1, 3.3, 6.1  
Section: Acceptance Criteria

OLD (example Story 2.1):
- Given I open the buy transaction form
- When I submit valid quantity, invested amount, date, and optional fees
- Then a new holding transaction is saved and reflected in portfolio calculations
- And all persisted financial values use fixed-precision serialization.

NEW (example Story 2.1):
- Given I open the buy transaction form
- When I submit valid quantity, invested amount, date, and optional fees
- Then a new holding transaction is saved and reflected in portfolio calculations
- And all persisted financial values use fixed-precision serialization
- And when any required field is invalid, the save is blocked with inline error guidance
- And when network-dependent validation fails, the app preserves entered data and shows explicit retry guidance.

Rationale:
Improves testability and readiness for implementation.

### B) Architecture-Adjacent Planning Artifacts (New)

#### Change B1: Create offline operation safety matrix

NEW artifact:
- _bmad-output/planning-artifacts/offline-operation-safety-matrix.md

Content to include:
- Action classification table: safe / guarded / blocked
- Expected UX feedback per class
- Sync queue behavior and retry policy links

Rationale:
Prevents inconsistent offline handling.

#### Change B2: Create canonical sync event schema

NEW artifact:
- _bmad-output/planning-artifacts/sync-event-schema.md

Content to include:
- Required fields: eventId, portfolioId, deviceId, occurredAt, schemaVersion, idempotencyKey
- Example events for pending/syncing/success/failed transitions
- Contract ownership and versioning rules

Rationale:
Aligns Epic 4/5 integration and telemetry consistency.

#### Change B3: Create valuation specification

NEW artifact:
- _bmad-output/planning-artifacts/valuation-specification.md

Content to include:
- Canonical formulas for realized, unrealized, combined P/L
- Sell lifecycle update rules for quantity and cost basis
- Rounding/precision and serialization rules

Rationale:
Eliminates valuation ambiguity and avoids formula drift.

### C) PRD Changes

No mandatory PRD text changes required for this correction.

Optional reinforcement:
- Add implementation note in NFR or constraints appendix pointing to canonical valuation and sync contract artifacts once created.

## Section 5: Implementation Handoff

### Scope Classification
- Moderate

### Handoff Recipients and Responsibilities

1. Product Owner / Developer
- Apply epic/story text refinements (A1-A3)
- Confirm sprint ordering assumptions in sprint plan

2. Developer
- Create three planning guardrail artifacts (B1-B3)
- Ensure downstream story tasks reference these contracts

3. Architect (light-touch review)
- Validate consistency of sync-event and valuation specs with architecture decision document

### Success Criteria
- No forward dependency remains between Epic 4 and Epic 5 ownership.
- ACs for designated stories include explicit failure-path behavior.
- Offline/sync/valuation guardrail artifacts exist and are referenced by implementation stories.
- Sprint planning can proceed without blocked stories.

## PRD MVP Impact and Action Plan

### MVP Impact
- MVP scope unchanged.
- Quality and sequencing confidence increased.

### High-Level Action Plan
1. Patch epics story mappings and ACs.
2. Add three guardrail artifacts in planning artifacts.
3. Run sprint planning with explicit epic execution assumptions.
4. Begin story creation/validation cycle.

### Dependencies and Sequencing
- Complete planning patches before sprint planning.
- Ensure Epic 5 sync-state contract assumption is captured before finalizing Epic 4 reconnect story tasks.

---

## Approval Gate

Review complete proposal. Continue [c] or Edit [e]?

## Approval Decision

- User decision: Approved (`yes`)
- Approval date: 2026-04-15
- Conditions: None

## Final Scope Classification

- Classification: Moderate
- Reason: Changes require backlog/story reorganization and planning artifact alignment, but no fundamental PRD/architecture rewrite.

## Handoff Routing

### Route To
1. Product Owner / Developer
2. Developer
3. Architect (review)

### Responsibilities
1. Product Owner / Developer
- Apply Epic 4 and Epic 5 story ownership and sequencing adjustments.
- Update acceptance criteria for identified stories with explicit failure-path checks.

2. Developer
- Create planning guardrail artifacts:
  - `_bmad-output/planning-artifacts/offline-operation-safety-matrix.md`
  - `_bmad-output/planning-artifacts/sync-event-schema.md`
  - `_bmad-output/planning-artifacts/valuation-specification.md`
- Ensure implementation stories reference these artifacts before coding starts.

3. Architect (review)
- Validate sync event schema and valuation spec consistency with architecture decision rules.

### sprint-status.yaml Update Note
- Status: N/A right now (no sprint-status artifact currently exists under `_bmad-output/implementation-artifacts`).
- Action when sprint planning starts: initialize sprint status artifact and reflect approved epic/story adjustments.

## Workflow Execution Log

- Issue addressed: Cross-epic forward dependency risk and acceptance-criteria ambiguity discovered in implementation readiness assessment.
- Change scope: Moderate.
- Artifacts modified in this workflow:
  - `_bmad-output/planning-artifacts/sprint-change-proposal-2026-04-15.md`
- Artifacts identified for next updates:
  - `_bmad-output/planning-artifacts/epics.md`
  - `_bmad-output/planning-artifacts/offline-operation-safety-matrix.md`
  - `_bmad-output/planning-artifacts/sync-event-schema.md`
  - `_bmad-output/planning-artifacts/valuation-specification.md`
- Routed to: Product Owner / Developer / Architect.

## Success Criteria for Handoff Completion

1. Story 4.3 no longer owns FR31; dependency is explicit and non-blocking.
2. Target stories include negative-path acceptance criteria.
3. Three guardrail planning artifacts exist and are referenced by story tasks.
4. Sprint planning can proceed without sequencing ambiguity.

## Workflow Completion

Correct Course workflow complete, KIET!

Next recommended action: run Sprint Planning (`SP`) to initialize implementation sequencing with these approved changes.
