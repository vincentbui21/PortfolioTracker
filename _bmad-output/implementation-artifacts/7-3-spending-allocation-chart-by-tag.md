# Story 7.3: Spending Allocation Chart by Tag

Status: review

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a personal user,
I want to see my spending distribution by category,
so that I can quickly identify what I spend the most on.

## Acceptance Criteria

1. Given I have recorded spending entries with tags, when I open the spending analytics view, then I can see an allocation chart grouped by category or tag.
2. Given the allocation chart is shown, when I review the summary, then category totals and percentages are visible with non-color cues for readability.
3. Given the selected month changes, when the spending analytics view refreshes, then the chart and summary continue to reflect only that month’s entries without losing context.
4. Given no expenses exist yet for the selected month, when I open the allocation area, then the UI explains that more tagged entries are needed instead of showing a misleading empty chart.

## Tasks / Subtasks

- [x] Harden spending-allocation data shaping in the shared budget helper layer (AC: 1, 2, 3, 4)
  - [x] Reuse the existing month-filtered spending entry pipeline instead of introducing a second aggregation source.
  - [x] Normalize tag values for grouping so entries like Food, food, and FOOD do not render as separate categories.
  - [x] Return stable totals and percentage values that remain readable even when rounding is applied.

- [x] Upgrade the allocation card on the Spending tab from placeholder preview to production-ready analytics (AC: 1, 2, 4)
  - [x] Keep the chart inside the existing Spending tab shell and GlassCard layout.
  - [x] Show a clear legend or companion list that exposes tag name, total amount, and percentage for each visible category.
  - [x] Preserve non-color cues such as text labels, ordering, percentages, and totals so accessibility does not depend on hue alone.

- [x] Preserve month context and interaction clarity for the analytics view (AC: 1, 3, 4)
  - [x] Ensure the selected month navigation already used by the budget summary continues to drive the allocation view.
  - [x] Provide an empty state for months with no tagged expenses.
  - [x] Respect reduced-motion settings and avoid introducing competing modal layers or hidden state jumps.

- [x] Add focused verification coverage before implementation is considered complete (AC: 1, 2, 3, 4)
  - [x] Write failing helper or store-level tests first for grouped totals, percentages, empty-state behavior, and tag normalization.
  - [x] Re-run the budget regression suite so Stories 7.1 and 7.2 behavior remains intact after analytics are added.

## Dev Notes

### Story Intent
This story adds spending insight, not new expense CRUD. The user should be able to look at the current month and immediately understand which categories consume the most budget. Keep the scope on grouped analytics inside the current Spending tab.

### Current Implementation Baseline
- The Spending tab already exists as a dedicated budget workspace and includes month navigation, allowance summary, and spending history.
- Expense entries are already persisted in the shared Zustand store with amount, date, note, and tag.
- A preview allocation card is already visible in the Spending tab, explicitly marked as a placeholder for Story 7.3.
- The repo already includes the SVG chart baseline through react-native-svg, and the architecture expects SVG-based charting rather than a new heavy chart package.

### Implementation Guardrails
- Reuse the existing Spending tab, shared card primitives, MoneyText formatting, and design tokens. Do not create a second analytics route for this story.
- Keep spending analytics derived from spendingEntries plus selectedBudgetMonth. Do not persist duplicate aggregate totals for the chart.
- Do not introduce a new charting dependency unless there is a compelling blocker. The current repo and architecture already support an SVG-based approach.
- Spending remains separate from holdings, valuation, CASH balances, and portfolio P/L. The chart must only represent personal spending entries.
- Tag grouping must account for the known Story 7.2 deferred issue where free-text tags can differ by case from chip labels.
- The summary must use non-color cues for readability: tag labels, absolute amounts, percentages, and deterministic ordering.
- Preserve local month correctness by reusing the existing month-key helpers already hardened in Stories 7.1 and 7.2.

### Suggested Technical Approach
- Start from the current month-filtered entry list already computed for the Spending tab.
- Add or refine a pure helper that groups selected-month entries by normalized tag, sums totals, sorts descending by spend, and computes percentages against the selected month total.
- Replace the placeholder bar preview with a production-quality chart or polished allocation visualization using the existing SVG-capable stack and the app’s dark premium visual language.
- Keep a textual summary list below or beside the chart so every category remains understandable to screen readers, reduced-motion users, and color-blind users.
- If many tags exist, keep the chart readable by showing the strongest categories first while preserving complete numeric summaries in the companion list.

