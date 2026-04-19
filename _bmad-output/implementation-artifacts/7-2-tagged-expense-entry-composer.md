# Story 7.2: Tagged Expense Entry Composer

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a personal user,
I want to record a spending entry with the amount, date, occasion, and tag,
so that I can understand where my money went.

## Acceptance Criteria

1. Given I open the add expense flow, when I submit a valid amount, date, note, and tag, then the expense is saved and appears in the current month's spending history.
2. Given a spending entry already exists for the selected month, when I choose to edit or delete it, then the app lets me update the saved values or remove the entry with clear confirmation.
3. Given any required field is missing or invalid, when I try to save the entry, then the action is blocked with inline validation guidance and no bad data is persisted.
4. Given multiple months of spending data exist, when I am viewing a selected budget month, then only entries for that month are shown in the visible history and the remaining allowance summary reflects that month only.

## Tasks / Subtasks

- [x] Extend the spending domain helpers for entry validation and month-safe filtering (AC: 1, 3, 4)
  - [x] Keep the existing SpendingEntry shape in the shared budget helper module and add validation helpers for amount, date, note, and tag.
  - [x] Reuse the existing month-key normalization path so month boundaries remain correct in local time.
  - [x] Add selectors or helpers for selected-month entry history and newest-first ordering.

- [x] Add expense CRUD actions to the shared persisted store (AC: 1, 2, 4)
  - [x] Implement add, update, and delete actions in the existing Zustand store instead of creating a second state layer.
  - [x] Persist changes through the same safe persistence wrapper already used by Story 7.1.
  - [x] Add activity log records for create, update, and delete events so changes remain user-visible and traceable.

- [x] Expand the spending tab with a focused expense composer and month history list (AC: 1, 2, 3, 4)
  - [x] Reuse the current Spending tab surface instead of adding a new route for this story.
  - [x] Provide amount, date, note or occasion, and tag inputs with a clear primary save action.
  - [x] Show the selected month's entries below the composer, with edit and delete affordances that preserve month context.

- [x] Add deletion confirmation and accessibility-safe feedback (AC: 2, 3)
  - [x] Require a clear confirmation step before destructive deletion.
  - [x] Use non-color cues, accessible labels, and reduced-motion-safe transitions for all new interactions.
  - [x] Keep feedback local and understandable for screen readers and keyboard-style web interaction.

- [x] Add focused verification coverage before implementation is considered complete (AC: 1, 2, 3, 4)
  - [x] Write failing store-level tests first for add, edit, delete, validation rejection, and selected-month filtering.
  - [x] Re-run the budget regression suite to confirm Story 7.1 allowance behavior still works after entry CRUD is added.

## Dev Notes

### Story Intent
This story builds directly on Story 7.1 by introducing day-to-day expense entry and review inside the existing Spending tab. Keep the scope centered on expense capture and maintenance only. Do not pull charting, month-to-month comparison, or milestone notifications into this story.

### Current Implementation Baseline
- The spending surface already exists in the dedicated tab and shows monthly allowance, spent amount, and remaining balance.
- The shared persisted store already contains monthlyAllowances, selectedBudgetMonth, and spendingEntries state.
- The spending domain helper already defines the SpendingEntry type with id, amount, date, note, and tag.
- Remaining-budget math already uses selectedBudgetMonth plus spendingEntries through calculateSpentForMonth and calculateRemainingAllowance.

### Implementation Guardrails
- Reuse the existing components and visual language already present in the repo: Screen, GlassCard, MoneyText, TrustStrip, and the shared design tokens.
- Keep all spending data in the current Zustand plus AsyncStorage or SecureStore-backed persistence flow. Do not add a second storage mechanism or start the planned SQLite migration in this story.
- Do not mutate portfolio CASH holdings, asset valuation totals, or realized or unrealized P/L when a spending entry is created. Spending is a separate personal-budget feature.
- Treat amount, date, and tag as required. The note field should capture the occasion or reason for spending and should also be required by this story so the saved history stays meaningful.
- Use whole-number VND handling and reuse existing money-formatting patterns for display consistency.
- Preserve local month correctness by normalizing every entry date through the current month-key helper. Add regression coverage for month-boundary dates.
- Avoid stacked or competing modal layers. If a modal is used for confirmation or editing, keep it to a single clear layer so touch handling remains reliable on React Native.
- Prefer a small preset tag list displayed as chips or buttons while storing the chosen tag as a plain string. This keeps Story 7.3 chart grouping flexible without forcing a complex taxonomy now.

### Suggested Technical Approach
- Add a spending-entry input normalizer beside the existing allowance normalizer in the spending helper module.
- Extend the main store with addSpendingEntry, updateSpendingEntry, and removeSpendingEntry actions that return the same success or message contract already used by saveMonthlyAllowance.
- Recalculate the selected-month spent total automatically from spendingEntries instead of storing duplicate aggregate state.
- Expand the existing Spending tab to include:
  - a compact composer area,
  - inline validation text,
  - a selected-month history list sorted newest first,
  - edit and delete actions next to each row.
