---
stepsCompleted:
  - step-01-validate-prerequisites
  - step-02-design-epics
  - step-03-create-stories
inputDocuments:
  - _bmad-output/planning-artifacts/prd.md
  - _bmad-output/planning-artifacts/architecture.md
  - _bmad-output/planning-artifacts/ux-design-specification.md
  - _bmad-output/planning-artifacts/ux-design-directions.html
  - _bmad-output/planning-artifacts/ux-color-themes.html
---

# PortfolioTracker - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for PortfolioTracker, decomposing the requirements from the PRD, UX Design if it exists, and Architecture requirements into implementable stories.

## Requirements Inventory

### Functional Requirements

FR1: User can view total portfolio value across all supported asset classes.
FR2: User can view portfolio allocation percentages by asset class.
FR3: User can view overall profit/loss value and percentage for the portfolio.
FR4: User can view whether portfolio performance is positive or negative for the current view.
FR5: User can view data freshness status for the portfolio summary.
FR6: User can trigger a portfolio refresh to update displayed values.
FR7: User can create a holding entry for supported asset classes.
FR8: User can record purchase date for each holding entry.
FR9: User can record purchase quantity for each holding entry.
FR10: User can record amount invested for each holding entry.
FR11: User can record additional acquisition fees for each holding entry.
FR12: User can edit existing holding entries.
FR13: User can remove holding entries.
FR14: User can view per-holding cost basis values.
FR15: User can view asset-level profit/loss calculated from cost basis and current value.
FR16: User can navigate asset views by asset-class tabs.
FR17: User can view current asset value for each asset class.
FR18: User can view asset-level profit/loss value and percentage.
FR19: User can view purchase history entries by asset class.
FR20: User can view historical value charts by asset class.
FR21: User can select chart time intervals for asset history views.
FR22: System can retrieve live market pricing for supported market-priced assets.
FR23: System can apply live pricing to valuation calculations.
FR24: System can distinguish between live market value and user-entered cost basis.
FR25: System can recalculate portfolio and asset profit/loss when pricing changes.
FR26: System can indicate when live pricing is unavailable or delayed.
FR27: System can preserve last known values for read-only viewing when fresh pricing is not available.
FR28: User can sign in to access sync-backed portfolio data.
FR29: System can sync holdings and related records across user devices.
FR30: System can restore portfolio data on a new device after user authentication.
FR31: System can identify sync status for pending, successful, and failed sync operations.
FR32: System can retain portfolio history and audit history through backup and restore flows.
FR33: System can handle synchronization conflicts and preserve user-visible data consistency.
FR34: User can view cached portfolio data while offline.
FR35: System can display explicit offline network status.
FR36: System can warn user when data-changing actions are taken while offline.
FR37: System can preserve pending offline changes until network connectivity returns.
FR38: System can synchronize pending changes when connectivity is restored.
FR39: System can communicate when displayed values are cached rather than freshly updated.
FR40: System can record audit events for holding creation, update, and deletion actions.
FR41: User can view audit history for valuation-relevant changes.
FR42: Audit records can include change timestamp and changed data fields.
FR43: System can preserve original entry values and subsequent edits for traceability.
FR44: System can maintain audit continuity across device sync and restore.
FR45: User can receive push notifications from the app.
FR46: User can manage push notification permission state.
FR47: System can send sync-related status notifications.
FR48: System can support configurable notification use cases in future releases without breaking existing notification flows.
FR49: User can experience animated value transitions for key portfolio numbers.
FR50: User can experience animated transitions between major asset views.
FR51: User can experience animated chart reveal behavior in asset history views.
FR52: User can view loading-state experiences during data retrieval and recalculation.
FR53: System can preserve user comprehension during state changes by pairing motion with status clarity.
FR54: User can view portfolio allocation percentages in a pie chart.
FR55: User can interact with the allocation pie chart to identify each asset class and its share.
FR56: User can record a sell transaction for a holding, including sell date, quantity, and proceeds.
FR57: User can view realized profit/loss for recorded sell transactions.
FR58: System can update remaining position quantity and cost basis after sell transactions.
FR59: System can include sell transactions in audit history and synced records.
FR60: User can view separate unrealized and realized profit/loss totals at portfolio level.
FR61: User can view combined total performance across unrealized and realized profit/loss.
FR62: User can view allocation drift over selected time intervals.
FR63: User can record sell transactions while offline and see pending-sync status.
FR64: System can preserve pre-sell and post-sell position snapshots in audit history.

### NonFunctional Requirements

