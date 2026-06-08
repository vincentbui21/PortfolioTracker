# Story 8.5: Currency UI Clarity and Fail-Safe Behavior

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a personal investor,
I want currency-related UI to be explicit and fail-safe,
so that I never confuse display currency with source valuation currency during normal use or degraded network states.

## Acceptance Criteria

1. Given display currency is selectable, when I view dashboard metrics and supporting labels, then the active currency context is clear at a glance.
2. Given conversion data is delayed, unavailable, or stale, when non-VND display is selected, then fail-safe copy and fallback visuals clearly explain what is shown and what is not.
3. Given accessibility and reduced-motion settings, when currency state changes or fallback banners appear, then clarity is preserved with readable text, non-color cues, and stable interaction behavior.
4. Given transaction pages and financial contracts remain VND-first, when users navigate between screens, then UI copy prevents ambiguity about where currency conversion is display-only.

## Tasks / Subtasks

- [ ] Standardize currency-context labels and helper copy across dashboard surfaces (AC: 1, 4)
  - [ ] Add explicit active-currency indicator near key KPI areas.
  - [ ] Ensure supporting labels distinguish source valuation vs displayed conversion when needed.
  - [ ] Keep terminology consistent across dashboard, trust strip, and feedback dialogs.

- [ ] Implement fail-safe states for conversion degradation (AC: 2)
  - [ ] Define clear degraded-state messages for missing, stale, or failed conversion rates.
  - [ ] Prevent ambiguous partial updates when conversion state is not trustworthy.
  - [ ] Ensure fallback path remains actionable and understandable.

- [ ] Align accessibility and motion-safe behavior for currency UX (AC: 3)
  - [ ] Ensure screen-reader labels reflect active currency and fallback reason.
  - [ ] Preserve reduced-motion compatibility for currency state transitions.
  - [ ] Keep sufficient contrast and non-color cues for all critical status signals.

- [ ] Add UX-focused verification and regressions (AC: 1, 2, 3, 4)
  - [ ] Add checks for label consistency and fail-safe rendering conditions.
  - [ ] Validate no regressions to core trust-strip and refresh-status semantics.
  - [ ] Re-run key dashboard and transaction UX regression checks.

## Dev Notes

### Story Intent
This is Epic 8 polish and safety closure. It focuses on clarity and user trust, not new financial calculations or schema changes.

### Source Context and Constraints
- Earlier Epic 8 stories introduce selector, conversion, and boundary protections.
- Existing UX standards require explicit trust communication, non-color cues, and reduced-motion support.

### Implementation Guardrails
- Do not change source valuation math or transaction schemas.
- Do not introduce conflicting currency vocabulary across screens.
- Keep fail-safe messaging concise and actionable.
- Avoid noisy or duplicate warning layers that reduce comprehension.

### Suggested Technical Approach
- Centralize currency-context copy fragments and fallback-state mapping.
- Reuse existing trust-strip and feedback pattern primitives for consistency.
- Add focused UI conditions to ensure graceful degradation behavior.

### Likely Source Areas to Reuse
- Dashboard experience: app/(tabs)/dashboard.tsx
- Trust and feedback components: src/components/trust-strip.tsx, src/components/feedback-modal.tsx
- Design tokens and accessibility patterns: src/theme/design-tokens.ts, src/hooks/use-reduced-motion.ts

### Testing Requirements
- Verify active-currency cues are visible and consistent at all times on dashboard.
- Verify stale/missing conversion states produce explicit fail-safe output.
- Verify accessibility labels and non-color cues in fallback and normal states.

### Previous Story Intelligence
- 8.2 and 8.3 create a known tension between converted display values and VND-only transactional source data; this story resolves user-facing ambiguity.

### Git Intelligence Summary
Continue with compact UX improvements and regression-backed confidence, matching recent project delivery style.

### Project Structure Notes
- Keep polish work in existing dashboard and shared UI components.
- Avoid broad rewrites; prioritize targeted clarity updates.

### References
- Sprint tracking source: _bmad-output/implementation-artifacts/sprint-status.yaml
- Story 8.1 baseline: _bmad-output/implementation-artifacts/8-1-main-page-currency-selector.md
- Story 8.2 context: _bmad-output/implementation-artifacts/8-2-live-conversion-for-dashboard-values.md
- Story 8.3 context: _bmad-output/implementation-artifacts/8-3-preserve-vnd-only-transaction-input-pages.md
- Story 8.4 context: _bmad-output/implementation-artifacts/8-4-sync-persistence-contract-vnd-only.md
- UX requirements baseline: _bmad-output/planning-artifacts/ux-design-specification.md

## Dev Agent Record

### Agent Model Used
GitHub Copilot - GPT-5.3-Codex

### Debug Log References
- 2026-06-08: Story context created for currency UX clarity, accessibility, and fail-safe handling under degraded conversion states.

### Completion Notes List
- Story emphasizes trust and clarity outcomes while preserving established financial boundaries.

### File List
- _bmad-output/implementation-artifacts/8-5-currency-ui-clarity-and-fail-safe-behavior.md
- _bmad-output/implementation-artifacts/sprint-status.yaml

## Change Log
- 2026-06-08: Initial story file created and marked ready-for-dev.
