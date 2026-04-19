# Story 7.1: Monthly Allowance Setup and Remaining Balance

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a personal user,
I want to set my monthly allowance or spending budget,
so that I can track how much I still have left to spend.

## Acceptance Criteria

1. Given I open the spending tracker for a selected month, when I enter or update my monthly allowance, then the app saves that allowance for the month and shows the remaining balance clearly.
2. Given no allowance is set yet for the selected month, when I land on the spending budget surface, then the UI prompts me to add one before using budget-based summaries.
3. Given the selected month has no expense records yet, when an allowance is saved, then the remaining balance defaults to the full allowance and the calculation path is ready to decrease once Story 7.2 expense entries exist.
4. Given the allowance input is blank, negative, or not a valid number, when I try to save, then the action is blocked with inline validation guidance and no bad value is persisted.

## Tasks / Subtasks

- [x] Add a monthly allowance data model and derived remaining-balance selector in the existing app state (AC: 1, 3)
  - [x] Store allowance by month key such as YYYY-MM so the selected month context is preserved.
  - [x] Reuse the existing persisted Zustand store path instead of introducing a second state stack.
  - [x] Ensure the remaining-balance selector safely returns the full allowance when no expenses exist yet.

- [x] Add the allowance setup and summary UI in the current tab shell (AC: 1, 2, 4)
  - [x] Provide a selected-month control or month label that makes the current budget context obvious.
  - [x] Show a clear empty state when no allowance exists for the chosen month.
  - [x] Show the saved allowance and remaining balance using the app’s existing money-display patterns.

- [x] Add validation, feedback, and accessibility cues (AC: 2, 4)
  - [x] Block invalid submissions with inline guidance.
  - [x] Confirm successful save or update with visible feedback.
  - [x] Use non-color cues and accessible labels so the remaining balance is understandable to screen readers and reduced-motion users.

- [x] Add focused verification coverage for the new budget logic (AC: 1, 3, 4)
  - [x] Write a failing store-level test for monthly allowance persistence and remaining-balance calculation.
  - [x] Verify the new logic does not change existing holdings, valuation, or sync behavior.

### Review Findings
- [x] [Review][Patch] Budget month keys currently use UTC normalization, which can save an allowance into the previous month around local month boundaries. [src/state/spending-budget.ts:12]
- [x] [Review][Patch] The new budget actions call direct persistence instead of the existing safe persistence wrapper, so storage failures can surface without user-friendly recovery feedback. [src/state/use-portfolio-store.ts:4540]
- [x] [Review][Patch] Story 7.1 test coverage does not yet meet the required store-level verification for save, update, and month-keyed persistence flows. [src/state/spending-budget.spec.ts:1]
- [x] [Review][Defer] The broader app persistence flow still depends on sync-session setup when no configured backup session exists. [src/state/use-portfolio-store.ts:1639] — deferred, pre-existing

## Dev Notes

### Story Intent
This is the foundation story for the spending-tracker add-on. It should establish a reliable monthly budget baseline without pulling in the full expense-entry, charting, or month-comparison scope from later stories.

### Implementation Guardrails
- Keep the scope limited to allowance setup and remaining balance. Do not implement full expense CRUD, tag analytics, or month comparison in this story.
- Do not add new package dependencies unless absolutely necessary and approved. The repo already uses Expo, React Native, Zustand, AsyncStorage, and the existing component library.
- Do not introduce a separate persistence architecture just for this feature. The architecture plan mentions SQLite, but the current working repo persists live app state through the existing Zustand plus AsyncStorage and SecureStore flow. Extend that real pattern for now.
- Keep the spending budget model separate from portfolio holdings and market valuation. Setting a monthly allowance must not mutate CASH holdings, portfolio totals, or P/L calculations.
- Prefer normalized month keys and whole-number VND handling to avoid ambiguous money math.

### Likely Source Areas to Reuse
- App state and persistence: src/state/use-portfolio-store.ts
- Shared money and card presentation: src/components/money-text.tsx, src/components/glass-card.tsx, src/components/screen.tsx
- Existing tab shell and discoverable UI surfaces: app/(tabs)/dashboard.tsx, app/(tabs)/activity.tsx, app/(tabs)/settings.tsx
- Theme and accessibility tokens: src/theme/design-tokens.ts, src/hooks/use-reduced-motion.ts