NFR1: Initial dashboard load should complete within 4-6 seconds under normal network conditions.
NFR2: Live pricing refresh should complete within 5-7 seconds under normal network conditions.
NFR3: If live refresh exceeds acceptable time, the app should show a clear timeout/retry state.
NFR4: Offline cached data is usable up to 1 day and must be visibly marked stale after that threshold.
NFR5: Sync should start immediately after network reconnection.
NFR6: Pending offline changes should auto-sync after connectivity is restored.
NFR7: Failed sync must preserve pending changes and provide a clear recovery path.
NFR8: Authentication is required for sync and restore operations.
NFR9: Portfolio data must be isolated per account in sync storage.
NFR10: Audit records should be tamper-evident from the user perspective.
NFR11: Market-price integration must degrade gracefully when provider data is delayed/unavailable.
NFR12: Sync integration must expose explicit status states (pending, syncing, success, failed).
NFR13: Stale market values must never be shown as current without clear labeling.
NFR14: Core portfolio data must remain readable regardless of animation state.
NFR15: Motion must support comprehension and never obscure value changes.
NFR16: Profit/loss representation must include non-color cues.
NFR17: Notifications should default to important-only signals.
NFR18: The app should support milestone notifications for user-defined portfolio targets.

### Additional Requirements

- Starter template is explicitly selected in Architecture: Expo tabs template (`npx create-expo-app@latest portfolio-tracker --template tabs`).
- Enforce ledger-first data architecture: immutable transaction ledger + derived portfolio projections.
- Use SQLite as local source of truth, with deterministic versioned migrations.
- Implement fixed-precision financial persistence (serialized decimal strings), never floating-point persistence for money/quantity.
- Use Firebase Authentication (email/password) for account-scoped sync access.
- Store sensitive session artifacts in secure device storage.
- Implement Google Drive backup with periodic snapshot + append-only change log.
- Enforce hybrid conflict policy: LWW only for non-financial metadata; append-only reconciliation for financial events.
- Implement explicit offline action policy: safe writes allowed offline, risky writes blocked/guarded.
- Provide canonical sync event schema with `eventId`, `portfolioId`, `deviceId`, `occurredAt`, `schemaVersion`, and `idempotencyKey`.
- Expose first-class trust states across app surfaces: freshness, sync status, offline state, and pending offline writes.
- Implement canonical valuation engine and selectors for realized, unrealized, and combined P/L.
- Define normalized error taxonomy and user-facing recovery paths (`AUTH`, `SYNC`, `NETWORK`, `VALIDATION`, `DATA_CONFLICT`).
- Include structured telemetry for sync events, conflict resolutions, and pricing refresh outcomes.
- Run restore drills and validate audit continuity from backup/sync flows.
- Maintain API/data-format conventions (ISO-8601 UTC timestamps, explicit nulls, consistent error envelope).

### UX Design Requirements

UX-DR1: Implement a trust strip component that unifies freshness, sync state, network status, and pending actions in one persistent top-level region.
UX-DR2: Design dashboard-first entry with total portfolio value as hero KPI and immediate allocation + performance context.
UX-DR3: Implement one-step asset tab switching that preserves user context and minimizes cognitive reset.
UX-DR4: Ensure launch behavior restores last context and starts background refresh without blocking initial orientation.
UX-DR5: Add explicit stale-state labels and retry affordances for delayed/failed pricing refresh.
UX-DR6: Implement transaction composer flow for buy/sell with inline precision cues, validation, and immediate post-save recalculation feedback.
UX-DR7: Provide visible queued-change indicators for offline writes and explicit recovery messaging after reconnect.
UX-DR8: Implement audit timeline rows showing timestamp and before/after change cues for valuation-relevant edits.
UX-DR9: Use tokenized dark premium visual system (deep charcoal-green surfaces + neon-lime action accents) from approved design direction.
UX-DR10: Define and apply semantic color tokens for primary action, accent, gain, loss, text, muted text, dividers, and surfaces.
UX-DR11: Apply glass-card surface treatment with consistent border/elevation/radius tokens and restrained glow.
UX-DR12: Use 8-point spacing system and 44x44dp minimum touch targets across interactive controls.
UX-DR13: Build typography hierarchy for display valuation, headings, body metadata, and labels; ensure numeric legibility/alignment.
UX-DR14: Ensure gain/loss communication is never color-only; include icons/text labels.
UX-DR15: Support reduced-motion mode while preserving comprehension-critical state transitions.
UX-DR16: Implement meaningful motion patterns: animated KPI value transitions, tab transitions, and chart reveal tied to state changes.
UX-DR17: Implement chart-first hero behavior in selected views while keeping action cluster and trust strip discoverable.
UX-DR18: Support chip-based segment switching patterns (Overview/Statistics/History) where applicable.
UX-DR19: Implement compact bottom navigation with clear active-state emphasis.
UX-DR20: Define responsive breakpoints (mobile 320-767, tablet 768-1023, expanded 1024+) with fluid adaptation and no abrupt layout jumps.
UX-DR21: Provide accessible loading states using skeletons for structural loading and localized spinners for scoped actions.
UX-DR22: Ensure full screen-reader labeling and logical focus order for KPI cards, charts, transaction actions, and trust-state indicators.
UX-DR23: Standardize feedback patterns (success toast + inline confirmation, inline error + recovery action, warning chips for stale/partial sync).
UX-DR24: Preserve premium neon-lime visual language from selected direction while preventing visual fatigue through restrained accent usage.
UX-DR25: Keep design-direction parity with explored references (Neon Dashboard, Trust Strip First, Action Cluster, Chart Priority) and document chosen baseline as Direction A.

