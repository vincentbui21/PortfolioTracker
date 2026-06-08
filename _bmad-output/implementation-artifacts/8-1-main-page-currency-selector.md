# Story 8.1: Main Page Currency Selector

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a personal investor,
I want to choose a display currency on the main dashboard,
so that I can control how high-level portfolio values are presented while keeping valuation logic trustworthy.

## Acceptance Criteria

1. Given I open the main dashboard, when I view the hero KPI area, then I can see a clear currency selector with at least VND and USD display options.
2. Given I change the selected display currency from the dashboard selector, when the selection is applied, then the selected state updates immediately and is readable with accessible labels and non-color cues.
3. Given I leave and return to the dashboard in the same local session, when the page renders again, then the previously selected display currency remains selected.
4. Given this is Story 8.1 and Story 8.2 handles numeric conversion, when I switch the selector in 8.1, then transaction input pages and ledger math remain VND-native and no sync payload schema is changed in this story.

## Tasks / Subtasks

- [x] Add a dashboard-only display-currency preference model in the shared store (AC: 1, 2, 3, 4)
  - [x] Add a typed display currency union for the selector options (minimum: VND, USD).
  - [x] Add state plus action in the existing Zustand store for selected display currency.
  - [x] Persist this preference through the current local persistence path used by the store.

- [x] Add an accessible currency selector surface in the dashboard hero/trust region (AC: 1, 2)
  - [x] Reuse existing visual primitives (GlassCard, MoneyText, tokenized spacing/colors) instead of introducing a new screen or route.
  - [x] Ensure selector affordance is obvious and usable on mobile widths with 44x44dp touch targets.
  - [x] Add screen-reader labels/hints and selected-state semantics.

- [x] Wire selector state to dashboard presentation scaffolding only (AC: 2, 3, 4)
  - [x] Read selector state in the dashboard and expose selected option in UI copy/badges.
  - [x] Keep all calculation inputs and source values VND-first in this story.
  - [x] Avoid changing buy or sell composer parsing/formatting in 8.1.

- [x] Add focused verification coverage (AC: 1, 2, 3, 4)
  - [x] Add store-level tests for default currency selection, switching behavior, and persistence restore.
  - [x] Add dashboard-level behavioral checks for selector rendering and selected-state update.
  - [x] Run relevant regressions to ensure no transaction input/sync schema drift in this story.

### Review Findings

- [x] [Review][Patch] Selected display currency is serialized into account sync artifacts, breaching the story boundary that no sync payload schema changes should occur in 8.1. [_bmad-output/implementation-artifacts/8-1-main-page-currency-selector.md:18]
- [x] [Review][Patch] Saving display currency updates only in-memory state (`setSelectedDisplayCurrency`) and does not persist immediately, so a restart before later persistence can drop the preference. [src/state/use-portfolio-store.ts:5000]
- [x] [Review][Patch] Currency options in the modal render symbol-only labels and selected styling but no explicit visible non-color selected-state cue text. [app/(tabs)/dashboard.tsx:958]

## Dev Notes

### Story Intent
Story 8.1 introduces selector affordance and preference state on the dashboard. It does not complete live conversion math yet; that is intentionally staged for Story 8.2.

### Source Context and Constraints
- Sprint tracking defines Epic 8 with this sequence:
  - 8.1 main-page currency selector
  - 8.2 live conversion for dashboard values
  - 8.3 preserve VND-only transaction input pages
  - 8.4 sync persistence contract VND-only
  - 8.5 currency UI clarity and fail-safe behavior
- Current dashboard formatting is hardcoded to VND presentation in app/(tabs)/dashboard.tsx.
- Current valuation and transaction normalization are VND-native in src/state/use-portfolio-store.ts.
- Repo memory confirms existing persistence is Zustand + AsyncStorage or SecureStore in current production code paths.

### Implementation Guardrails
- Do not alter ledger persistence units or valuation math in this story.
- Do not refactor transaction forms to multi-currency input in this story.
- Do not modify sync payload schema or backup contracts in this story.
- Keep selector scope on the main dashboard surface to match story key and avoid premature expansion.
- Reuse existing typography, card, and motion primitives to prevent UI style drift.

### Suggested Technical Approach
- Introduce a lightweight display-currency enum/type in the store layer and persist it with existing safe persistence.
- Add a compact segmented control or chip row in the dashboard hero area for VND and USD.
- Expose selected state clearly (selected style + accessibilityState selected) and keep current numeric formatting path unchanged for 8.1 if conversion is not yet implemented.
- Prepare a clean seam for 8.2 by centralizing display-currency reads in dashboard formatting helpers.

### Likely Source Areas to Reuse
- Dashboard screen and value formatting hooks: app/(tabs)/dashboard.tsx
- Shared state and persistence: src/state/use-portfolio-store.ts
- Shared UI primitives: src/components/glass-card.tsx, src/components/money-text.tsx, src/components/screen.tsx
- Design tokens and responsive contracts: src/theme/design-tokens.ts
- Reduced-motion/accessibility patterns: src/hooks/use-reduced-motion.ts

