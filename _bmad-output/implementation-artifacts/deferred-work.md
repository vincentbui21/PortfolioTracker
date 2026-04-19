# Deferred Work

## Deferred from: code review of story-7.1 (2026-04-19)
- The broader app persistence flow still depends on sync-session setup when no configured backup session exists. This is a pre-existing platform-level behavior and was not introduced by Story 7.1.

## Deferred from: code review of 7-2-tagged-expense-entry-composer (2026-04-19)
- `toBudgetMonthKey` silent fallback on malformed month strings — un-padded or invalid string silently returns today's month key with no error signal; robustness improvement, no known user-facing failure today. [src/state/spending-budget.ts:toBudgetMonthKey]
- `setSelectedBudgetMonth` triggers full async persist on every navigation press with no debounce — rapid clicks create N concurrent writes; performance concern on low-end devices, not a correctness bug. [src/state/use-portfolio-store.ts:setSelectedBudgetMonth]
- Tag free-text entry allows arbitrary case (`"food"`, `"FOOD"`) diverging from canonical chip values (`"Food"`) — stored value follows user typing, not chip canonical form; grouping inconsistency actionable in Story 7.3 when tag-based charts are built. [app/(tabs)/spending.tsx:expenseTagInput]
- No auto-scroll to expense composer when edit is initiated — on long history lists the pre-filled composer is above the list and off-screen; UX improvement, out of scope for this story. [app/(tabs)/spending.tsx:handleStartEditExpense]