### FR Coverage Map

FR1: Epic 1 - Trusted Portfolio Home
FR2: Epic 1 - Trusted Portfolio Home
FR3: Epic 1 - Trusted Portfolio Home
FR4: Epic 1 - Trusted Portfolio Home
FR5: Epic 1 - Trusted Portfolio Home
FR6: Epic 1 - Trusted Portfolio Home
FR7: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR8: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR9: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR10: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR11: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR12: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR13: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR14: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR15: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR16: Epic 1 - Trusted Portfolio Home
FR17: Epic 1 - Trusted Portfolio Home
FR18: Epic 1 - Trusted Portfolio Home
FR19: Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight
FR20: Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight
FR21: Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight
FR22: Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight
FR23: Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight
FR24: Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight
FR25: Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight
FR26: Primary Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight; also used in Epic 1 fallback UX (Story 1.4)
FR27: Primary Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight; also used in Epic 1 fallback UX (Story 1.4)
FR28: Primary Epic 5 - Cross-Device Sync, Restore, and Conflict Reliability; also used in Epic 1 foundation setup (Story 1.1)
FR29: Epic 5 - Cross-Device Sync, Restore, and Conflict Reliability
FR30: Epic 5 - Cross-Device Sync, Restore, and Conflict Reliability
FR31: Epic 5 - Cross-Device Sync, Restore, and Conflict Reliability
FR32: Epic 5 - Cross-Device Sync, Restore, and Conflict Reliability
FR33: Epic 5 - Cross-Device Sync, Restore, and Conflict Reliability
FR34: Epic 1 - Trusted Portfolio Home
FR35: Epic 1 - Trusted Portfolio Home
FR36: Primary Epic 4 - Offline Continuity and Safe Reconnect; also used in Epic 2 offline transaction capture (Story 2.4)
FR37: Primary Epic 4 - Offline Continuity and Safe Reconnect; also used in Epic 2 offline transaction capture (Story 2.4)
FR38: Epic 4 - Offline Continuity and Safe Reconnect
FR39: Epic 1 - Trusted Portfolio Home
FR40: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR41: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR42: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR43: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR44: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR45: Epic 6 - Notifications and Alert Lifecycle
FR46: Epic 6 - Notifications and Alert Lifecycle
FR47: Epic 6 - Notifications and Alert Lifecycle
FR48: Epic 6 - Notifications and Alert Lifecycle
FR49: Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight
FR50: Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight
FR51: Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight
FR52: Epic 1 - Trusted Portfolio Home
FR53: Primary Epic 1 - Trusted Portfolio Home; also used in Epic 3 motion comprehension (Story 3.5)
FR54: Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight
FR55: Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight
FR56: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR57: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR58: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR59: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR60: Primary Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight; also used in Epic 2 sell lifecycle (Story 2.3)
FR61: Primary Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight; also used in Epic 2 sell lifecycle (Story 2.3)
FR62: Epic 3 - Live Valuation, Allocation Analytics, and Visual Insight
FR63: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR64: Epic 2 - Holdings, Buy/Sell Lifecycle, and Auditability
FR65: Epic 7 - Personal Spending Tracker Add-on
FR66: Epic 7 - Personal Spending Tracker Add-on
FR67: Epic 7 - Personal Spending Tracker Add-on
FR68: Epic 7 - Personal Spending Tracker Add-on
FR69: Epic 7 - Personal Spending Tracker Add-on
FR70: Epic 7 - Personal Spending Tracker Add-on
FR71: Epic 7 - Personal Spending Tracker Add-on
FR72: Epic 7 - Personal Spending Tracker Add-on

### Cross-Epic FR Usage Notes (Intentional)