### Likely Source Areas to Reuse
- App state and persistence: src/state/use-portfolio-store.ts
- Spending helpers and month math: src/state/spending-budget.ts
- Current spending analytics surface: app/(tabs)/spending.tsx
- Shared presentation primitives: src/components/glass-card.tsx, src/components/money-text.tsx, src/components/screen.tsx, src/components/trust-strip.tsx
- Theme and motion guardrails: src/theme/design-tokens.ts, src/hooks/use-reduced-motion.ts
- Existing SVG example for chart style reference: app/(tabs)/holdings.tsx

### Testing Requirements
- Follow the repo’s existing lightweight TypeScript spec pattern used for spending-budget and sync regressions.
- Required verification for this story:
  - grouped allocation totals are correct for the selected month,
  - percentage math is stable and understandable after rounding,
  - mixed-case tag input is normalized into a single category bucket,
  - empty-month state does not render misleading allocation values,
  - changing the selected month updates the analytics without leaking entries from other months.
- Re-run the current budget regression suite after implementation so the allowance and expense CRUD flows still pass.

### Previous Story Intelligence
- Story 7.1 established the correct local month-key path and the safe persistence wrapper; reuse those paths rather than re-parsing months or writing directly to storage.
- Story 7.2 kept spending CRUD inside the Spending tab and already introduced the tag taxonomy plus month-filtered history. Continue incrementally from that surface instead of broad refactoring.
- The 7.2 review intentionally deferred tag-case inconsistency specifically because it becomes actionable in Story 7.3. Address that as part of the grouping logic here.
- Prior work also confirmed that stacked modal layers can block touch handling on React Native. Keep this story on the main screen surface and avoid overlay-heavy interactions.

### Git Intelligence Summary
Recent implementation work favors small, incremental additions to the existing tab screens and shared Zustand store rather than large structural rewrites. Match that approach here so the chart feels native to the repo and regressions stay contained.

### Project Structure Notes
- The long-range architecture mentions a more feature-first future structure, but the current working codebase still centralizes budget and spending behavior in src/state and app/(tabs).
- For this story, stay aligned with the actual repo structure instead of forcing a broad reorganization.
- If a new helper or small presentational component is needed, keep it cohesive and colocated with the current spending implementation.

### References
- Source foundation: _bmad-output/planning-artifacts/epics.md (Epic 7, Story 7.3)
- Product requirements: _bmad-output/planning-artifacts/prd.md (FR68, FR71)
- Sprint intent: _bmad-output/planning-artifacts/next-sprint-plan-2026-04-17.md
- Architecture patterns: _bmad-output/planning-artifacts/architecture.md
- UX guidance: _bmad-output/planning-artifacts/ux-design-specification.md
- Previous story learnings: _bmad-output/implementation-artifacts/7-2-tagged-expense-entry-composer.md
- Deferred follow-ups relevant to this story: _bmad-output/implementation-artifacts/deferred-work.md

## Dev Agent Record

### Agent Model Used
GitHub Copilot - Goldeneye (Preview)

### Debug Log References
- 2026-04-19: Story context created from Epic 7 planning artifacts, architecture guidance, UX requirements, Story 7.1 and 7.2 learnings, and the current Spending tab implementation.
- 2026-04-19: Added a shared spending allocation breakdown helper with mixed-case tag normalization and stable percentage totals.
- 2026-04-19: Replaced the allocation placeholder with a live pie chart and companion legend in the Budget tab, then verified the rendered result in the browser.
- 2026-04-19: Verification evidence captured with budget tests, sync regressions, and TypeScript compilation.

### Completion Notes List
- Implemented a true pie chart for tagged spending allocation in the existing Budget tab.
- Added shared grouping logic that normalizes tag values so Food, food, and FOOD collapse into the same category.
- Preserved month-aware analytics and added an empty state that avoids misleading chart output when no expenses exist.
- Kept non-color readability cues through visible labels, percentages, and amount summaries for every category.
- Verified with fresh evidence: spending-budget.spec 31 passed, 0 failed; sync contract and sync pipeline regressions passed; TypeScript compilation succeeded; browser validation confirmed the pie chart is visible.

### File List
- _bmad-output/implementation-artifacts/7-3-spending-allocation-chart-by-tag.md
- _bmad-output/implementation-artifacts/sprint-status.yaml
- app/(tabs)/spending.tsx
- src/state/spending-budget.ts
- src/state/spending-budget.spec.ts

## Change Log
- 2026-04-19: Initial story file created and marked ready-for-dev.
- 2026-04-19: Implemented the tagged spending allocation pie chart, added normalization and percentage breakdown logic, and verified the story for review.