- Reuse the shared feedback modal only if needed for a single confirmation surface; otherwise prefer inline confirmation copy to keep the interaction simple.

### Likely Source Areas to Reuse
- App state and persistence: src/state/use-portfolio-store.ts
- Spending helpers and month math: src/state/spending-budget.ts
- Existing spending screen shell: app/(tabs)/spending.tsx
- Shared feedback and confirmation styling: src/components/feedback-modal.tsx
- Shared presentation primitives: src/components/glass-card.tsx, src/components/money-text.tsx, src/components/screen.tsx
- Motion and accessibility patterns: src/hooks/use-reduced-motion.ts, src/theme/design-tokens.ts

### Testing Requirements
- Follow the current repo pattern already used by the budget regression spec and keep the tests at the store or helper level first.
- Required coverage for this story:
  - adding a valid expense entry,
  - rejecting invalid amount, date, note, or tag input,
  - editing an existing entry without losing its identity,
  - deleting an entry only after confirmation logic succeeds,
  - filtering current-month history correctly,
  - updating remaining allowance after entries are added or removed.
- Re-run the existing budget regression command after the new CRUD logic is in place.

### Previous Story Intelligence
- Story 7.1 established the correct pattern for month-keyed spending context and already fixed a local-versus-UTC boundary bug. Reuse that helper path rather than re-parsing month values in new UI code.
- Story 7.1 also standardized the safe persistence path and visible feedback messaging for the spending feature. Keep that same action shape instead of using direct storage writes.
- The current Spending tab intentionally moved budget work out of the Home dashboard, so Story 7.2 should continue in that same tab rather than spreading expense UI across unrelated screens.

### Git Intelligence Summary
Recent repository work emphasizes motion polish, formatting correctness, and UI clarity. Keep the expense composer visually consistent with the repo's premium dark theme and avoid introducing raw or unstyled form controls that break that pattern.

### Project Structure Notes
- The long-range architecture mentions feature-first organization, but the working codebase still centralizes most app state in src/state/use-portfolio-store.ts and top-level tab screens.
- For this story, it is acceptable to keep the implementation incremental in the current structure.
- If a new component is needed, keep it small and cohesive and colocate it with existing spending or shared component patterns instead of performing a broad refactor.

### References
- Source foundation: _bmad-output/planning-artifacts/epics.md (Epic 7, Story 7.2)
- Product requirements: _bmad-output/planning-artifacts/prd.md (FR66, FR67, FR72; accessibility and integration NFR sections)
- Sprint intent: _bmad-output/planning-artifacts/next-sprint-plan-2026-04-17.md
- Architecture patterns: _bmad-output/planning-artifacts/architecture.md
- UX guidance: _bmad-output/planning-artifacts/ux-design-specification.md
- Previous story learnings: _bmad-output/implementation-artifacts/7-1-monthly-allowance-setup-and-remaining-balance.md

## Dev Agent Record

### Agent Model Used
GitHub Copilot - Goldeneye (Preview)

### Debug Log References
- 2026-04-19: Story context created from Epic 7 planning artifacts, Story 7.1 implementation learnings, current spending-tab code, and repo conventions.

### Completion Notes List
- Ultimate context engine analysis completed - comprehensive developer guide created.
- Story scoped to expense CRUD and month-filtered review without leaking into later analytics stories.
- TDD cycle completed: red-phase tests written first, then all helpers and store actions implemented to pass.
- `normalizeSpendingEntryInput`, `getSpendingEntriesForMonth`, `DEFAULT_SPENDING_TAGS`, `formatLocalDateKey`, `normalizeSpendingDate` added to spending-budget.ts.
- `addSpendingEntry`, `updateSpendingEntry`, `removeSpendingEntry` added to Zustand store with same success/message contract as 7.1.
- Spending tab expanded with expense composer (amount, date, tag chips, note), edit/inline-delete, and month history list.
- All regression suites pass: test:budget, test:sync-contract, test:sync-pipeline.
- Web runtime verified at http://localhost:8082 — composer, tag chips, empty-state history all render correctly.

### Review Findings

- [x] [Review][Decision] Month auto-switch on entry save — `addSpendingEntry` and `updateSpendingEntry` unconditionally set `selectedBudgetMonth` to the entry's month after saving. AC1 says the entry "appears in the current month's spending history" but doesn't address backdated entries: should saving a March expense while viewing April silently teleport the user to March, or should they stay on April with a non-blocking confirmation toast? [src/state/use-portfolio-store.ts]

- [x] [Review][Patch] `normalizeSpendingDate` accepts semantically invalid dates — AC3 violation: format regex `\d{4}-\d{2}-\d{2}` passes strings like `"2026-13-01"` (month 13) or `"2026-02-29"` in non-leap years. `toBudgetMonthKey("2026-13-01")` returns `"2026-13"` which never matches any real month, so the entry silently disappears from all views. Fix: after the regex passes, parse with `new Date()` and verify the reconstructed ISO date matches input. [src/state/spending-budget.ts:normalizeSpendingDate]