The following FRs are intentionally referenced across multiple epics because they are cross-cutting and/or sequence-dependent:

- FR26, FR27: Live-pricing freshness/degradation requirements influence both valuation epic work and home fallback UX.
- FR28: Authentication scope is foundational in setup (Epic 1) and fully realized in sync/restore workflows (Epic 5).
- FR31: Sync status visibility and contract ownership remain in Epic 5 and are consumed by downstream UX flows.
- FR36, FR37: Offline action safety and pending-change behavior are enforced in offline epic and transaction flows.
- FR53: Motion-for-comprehension applies to both home and valuation/chart experiences.
- FR60, FR61: Realized/unrealized/combined performance is validated in sell lifecycle and surfaced in valuation analytics.

## Epic List

### Epic Execution Assumptions

- Epic 5 provides the canonical sync-status contract before or in parallel with Epic 4 Story 4.3 integration.
- Epic 4 owns offline continuity and reconnect UX behavior, but does not own global sync-status contract definition.
- Epic implementation order should preserve dependency flow: contract providers first, consumers second, with explicit integration checkpoints.

### Epic 1: Trusted Portfolio Home
Users can sign in, open the app, and immediately understand total value, allocation summary context, and current trust state (freshness, loading, online/offline).
**FRs covered:** FR1, FR2, FR3, FR4, FR5, FR6, FR16, FR17, FR18, FR34, FR35, FR39, FR52, FR53

### Epic 2: Holdings, Buy/Sell Lifecycle, and Auditability
Users can create, edit, remove, buy, and sell holdings with precise cost basis and complete traceability so every portfolio change is explainable.
**FRs covered:** FR7, FR8, FR9, FR10, FR11, FR12, FR13, FR14, FR15, FR40, FR41, FR42, FR43, FR44, FR56, FR57, FR58, FR59, FR63, FR64

### Epic 3: Live Valuation, Allocation Analytics, and Visual Insight
Users can trust market-linked valuation updates, analyze allocation and drift, and inspect performance with chart-driven and motion-supported clarity.
**FRs covered:** FR19, FR20, FR21, FR22, FR23, FR24, FR25, FR26, FR27, FR49, FR50, FR51, FR54, FR55, FR60, FR61, FR62

### Epic 4: Offline Continuity and Safe Reconnect
Users can continue safely while offline, queue permitted actions, and see transparent pending/sync recovery behavior when connectivity returns.
**FRs covered:** FR36, FR37, FR38

### Epic 5: Cross-Device Sync, Restore, and Conflict Reliability
Users can recover and continue their portfolio on a new device with consistent holdings/history, visible sync status, and controlled conflict outcomes.
**FRs covered:** FR28, FR29, FR30, FR31, FR32, FR33

### Epic 6: Notifications and Alert Lifecycle
Users can receive and control meaningful notifications for sync and milestone states without noisy or breaking behavior.
**FRs covered:** FR45, FR46, FR47, FR48

### Epic 7: Personal Spending Tracker Add-on
Users can track day-to-day spending inside the same app by setting a monthly allowance, logging tagged expenses, and comparing spending across months.
**FRs covered:** FR65, FR66, FR67, FR68, FR69, FR70, FR71, FR72

<!-- Repeat for each epic in epics_list (N = 1, 2, 3...) -->

## Epic 1: Trusted Portfolio Home

Users can sign in, open the app, and immediately understand total value, allocation summary context, and current trust state (freshness, loading, online/offline).

### Story 1.1: Initialize Project from Approved Starter Template

As a personal investor,
I want the app to be initialized from the approved Expo tabs starter with base configuration,
So that development begins on a stable foundation aligned with architecture decisions.

**FRs:** FR28

**Acceptance Criteria:**

**Given** the repository is ready for implementation
**When** the project is scaffolded from the Expo tabs starter template
**Then** the codebase builds and runs with baseline navigation and environment configuration
**And** dependency installation and initial project configuration are documented and reproducible.

### Story 1.2: Portfolio Home KPI Summary and Asset Tabs

As a personal investor,
I want the home dashboard to show total portfolio KPIs and let me switch asset-class tabs,
So that I can assess overall and per-asset performance quickly.

**FRs:** FR1, FR2, FR3, FR4, FR16, FR17, FR18

**Acceptance Criteria:**

**Given** I am on the home dashboard
**When** I tap a supported asset-class tab
**Then** I can see total portfolio value, allocation percentage context, and total P/L at the dashboard level
**And** the selected tab displays current asset value and asset-level P/L value and percentage
**And** tab selection preserves context and updates the active-state visual treatment.
**And** when dashboard data is unavailable, the UI shows explicit recovery guidance instead of blank or ambiguous state.
**And** when tab data fetch fails for the selected asset class, the app keeps prior visible context and presents retry guidance.