### Testing Requirements
- Add targeted tests for currency preference state transitions and persistence hydration.
- Validate selector interaction on small-screen layout does not regress dashboard spacing.
- Verify no behavioral changes to buy/sell entry parsing and no change to existing VND-based transaction flows.
- Re-run existing regression suites that protect budget/sync or valuation behavior after selector state is introduced.

### Previous Story Intelligence
- Recent stories favored incremental edits in existing screens and store slices, not broad structural rewrites.
- Prior review cycles caught issues where UI polish accidentally impacted behavior; keep changes narrowly scoped and test-backed.
- Existing dashboard already contains dense interactions; add selector with minimal visual and interaction collision risk.

### Git Intelligence Summary
Recent commits indicate the active code style favors focused UX increments and measurable polish:
- feat: integrate splash screen and font loading in layout
- feat: add spending budget management with tests
- feat: add smoother motion and slower total asset count up
- feat: add per asset valuation timestamps after refresh

Match this incremental pattern for Story 8.1.

### Project Structure Notes
- Planned architecture describes broader feature-first organization, but the working codebase still centers dashboard behavior in app/(tabs)/dashboard.tsx and app state in src/state/use-portfolio-store.ts.
- For this story, prioritize compatibility with current structure over large-scale relocation.

### References
- Sprint tracking source: _bmad-output/implementation-artifacts/sprint-status.yaml
- Product requirement baseline: _bmad-output/planning-artifacts/prd.md
- Architecture constraints: _bmad-output/planning-artifacts/architecture.md
- UX requirements baseline: _bmad-output/planning-artifacts/ux-design-specification.md
- Recent precedent stories: _bmad-output/implementation-artifacts/7-1-monthly-allowance-setup-and-remaining-balance.md
- Recent precedent stories: _bmad-output/implementation-artifacts/7-2-tagged-expense-entry-composer.md
- Recent precedent stories: _bmad-output/implementation-artifacts/7-3-spending-allocation-chart-by-tag.md

## Dev Agent Record

### Agent Model Used
GitHub Copilot - GPT-5.3-Codex

### Debug Log References
- 2026-06-08: Story context created from sprint-status sequencing, current dashboard/store currency handling, architecture/UX constraints, and recent implementation patterns.
- 2026-06-08: Added shared display currency model, persisted selectedDisplayCurrency in store snapshots, wired dashboard hero selector, and validated with focused selector tests plus budget/sync regressions.
- 2026-06-08: Expanded display currency option set to include EUR and updated selector UI captions to symbol-first rendering (`₫`, `$`, `€`) with aligned helper/spec coverage.
- 2026-06-08: Reworked selector interaction to one top-right trigger button and a dashboard-consistent modal picker with explicit Cancel/Save actions.

### Completion Notes List
- Ultimate context engine analysis completed - comprehensive developer guide created.
- Story scoped to selector and state only, with explicit boundaries against conversion, transaction currency changes, and sync contract changes.
- Implemented a dashboard-only display currency preference (VND/USD) in Zustand store with persistence through the existing account snapshot path.
- Updated implementation plan scope for selector options to VND/USD/EUR while keeping Story 8.1 boundaries unchanged (display preference only, no conversion math yet).
- Added accessible hero-card selector controls with radio semantics, selected-state text cues, touch-target-safe sizing, and Story 8.2 conversion boundary hint copy.
- Updated UI pattern to show only the currently selected currency on one button near the `Total asset` heading (top-right of hero card), opening a modal to choose and save currency.
- Kept valuation and transaction behavior VND-native in 8.1 (no buy/sell composer parsing changes and no sync contract changes).
- Validation run results: `npm run test:currency-selector` passed, `npm run test:budget` passed, and `npm run test:sync-contract` passed.
- Selector update validation: `npm run test:currency-selector` passed after EUR option and symbol caption updates.
- Selector modal update validation: `npm run test:currency-selector` passed after single-button + modal flow changes.

### File List
- _bmad-output/implementation-artifacts/8-1-main-page-currency-selector.md
- _bmad-output/implementation-artifacts/sprint-status.yaml
- app/(tabs)/dashboard.tsx
- src/state/use-portfolio-store.ts
- src/state/display-currency.ts
- src/state/display-currency.spec.ts
- src/features/dashboard/display-currency-selector.ts
- src/features/dashboard/display-currency-selector.spec.ts
- src/state/spending-budget.spec.ts
- tsconfig.budget-tests.json
- package.json

## Change Log
- 2026-06-08: Initial story file created and marked ready-for-dev.
- 2026-06-08: Implemented dashboard display currency selector and persisted preference wiring with focused selector/store tests and regression validation.
- 2026-06-08: Quick update added EUR display option and simplified selector captions to currency symbols.
- 2026-06-08: Quick update changed selector UX to single trigger button and modal-based save workflow for consistency.