- [x] [Review][Patch] UTC vs local month-key inconsistency — `shiftBudgetMonthKey` uses `Date.UTC` and `.toISOString().slice(0,7)` (UTC), while `formatLocalMonthKey` (used for `toBudgetMonthKey(new Date())`) uses local time. For UTC+7 users between midnight local and midnight UTC, the two paths disagree on which month is "current", causing entries to appear in the wrong month. Fix: standardize all month-key derivation to one strategy (local throughout, or UTC throughout). [src/state/spending-budget.ts:shiftBudgetMonthKey]

- [x] [Review][Patch] `normalizePersistedAccountSnapshot` restores `selectedBudgetMonth` with only a `typeof === "string"` guard — no format validation. A stale or corrupted snapshot with `selectedBudgetMonth: "invalid"` is loaded as-is; every downstream call silently falls back to today's month without surfacing an error. Fix: add `YYYY-MM` regex check, reset to `toBudgetMonthKey(new Date())` if invalid. [src/state/use-portfolio-store.ts:normalizePersistedAccountSnapshot]

- [x] [Review][Patch] `useSettleMotion` creates `new Animated.Value(1)` (full opacity) via `useMemo`, but the effect immediately calls `progress.setValue(fromValue)` which is `0`. On first render with focus active, React renders one frame at full opacity before the effect fires, producing a visible flash. Fix: change the `useMemo` initial value to `fromValue` (e.g., `new Animated.Value(fromValue ?? 0)`). [app/(tabs)/spending.tsx:useSettleMotion]

- [x] [Review][Patch] `expenseFeedback` validation text uses `color: colors.textMuted` — the same visual weight as inactive body copy. Inline validation errors like "Amount must be greater than zero" are visually indistinguishable from placeholder or muted hint text. Fix: apply a distinct error or warning color (e.g., `colors.error` or `colors.warning`) to feedback text when `expenseFeedback` is non-empty. [app/(tabs)/spending.tsx:feedbackText]

- [x] [Review][Patch] `spending-budget.spec.ts` test runner is a single IIFE with no `try/catch` wrapping individual test blocks. The first failing assertion stops all subsequent tests with an unhandled exception; "all assertions passed" is never printed and it's impossible to tell how many tests passed before the failure. Fix: wrap each logical test block in `try/catch`, accumulate a `failed` count, and print a pass/fail summary in a `finally` block. [src/state/spending-budget.spec.ts]

- [x] [Review][Defer] `toBudgetMonthKey` silent fallback on malformed strings — passing an un-padded string like `"2026-4"` or any non-matching string silently returns today's month key with no error signal. Robustness improvement; no known user-facing failure path today. [src/state/spending-budget.ts:toBudgetMonthKey] — deferred, pre-existing

- [x] [Review][Defer] `setSelectedBudgetMonth` triggers a full async persist on every month navigation press — no debounce. Rapid clicks create N concurrent write operations. Performance concern on low-end devices; not a correctness bug. [src/state/use-portfolio-store.ts:setSelectedBudgetMonth] — deferred, pre-existing

- [x] [Review][Defer] Tag free-text entry allows arbitrary case (`"food"`, `"FOOD"`) that differs from canonical chip values (`"Food"`). Chip highlight uses case-insensitive match but stored value follows what was typed, creating grouping inconsistency. Actionable in Story 7.3 when tag-based charts are built. [app/(tabs)/spending.tsx:expenseTagInput] — deferred, pre-existing

- [x] [Review][Defer] No auto-scroll to expense composer when edit is initiated — on long history lists the pre-filled composer is off-screen above the list and the user must scroll up manually. UX improvement; out of scope for this story. [app/(tabs)/spending.tsx:handleStartEditExpense] — deferred, pre-existing

### File List
- _bmad-output/implementation-artifacts/7-2-tagged-expense-entry-composer.md
- _bmad-output/implementation-artifacts/sprint-status.yaml
- app/(tabs)/spending.tsx
- src/state/spending-budget.spec.ts
- src/state/spending-budget.ts
- src/state/use-portfolio-store.ts

## Change Log
- 2026-04-19: Initial story file created and marked ready-for-dev.
- 2026-04-19: Implementation complete — all tasks done, all tests passing, web runtime verified. Status set to review.
- 2026-04-19: Code review patches applied — D1 (no month auto-switch), P1 (normalizeSpendingDate semantic guard), P2 (shiftBudgetMonthKey local time fix), P3 (selectedBudgetMonth format regex guard), P4 (useSettleMotion fromValue reorder), P5 (error-state feedback color + editingExpenseId tracking), P6 (spec run() harness: 27 passed, 0 failed). Status set to done.