### Story 1.3: Trust Strip for Freshness, Network, and Loading State

As a personal investor,
I want a persistent trust strip that shows freshness, network, and loading state,
So that I can decide whether displayed values are safe to trust.

**FRs:** FR5, FR34, FR35, FR39, FR52

**Acceptance Criteria:**

**Given** I am viewing portfolio data
**When** data is fresh, stale, loading, or offline
**Then** the trust strip clearly reflects the current state with explicit labels
**And** stale and cached states are distinguishable from fresh live states.

### Story 1.4: Manual Refresh and Cached-Data Fallback

As a personal investor,
I want to manually refresh portfolio values while retaining safe fallback to cached values,
So that I can get updated numbers without losing visibility during network issues.

**FRs:** FR6, FR26, FR27

**Acceptance Criteria:**

**Given** I am on the dashboard and trigger refresh
**When** live refresh succeeds or fails
**Then** success updates the displayed values and freshness timestamp
**And** failure preserves last known values with clear retry guidance and cached-state labeling.

### Story 1.5: Accessibility and Motion-Safe Home Experience

As a personal investor,
I want home-screen interactions to remain accessible with or without motion,
So that I can always understand gain/loss and status changes.

**FRs:** FR53

**Acceptance Criteria:**

**Given** reduced-motion is enabled or accessibility tools are active
**When** home values and statuses update
**Then** critical information remains readable and understandable without relying on animation
**And** profit/loss indicators include non-color cues such as labels or icons.

## Epic 2: Holdings, Buy/Sell Lifecycle, and Auditability

Users can create, edit, remove, buy, and sell holdings with precise cost basis and complete traceability so every portfolio change is explainable.

### Story 2.1: Create Buy Transaction with Cost Basis Inputs

As a personal investor,
I want to record a buy transaction with quantity, amount, date, and fees,
So that my cost basis and unrealized P/L are accurate.

**FRs:** FR7, FR8, FR9, FR10, FR11, FR14, FR15

**Acceptance Criteria:**

**Given** I open the buy transaction form
**When** I submit valid quantity, invested amount, date, and optional fees
**Then** a new holding transaction is saved and reflected in portfolio calculations
**And** all persisted financial values use fixed-precision serialization.
**And** when required fields are missing or invalid, the save is blocked with inline validation errors.
**And** when submission fails due to transient service or connectivity issues, entered values are preserved and retry guidance is shown.

### Story 2.2: Edit and Delete Holding Transactions with Audit Logging

As a personal investor,
I want to edit or remove existing holding transactions,
So that I can correct mistakes while preserving traceability.

**FRs:** FR12, FR13, FR40, FR42, FR43

**Acceptance Criteria:**

**Given** an existing holding transaction
**When** I edit or delete that transaction
**Then** the system recalculates impacted portfolio values
**And** an audit event records timestamp, changed fields, and before/after values.

### Story 2.3: Record Sell Transactions and Realized P/L

As a personal investor,
I want to record sell transactions and see realized P/L,
So that I can track completed gains or losses separately from unrealized performance.

**FRs:** FR56, FR57, FR58, FR60, FR61

**Acceptance Criteria:**

**Given** I have an existing position with available quantity
**When** I submit a sell transaction with sell date, quantity, and proceeds
**Then** remaining quantity and cost basis are updated using the defined valuation rules
**And** realized P/L is calculated and visible at asset and portfolio level.

### Story 2.4: Offline Transaction Capture with Pending Sync Status

As a personal investor,
I want safe transaction actions to be captured while offline with visible pending status,
So that I can continue portfolio maintenance without losing changes.

**FRs:** FR36, FR37, FR63

**Acceptance Criteria:**

**Given** the app is offline
**When** I create a supported buy or sell transaction
**Then** the change is stored locally as pending sync
**And** the UI shows pending status and warns that server sync will occur after reconnect.

### Story 2.5: Audit Timeline and Position Snapshot History

As a personal investor,
I want a readable audit timeline including pre/post-sell snapshots,
So that I can explain how portfolio state changed over time.

**FRs:** FR41, FR44, FR59, FR64

**Acceptance Criteria:**

**Given** I open audit history for an asset or portfolio
**When** I view transaction-related audit entries
**Then** each entry shows timestamp, operation type, and relevant field deltas
**And** sell-related events include both pre-change and post-change position snapshots.

## Epic 3: Live Valuation, Allocation Analytics, and Visual Insight

Users can trust market-linked valuation updates, analyze allocation and drift, and inspect performance with chart-driven and motion-supported clarity.

