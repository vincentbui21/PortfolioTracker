# Story 8.3: Preserve VND-Only Transaction Input Pages

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a personal investor,
I want buy and sell transaction input pages to stay VND-only,
so that ledger consistency and cost-basis correctness are protected while dashboard display currency evolves.

## Acceptance Criteria

1. Given I open buy or sell transaction forms, when I enter amounts, then input labels, placeholders, parsing, and validation continue to use VND conventions.
2. Given I switch dashboard display currency, when I navigate to transaction input pages, then those pages remain unchanged in VND presentation and behavior.
3. Given transactions are saved, when values are persisted and reflected in audit and holdings math, then persisted values remain VND-native without conversion side effects.
4. Given accessibility and comprehension requirements, when transaction forms render, then non-color cues and explicit currency context remain clear and unchanged.

## Tasks / Subtasks

- [ ] Audit and lock transaction input currency boundaries (AC: 1, 2, 3)
  - [ ] Identify all buy and sell amount parse/format helpers currently tied to VND.
  - [ ] Ensure display-currency selector state does not flow into transaction input formatter/parser paths.
  - [ ] Add guardrails in code comments or helper naming to prevent accidental cross-wiring.

- [ ] Preserve VND-only UX on transaction forms (AC: 1, 2, 4)
  - [ ] Keep existing VND suffix and localized format behavior on input forms.
  - [ ] Ensure helper copy and error messages continue to reference VND where relevant.
  - [ ] Maintain accessibility labels so users understand transaction input currency unambiguously.

- [ ] Verify persistence and domain math remain VND-first (AC: 3)
  - [ ] Confirm buy/sell save flows persist VND values with current rounding/precision path.
  - [ ] Confirm realized/unrealized calculations and snapshots are unaffected by display-currency changes.
  - [ ] Confirm no conversion metadata is injected into transaction records in this story.

- [ ] Add focused regression coverage (AC: 1, 2, 3, 4)
  - [ ] Add or extend tests proving selector changes do not alter transaction input parsing behavior.
  - [ ] Re-run transaction and audit-related regressions.
  - [ ] Include at least one end-to-end-ish flow check from form entry to persisted value readback.

## Dev Notes

### Story Intent
This story is a protective boundary story. It ensures multi-currency display features do not leak into transactional data-entry and persistence.

### Source Context and Constraints
- Buy/sell pages currently use explicit VND formatting/parsing helpers in app/buy-entry.tsx, app/sell-entry.tsx, and dashboard embedded forms.
- Store transaction normalization and cost-basis math in src/state/use-portfolio-store.ts are VND-native and must stay so.

### Implementation Guardrails
- Do not add transaction input currency switchers.
- Do not convert entered buy/sell amounts to or from display currency.
- Do not rename persisted fields to imply mixed-currency storage.
- Keep behavioral parity for validation, save, and audit entry formatting.

### Suggested Technical Approach
- Introduce an explicit separation between display-currency helpers and transaction-input helpers.
- Add a lightweight invariant check in transaction save paths to ensure values are treated as VND source amounts.
- Harden regression tests around parseCurrencyInput and formatCurrencyInput call sites.

### Likely Source Areas to Reuse
- Transaction screens: app/buy-entry.tsx, app/sell-entry.tsx, app/(tabs)/dashboard.tsx
- Transaction normalization and persistence: src/state/use-portfolio-store.ts
- Audit surfaces that display transaction deltas: app/(tabs)/audit.tsx

### Testing Requirements
- Verify unchanged parsing for decimal, separators, and invalid input paths on buy/sell forms.
- Verify transaction records and audit snapshots retain expected VND numeric semantics.
- Verify dashboard selector state does not alter transaction form behavior.

### Previous Story Intelligence
- Story 8.2 introduces display conversion and therefore increases risk of accidental scope leakage into form paths.
- Prior stories demonstrated that small UI tweaks can accidentally affect behavior; include regression tests before merge.

### Git Intelligence Summary
Follow the current incremental style with tight scope and explicit regression evidence.

### Project Structure Notes
- Keep modifications local to existing form and store modules.
- Avoid introducing new persistence layers in this boundary story.

### References
- Sprint tracking source: _bmad-output/implementation-artifacts/sprint-status.yaml
- Story 8.1 baseline: _bmad-output/implementation-artifacts/8-1-main-page-currency-selector.md
- Story 8.2 context: _bmad-output/implementation-artifacts/8-2-live-conversion-for-dashboard-values.md
- Product requirement baseline: _bmad-output/planning-artifacts/prd.md
- Architecture constraints: _bmad-output/planning-artifacts/architecture.md

## Dev Agent Record

### Agent Model Used
GitHub Copilot - GPT-5.3-Codex

### Debug Log References
- 2026-06-08: Story context created with emphasis on preserving VND-only transaction boundaries across buy/sell and audit flows.

### Completion Notes List
- Story explicitly constrains transaction input/persistence scope against display-currency feature bleed.

### File List
- _bmad-output/implementation-artifacts/8-3-preserve-vnd-only-transaction-input-pages.md
- _bmad-output/implementation-artifacts/sprint-status.yaml

## Change Log
- 2026-06-08: Initial story file created and marked ready-for-dev.
