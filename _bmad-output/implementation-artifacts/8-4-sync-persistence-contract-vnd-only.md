# Story 8.4: Sync Persistence Contract VND-Only

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a personal investor,
I want sync and persistence contracts to remain VND-only,
so that backup, restore, and cross-device reconciliation stay deterministic while display-currency features are introduced.

## Acceptance Criteria

1. Given portfolio and transaction records are persisted locally, when data is serialized, then financial amounts continue to use existing VND source semantics without display-currency fields.
2. Given sync events or backup artifacts are produced, when payloads are generated, then contract shape remains compatible with current VND-first schema and idempotency logic.
3. Given restore or hydration runs, when data is loaded back into state, then valuations and audit continuity are preserved with no currency-mismatch side effects.
4. Given dashboard display currency can vary, when sync or backup executes, then display preference is either excluded from financial contracts or persisted separately without changing financial event schema.

## Tasks / Subtasks

- [ ] Map and lock financial contract boundaries for sync and persistence (AC: 1, 2, 4)
  - [ ] Identify persisted account snapshot fields and sync event payload fields carrying financial amounts.
  - [ ] Confirm these fields retain VND source semantics and naming.
  - [ ] Ensure display-currency preference cannot mutate financial payload values.

- [ ] Separate display preference persistence from financial contracts (AC: 4)
  - [ ] If preference persistence is needed, store it as UI preference metadata path.
  - [ ] Avoid adding currency-converted amount fields to transaction or valuation records.
  - [ ] Document this boundary in code-level notes near serialization/hydration helpers.

- [ ] Validate backup, restore, and sync compatibility (AC: 2, 3)
  - [ ] Run backup and hydration paths to confirm no schema drift.
  - [ ] Verify change-log or queue event replay remains deterministic.
  - [ ] Verify audit timeline snapshots still reconcile against source transaction amounts.

- [ ] Expand contract and regression tests (AC: 1, 2, 3, 4)
  - [ ] Add tests to assert no new currency-converted financial fields appear in persisted/sync payloads.
  - [ ] Re-run sync contract and pipeline regression suites.
  - [ ] Add negative-case checks to catch accidental display-currency leakage into financial schema.

## Dev Notes

### Story Intent
This story is the contract-hardening step for Epic 8. It ensures financial data contracts remain stable and VND-native despite UI-level currency display flexibility.

### Source Context and Constraints
- Architecture and earlier stories emphasize deterministic event schemas, idempotency, and trust-state clarity.
- Existing sync and persistence logic is centralized in src/state/use-portfolio-store.ts with known contract tests.

### Implementation Guardrails
- Do not change meaning of existing financial fields.
- Do not add derived display-currency numeric fields into transaction, holdings, or event payload contracts.
- Keep event order and replay behavior unchanged.
- Any display preference storage must be explicitly separated from financial source data.

### Suggested Technical Approach
- Review normalize or serialize helpers used by persistence, sync queue, and restore hydration.
- Add explicit typing for financial payload structures and snapshot payload structures to enforce boundaries.
- Add schema assertions in tests for allowed and forbidden keys.

### Likely Source Areas to Reuse
- Persistence and sync orchestration: src/state/use-portfolio-store.ts
- Sync contract tests: src/data/sync-event-contract.spec.ts and related sync specs
- Backup/restore related notes and documentation: docs and existing sync artifacts

### Testing Requirements
- Validate schema shape invariants for persisted account snapshot.
- Validate sync event payload remains backward-compatible and VND-only for financial amounts.
- Validate restore drills still reconstruct consistent totals and audit records.

### Previous Story Intelligence
- Stories 8.1 to 8.3 establish UI-level currency behavior and transactional boundaries; this story codifies data-contract permanence.

### Git Intelligence Summary
Preserve incremental approach with strong regression evidence, especially in contract tests.

### Project Structure Notes
- Keep contract hardening concentrated in existing store and test modules.
- Avoid introducing a new sync protocol in this story.

### References
- Sprint tracking source: _bmad-output/implementation-artifacts/sprint-status.yaml
- Story 8.1 baseline: _bmad-output/implementation-artifacts/8-1-main-page-currency-selector.md
- Story 8.2 context: _bmad-output/implementation-artifacts/8-2-live-conversion-for-dashboard-values.md
- Story 8.3 context: _bmad-output/implementation-artifacts/8-3-preserve-vnd-only-transaction-input-pages.md
- Architecture constraints: _bmad-output/planning-artifacts/architecture.md
- Sync event schema note: _bmad-output/planning-artifacts/sync-event-schema.md

## Dev Agent Record

### Agent Model Used
GitHub Copilot - GPT-5.3-Codex

### Debug Log References
- 2026-06-08: Story context created for VND-only financial schema hardening across persistence, sync, and restore paths.

### Completion Notes List
- Story scopes contract stability and explicitly separates display preferences from financial source data.

### File List
- _bmad-output/implementation-artifacts/8-4-sync-persistence-contract-vnd-only.md
- _bmad-output/implementation-artifacts/sprint-status.yaml

## Change Log
- 2026-06-08: Initial story file created and marked ready-for-dev.