### Story 3.1: Live Pricing Ingestion and Valuation Recalculation

As a personal investor,
I want live prices to update my portfolio valuation,
So that my dashboard reflects current market conditions.

**FRs:** FR22, FR23, FR24, FR25, FR26, FR27

**Acceptance Criteria:**

**Given** live pricing is available for supported assets
**When** the app fetches a new pricing payload
**Then** portfolio and asset valuations are recalculated from cost basis and live value
**And** stale or delayed pricing is clearly marked when fresh pricing is unavailable.

### Story 3.2: Asset Detail Charts with Time-Interval Selection

As a personal investor,
I want to view asset-history charts across selectable time intervals,
So that I can analyze trends at different horizons.

**FRs:** FR19, FR20, FR21, FR51, FR62

**Acceptance Criteria:**

**Given** I am on an asset detail view
**When** I select a supported chart interval
**Then** the chart updates to the selected period with correct historical data
**And** I can view allocation drift over the selected interval with clear labels
**And** chart rendering includes meaningful reveal motion that respects reduced-motion settings.

### Story 3.3: Interactive Allocation Pie Chart and Legend Highlighting

As a personal investor,
I want to interact with the allocation pie chart and legend,
So that I can identify each asset class contribution quickly.

**FRs:** FR54, FR55

**Acceptance Criteria:**

**Given** allocation data exists for multiple asset classes
**When** I tap an allocation segment or legend item
**Then** the selected asset class is highlighted with its percentage and value contribution
**And** interaction feedback remains readable with accessible labels and non-color cues.
**And** when allocation data is incomplete or stale, the chart displays partial-data status and avoids presenting it as fully current.
**And** when chart interaction fails, the last valid highlight state remains visible with non-blocking retry guidance.

### Story 3.4: Realized, Unrealized, and Combined Performance Views

As a personal investor,
I want separate and combined performance summaries,
So that I can distinguish open-position risk from closed-position outcomes.

**FRs:** FR60, FR61

**Acceptance Criteria:**

**Given** my portfolio includes both open and sold positions
**When** I view portfolio performance summaries
**Then** unrealized, realized, and combined totals are displayed using one canonical calculation path
**And** definitions are consistent across dashboard and asset detail screens.

### Story 3.5: Value and Tab Transition Motion for Comprehension

As a personal investor,
I want value and navigation transitions to communicate change clearly,
So that updates feel understandable instead of abrupt.

**FRs:** FR49, FR50, FR53

**Acceptance Criteria:**

**Given** KPI values or tab context changes
**When** new state is rendered
**Then** motion transitions communicate state change without obscuring numbers
**And** reduced-motion mode falls back to static but equally clear updates.

## Epic 4: Offline Continuity and Safe Reconnect

Users can continue safely while offline, queue permitted actions, and see transparent pending/sync recovery behavior when connectivity returns.

### Story 4.1: Offline Safety Matrix and Action Guardrails

As a personal investor,
I want clear boundaries on what I can and cannot do offline,
So that I avoid risky changes that could cause reconciliation errors.

**FRs:** FR36

**Acceptance Criteria:**

**Given** the app detects offline mode
**When** I attempt a guarded or blocked action
**Then** the app enforces the configured offline safety rule for that action
**And** the UI explains why the action is blocked or deferred.

### Story 4.2: Pending Change Queue with Reconnect Dispatch

As a personal investor,
I want pending offline changes to sync automatically after reconnect,
So that I do not need to manually replay actions.

**FRs:** FR38

**Acceptance Criteria:**

**Given** one or more pending offline changes exist
**When** network connectivity returns
**Then** the app automatically starts dispatching queued changes in deterministic order
**And** each change transitions through visible status states (pending, syncing, success, failed).

### Story 4.3: Reconnect Recovery UX for Partial Failures

As a personal investor,
I want clear recovery guidance if some queued changes fail after reconnect,
So that I can resolve issues without losing data confidence.

**FRs:** FR37

**Dependency Note:** Consumes sync-status contract delivered by Epic 5 sync stories.

**Acceptance Criteria:**

**Given** reconnect sync begins with multiple pending changes
**When** one or more operations fail
**Then** failed operations are retained with actionable retry guidance
**And** successful operations remain committed without regression.

## Epic 5: Cross-Device Sync, Restore, and Conflict Reliability

Users can recover and continue their portfolio on a new device with consistent holdings/history, visible sync status, and controlled conflict outcomes.

### Story 5.1: Auth-Scoped Sync Access and Session Guard

As a personal investor,
I want sync and restore operations to require authenticated access,
So that my portfolio data remains account-isolated and secure.

