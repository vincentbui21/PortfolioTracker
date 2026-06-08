# Story 8.2: Live Conversion for Dashboard Values

Status: review

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a personal investor,
I want dashboard values to convert live based on my selected display currency,
so that I can read portfolio performance in my preferred currency without changing source valuation integrity.

## Acceptance Criteria

1. Given I select a supported display currency from the dashboard selector, when the dashboard renders hero and summary metrics, then values are shown using the selected currency presentation and symbol.
2. Given conversion-rate data is available, when dashboard values are displayed in non-VND currency, then converted totals and gain/loss values update consistently from the same source VND snapshot.
3. Given conversion rates are missing, stale, or failed, when a non-VND currency is selected, then the UI shows a clear fallback state and does not silently present misleading converted values.
4. Given this story is dashboard conversion only, when conversion logic is implemented, then transaction entry pages, persisted transaction amounts, and valuation engine source calculations remain VND-native.

## Tasks / Subtasks

- [x] Add a display-conversion service seam for dashboard value formatting (AC: 1, 2, 3, 4)
  - [x] Introduce conversion helpers that consume source VND values and target display currency.
  - [x] Keep conversion read-only for presentation and isolate from source ledger values.
  - [x] Add fallback metadata for unavailable or stale conversion rate scenarios.

- [x] Wire converted values into dashboard presentation flow (AC: 1, 2, 3)
  - [x] Apply conversion consistently to hero total, gain/loss, and asset summary cards.
  - [x] Preserve formatting consistency with existing MoneyText and tokenized typography.
  - [x] Keep accessibility labels aligned with selected display currency and amount.

- [x] Implement trust and fail-safe messaging for conversion state (AC: 3)
  - [x] Surface explicit conversion state in trust/feedback region when rate data is delayed or unavailable.
  - [x] Prevent stale or partial conversion from appearing as fully trusted live data.
  - [x] Keep existing refresh and offline messaging coherent with conversion-state messaging.

- [x] Add focused test coverage and regression checks (AC: 1, 2, 3, 4)
  - [x] Unit-test conversion helpers for rounding, symbol mapping, and fallback behavior.
  - [x] Add dashboard-level checks for consistent conversion output across key metrics.
  - [x] Re-run existing regressions to confirm buy/sell inputs and persisted values remain unchanged.

## Dev Notes

### Story Intent
This story delivers live conversion for dashboard display values after selector scaffolding from Story 8.1. It should not mutate underlying source-of-truth portfolio data.

### Source Context and Constraints
- Story sequence in sprint tracking intentionally splits concerns:
  - 8.1 selector affordance/state
  - 8.2 live display conversion
  - 8.3 preserve VND-only transaction inputs
  - 8.4 sync persistence contract VND-only
  - 8.5 final UX clarity and fail-safe polish
- Existing dashboard currently formats values as VND in app/(tabs)/dashboard.tsx.
- Existing store and valuation logic are VND-native in src/state/use-portfolio-store.ts.

### Implementation Guardrails
- Do not convert or rewrite persisted transaction amounts.
- Do not apply conversion inside core valuation math paths.
- Keep conversion logic centralized and deterministic for dashboard rendering.
- Maintain trust-first UX by showing explicit fallback messaging for conversion outages.

### Suggested Technical Approach
- Add a small conversion utility layer near dashboard formatting helpers.
- Use source VND totals from store selectors, then convert only at presentation boundary.
- Add a normalized conversion-state object that UI can map to trust-strip or feedback messages.
- Prefer simple supported-currency scope in this story (matching selector options from 8.1).

### Likely Source Areas to Reuse
- Dashboard rendering and formatting entry points: app/(tabs)/dashboard.tsx
- Shared state and derived totals: src/state/use-portfolio-store.ts
- Trust and feedback patterns: src/components/trust-strip.tsx, src/components/feedback-modal.tsx
- Money presentation primitives: src/components/money-text.tsx

### Testing Requirements
- Verify conversion consistency for total value, gain/loss value, and selected asset summary values.
- Verify fallback behavior when conversion rate is unavailable does not mislabel trust state.
- Verify unchanged behavior for transaction parsing/formatting on buy and sell pages.

### Previous Story Intelligence
- Story 8.1 created selector/state seam and scoped conversion to this story.
- Recent project changes favor incremental, test-backed enhancements over broad refactors.

### Git Intelligence Summary
Recent commits emphasize targeted UX and reliability increments. Continue with a narrow, reversible change set for conversion behavior.

### Project Structure Notes
- Keep implementation within current app/(tabs) and src/state organization.
- Avoid broad file relocation or architecture reshaping in this story.

### References
- Sprint tracking source: _bmad-output/implementation-artifacts/sprint-status.yaml
- Story 8.1 baseline: _bmad-output/implementation-artifacts/8-1-main-page-currency-selector.md
- Product requirement baseline: _bmad-output/planning-artifacts/prd.md
- Architecture constraints: _bmad-output/planning-artifacts/architecture.md
- UX requirements baseline: _bmad-output/planning-artifacts/ux-design-specification.md

## Dev Agent Record

### Agent Model Used
GitHub Copilot - GPT-5.3-Codex

### Debug Log References
- 2026-06-08: Story context created from sprint sequencing, dashboard/store currency constraints, and trust-state UX patterns.
- 2026-06-08: Implemented dashboard-only conversion seam with stale/unavailable/failure fallback to VND presentation and explicit trust messaging.
- 2026-06-08: Validation executed via `npm run test:currency-selector`, `npm run test:budget`, and `npm run test:sync-contract`.
- 2026-06-08: Refined UX per user feedback by removing the always-visible conversion status banner and moving conversion availability feedback into the display-currency modal with save gating.
- 2026-06-08: Updated modal success copy to show timestamped conversion-rate line (example: `08-Jun 02:17 PM - 1 USD = 26.000VND`) and removed extra instructional body text in the currency modal.

### Completion Notes List
- Story scoped to dashboard-only conversion with explicit fallback and no source-data mutation.
- Added `src/features/dashboard/display-currency-conversion.ts` to keep conversion logic presentation-only and separate from valuation persistence.
- Updated dashboard hero/summary rendering to use converted values when conversion is healthy and to clearly disclose VND fallback when conversion is stale/unavailable/failed.
- Added conversion-focused tests in `src/features/dashboard/display-currency-conversion.spec.ts` and included them in the existing TypeScript spec pipeline.
- Removed the in-page "Display conversion active" informational block so conversion state is not redundantly shown outside the selector context.
- Updated currency-selection modal to show conversion API validation status for the currently selected option and block Save when non-VND conversion is not available.
- Kept VND always savable in modal because it does not require conversion API data.
- Replaced generic modal success message with concrete rate display including timestamp and pair quote for selected non-VND currency.
- Removed modal sentence "Select display currency for dashboard values." to keep the dialog concise.

### File List
- _bmad-output/implementation-artifacts/8-2-live-conversion-for-dashboard-values.md
- _bmad-output/implementation-artifacts/sprint-status.yaml
- app/(tabs)/dashboard.tsx
- src/features/dashboard/display-currency-conversion.ts
- src/features/dashboard/display-currency-conversion.spec.ts
- tsconfig.budget-tests.json
- package.json

## Change Log
- 2026-06-08: Initial story file created and marked ready-for-dev.
- 2026-06-08: Implemented dashboard display conversion seam, fail-safe trust messaging, and conversion regression specs; story advanced to review.
- 2026-06-08: Applied post-implementation UX revision: removed persistent conversion banner and enforced modal save gating on conversion availability.
- 2026-06-08: Finalized modal copy and conversion quote format to display timestamped rate line for selected currency.