### Suggested Technical Approach
- Add a small monthly allowance map keyed by month in the main portfolio store.
- Add selectors for selected month allowance, spent amount for the month, and remaining balance.
- For Story 7.1, monthly spent amount can safely resolve to 0 until Story 7.2 introduces expense records, but the selector contract should already be ready for those future records.
- Use the existing premium card layout and trust-first copy style so the budget feature feels native to the current app.
- Prefer a lightweight UI addition inside the existing navigation shell rather than a large routing restructure in this story.

### Testing Requirements
- Follow the repo’s current TypeScript spec pattern used by the sync contract and backup pipeline tests.
- Add store-level tests for:
  - saving a new allowance for a selected month,
  - updating an existing month allowance,
  - returning full allowance when no expenses exist,
  - blocking invalid values.
- Run regression checks so the portfolio dashboard and sync flows still behave the same.

### Project Structure Notes
- The planned architecture calls for feature-first organization under src/features, but the current repo still centralizes most logic in src/state/use-portfolio-store.ts and screen files under app/(tabs).
- If a new spending helper is introduced, keep it small and cohesive; do not duplicate money formatting, persistence plumbing, or validation logic already present elsewhere.

### References
- Source foundation: _bmad-output/planning-artifacts/epics.md (Epic 7, Story 7.1)
- Product requirements: _bmad-output/planning-artifacts/prd.md (FR65, FR70)
- Sprint intent: _bmad-output/planning-artifacts/next-sprint-plan-2026-04-17.md
- Architecture patterns: _bmad-output/planning-artifacts/architecture.md
- UX guidance: _bmad-output/planning-artifacts/ux-design-specification.md

## Dev Agent Record

### Agent Model Used
GitHub Copilot - Goldeneye (Preview)

### Debug Log References
- 2026-04-18: Story context created from Epic 7 planning artifacts and current repo structure.
- 2026-04-19: Added a dedicated bottom-tab budget screen, restored the Home dashboard layout, and verified local-first persistence plus manual cloud backup behavior.
- 2026-04-19: Verification evidence captured with the budget spec, sync contract regression, sync pipeline regression, and browser validation of the new Budget tab.
- 2026-04-19: Fixed the three review follow-ups by correcting month-key normalization, routing budget persistence through the safe wrapper, and expanding store-level budget regression coverage.
- 2026-04-19: Re-review completed with no remaining story-specific patch items; Story 7.1 approved as done.

### Completion Notes List
- Implemented monthly allowance state keyed by month in the shared persisted store.
- Moved budget planning out of Home and into a dedicated Budget tab in the bottom navigation.
- Added validation, success feedback, empty-state guidance, and accessible remaining-balance summaries.
- Confirmed the data is saved on-device first and only included in cloud backup when the explicit backup flow is used.
- Added in-app guidance for using a separate backup sheet or backup account slot for sandbox testing.
- Resolved the follow-up review items for local month handling, persistence safety messaging, and store-level regression coverage.
- Re-review confirmed the story is ready to close with no remaining story-specific blockers.

### File List
- _bmad-output/implementation-artifacts/7-1-monthly-allowance-setup-and-remaining-balance.md
- _bmad-output/implementation-artifacts/sprint-status.yaml
- package.json
- tsconfig.budget-tests.json
- app/(tabs)/_layout.tsx
- app/(tabs)/dashboard.tsx
- app/(tabs)/settings.tsx
- app/(tabs)/spending.tsx
- src/state/spending-budget.ts
- src/state/spending-budget.spec.ts
- src/state/use-portfolio-store.ts

## Change Log
- 2026-04-18: Initial story file created and marked ready-for-dev.
- 2026-04-19: Implemented the monthly allowance flow, moved it into a dedicated bottom tab, and verified the feature plus regressions.
- 2026-04-19: Code review logged three follow-up patch items and returned the story to in-progress pending fixes.
- 2026-04-19: Addressed all three Story 7.1 review patches and re-ran the budget plus sync regression suite successfully.