**FRs:** FR28

**Acceptance Criteria:**

**Given** I am not authenticated
**When** I attempt a sync or restore operation
**Then** the operation is blocked until authentication succeeds
**And** synchronized data paths are namespaced to the authenticated account.

### Story 5.2: Snapshot and Change-Log Sync Pipeline

As a personal investor,
I want backup sync to persist both current state and history,
So that restore can recover complete portfolio context.

**FRs:** FR29, FR31, FR32

**Acceptance Criteria:**

**Given** sync runs for my portfolio
**When** backup artifacts are generated
**Then** the system stores a current snapshot and append-only change log
**And** sync status is surfaced to the UI with pending/success/failure states.

### Story 5.3: Device Restore Workflow with Integrity Checks

As a personal investor,
I want to restore my portfolio on a new device,
So that I can recover holdings, history, and audit continuity after device loss.

**FRs:** FR30, FR32

**Acceptance Criteria:**

**Given** I authenticate on a new device with available backup data
**When** I initiate restore
**Then** holdings, transaction history, and audit records are rehydrated into local storage
**And** restore completion verifies record integrity before marking success.

### Story 5.4: Hybrid Conflict Resolution and User-Visible Outcomes

As a personal investor,
I want sync conflicts resolved safely and transparently,
So that financial data remains trustworthy after multi-device edits.

**FRs:** FR33

**Acceptance Criteria:**

**Given** conflicting updates are detected during sync
**When** conflict resolution executes
**Then** non-financial metadata follows LWW policy while financial events use append-only reconciliation
**And** the UI communicates conflict results without silently overwriting financial history.

### Story 5.5: Sync Reliability Telemetry and Recovery Controls

As a personal investor,
I want sync failures to be diagnosable and recoverable,
So that I can trust the system when issues occur.

**FRs:** FR31

**Acceptance Criteria:**

**Given** sync operations occur in normal or error conditions
**When** sync events complete or fail
**Then** structured telemetry is recorded for attempt, outcome, and error class
**And** user-facing recovery controls provide safe retry behavior without data loss.

## Epic 6: Notifications and Alert Lifecycle

Users can receive and control meaningful notifications for sync and milestone states without noisy or breaking behavior.

### Story 6.1: Notification Permission and Channel Setup

As a personal investor,
I want to control notification permissions and delivery channels,
So that alerts respect my preferences and platform rules.

**FRs:** FR46

**Acceptance Criteria:**

**Given** I open notification settings
**When** I grant, deny, or change notification permissions
**Then** the app updates local preference state and channel registration accordingly
**And** permission state is reflected clearly in settings UI.
**And** when OS permission APIs fail or return restricted states, the app shows actionable fallback guidance.
**And** when channel registration cannot be completed, the app preserves user preference state and logs retry-safe status.

### Story 6.2: Critical Sync-State Notifications

As a personal investor,
I want important sync-state alerts,
So that I am informed when backup or restore needs my attention.

**FRs:** FR45, FR47

**Acceptance Criteria:**

**Given** a critical sync state occurs (for example repeated failure or restore completion)
**When** notification conditions are met
**Then** the app sends an important-only notification with clear context
**And** tapping the notification deep-links to the relevant sync status screen.

### Story 6.3: Milestone Alert Framework for Future Expansion

As a personal investor,
I want milestone alert support that can expand later without breaking existing flows,
So that future automation can be added safely.

**FRs:** FR48

**Acceptance Criteria:**

**Given** a configured milestone condition is reached
**When** alert evaluation runs
**Then** the app emits a milestone notification using the shared notification pipeline
**And** the notification architecture supports additional future use cases without contract changes.

## Epic 7: Personal Spending Tracker Add-on

Users can manage day-to-day spending in the same app by setting a monthly allowance, recording tagged expenses, and viewing monthly comparisons and allocation insights.

### Story 7.1: Monthly Allowance Setup and Remaining Balance

As a personal user,
I want to set my monthly allowance or spending budget,
So that I can track how much I still have left to spend.

**FRs:** FR65, FR70

**Acceptance Criteria:**

**Given** I open the spending tracker for a selected month
**When** I enter or update my monthly allowance
**Then** the app saves that allowance for the month and shows the remaining balance clearly
**And** when no allowance is set yet, the UI prompts me to add one before using budget-based summaries.

### Story 7.2: Tagged Expense Entry Composer

As a personal user,
I want to record a spending entry with the amount, date, occasion, and tag,
So that I can understand where my money went.

**FRs:** FR66, FR67, FR72

**Acceptance Criteria:**

**Given** I open the add expense flow
**When** I submit a valid amount, date, note, and tag
**Then** the expense is saved and appears in the current month's spending history
**And** I can edit or delete an entry later with clear confirmation
**And** invalid or missing required fields are blocked with inline validation guidance.

### Story 7.3: Spending Allocation Chart by Tag

As a personal user,
I want to see my spending distribution by category,
So that I can quickly identify what I spend the most on.

**FRs:** FR68, FR71

**Acceptance Criteria:**

**Given** I have recorded spending entries with tags
**When** I open the spending analytics view
**Then** I can see an allocation chart grouped by category or tag
**And** the summary includes category totals and percentages with non-color cues for readability.

### Story 7.4: Month-to-Month Spending Comparison

As a personal user,
I want to compare my spending between months,
So that I can identify patterns or improvement over time.

**FRs:** FR69, FR71, FR72

**Acceptance Criteria:**

**Given** spending data exists for more than one month
**When** I select the comparison view
**Then** the app shows month-over-month totals and highlights the change direction clearly
**And** I can switch the selected month without losing context.

## Story-Level NFR and UX Traceability

- Story 1.1 -> NFR1, NFR8, NFR9; UX-DR4, UX-DR19, UX-DR20
- Story 1.2 -> NFR1, NFR14, NFR16; UX-DR2, UX-DR3, UX-DR12, UX-DR13, UX-DR14
- Story 1.3 -> NFR4, NFR11, NFR13, NFR14; UX-DR1, UX-DR5, UX-DR21, UX-DR22, UX-DR23
- Story 1.4 -> NFR2, NFR3, NFR11, NFR13; UX-DR1, UX-DR5, UX-DR21, UX-DR23
- Story 1.5 -> NFR14, NFR15, NFR16; UX-DR14, UX-DR15, UX-DR22
- Story 2.1 -> NFR10, NFR14, NFR16; UX-DR6, UX-DR12, UX-DR13, UX-DR14, UX-DR23
- Story 2.2 -> NFR10, NFR14; UX-DR6, UX-DR8, UX-DR22, UX-DR23
- Story 2.3 -> NFR10, NFR14, NFR16; UX-DR6, UX-DR8, UX-DR13, UX-DR14, UX-DR23
- Story 2.4 -> NFR6, NFR7, NFR12; UX-DR6, UX-DR7, UX-DR21, UX-DR23
- Story 2.5 -> NFR10, NFR14; UX-DR8, UX-DR13, UX-DR22
- Story 3.1 -> NFR2, NFR3, NFR11, NFR13; UX-DR5, UX-DR16, UX-DR21, UX-DR23
- Story 3.2 -> NFR14, NFR15; UX-DR15, UX-DR16, UX-DR17, UX-DR18, UX-DR22
- Story 3.3 -> NFR14, NFR16; UX-DR2, UX-DR14, UX-DR17, UX-DR22
- Story 3.4 -> NFR14, NFR16; UX-DR2, UX-DR13, UX-DR14, UX-DR23
- Story 3.5 -> NFR14, NFR15; UX-DR15, UX-DR16, UX-DR24, UX-DR25
- Story 4.1 -> NFR6, NFR7, NFR12; UX-DR1, UX-DR7, UX-DR23
- Story 4.2 -> NFR5, NFR6, NFR12; UX-DR1, UX-DR7, UX-DR21, UX-DR23
- Story 4.3 -> NFR7, NFR12; UX-DR7, UX-DR21, UX-DR23
- Story 5.1 -> NFR8, NFR9; UX-DR1, UX-DR23
- Story 5.2 -> NFR5, NFR6, NFR12; UX-DR1, UX-DR7, UX-DR23
- Story 5.3 -> NFR8, NFR9, NFR10; UX-DR1, UX-DR7, UX-DR23
- Story 5.4 -> NFR10, NFR12; UX-DR1, UX-DR7, UX-DR23
- Story 5.5 -> NFR5, NFR6, NFR7, NFR12; UX-DR1, UX-DR7, UX-DR23
- Story 6.1 -> NFR17; UX-DR12, UX-DR22, UX-DR23
- Story 6.2 -> NFR17; UX-DR23
- Story 6.3 -> NFR17, NFR18; UX-DR23
- Story 7.1 -> NFR14, NFR16; UX-DR12, UX-DR13, UX-DR23
- Story 7.2 -> NFR14, NFR16; UX-DR6, UX-DR12, UX-DR13, UX-DR23
- Story 7.3 -> NFR14, NFR16; UX-DR2, UX-DR14, UX-DR22, UX-DR23
- Story 7.4 -> NFR14, NFR15; UX-DR17, UX-DR18, UX-DR23
