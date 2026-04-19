---
stepsCompleted:
  - step-02-discovery
  - step-02b-vision
  - step-02c-executive-summary
  - step-04-journeys
  - step-05-domain
  - step-07-project-type
  - step-08-scoping
  - step-09-functional
  - step-10-nonfunctional
  - step-11-polish
  - step-12-complete
inputDocuments: []
workflowType: 'prd'
documentCounts:
  brief: 0
  research: 0
  brainstorming: 0
  projectDocs: 0
classification:
  projectType: mobile_app
  domain: personal_investing_tracking
  complexity: medium
  projectContext: greenfield
---

# Product Requirements Document - PortfolioTracker

**Author:** KIET
**Date:** 2026-04-14

## Executive Summary

PortfolioTracker is a greenfield Android mobile app for personal use that consolidates holdings across stocks, ETFs, gold, and bank savings into a single live portfolio view. It replaces spreadsheet-based tracking with a continuously updated dashboard that shows total asset value, allocation by asset type, profit/loss status, purchase history, and performance over time. The app recalculates portfolio totals as market-linked prices change, so the user always sees an up-to-date view of net worth and gain/loss.

### What Makes This Special

The product is differentiated by clarity, motion, and presentation. Each asset type is organized into tabs, each view combines live valuation with P/L and historical context, and animation makes changes feel responsive and premium rather than static. The core insight is that portfolio tracking is not just storing balances; it is continuously transforming scattered holdings into an intuitive, visually polished understanding of financial position and performance.

## Project Classification

Project Type: Android mobile app  
Domain: personal investing / portfolio tracking  
Complexity: medium  
Project Context: greenfield

## Success Criteria

### User Success

User can trust total portfolio value and allocation without manual spreadsheet reconciliation. User can open the app, read total assets and overall P/L, and inspect per-asset performance with clear historical context.

### Business Success

Product becomes the user's default portfolio tracker by replacing manual workflows with a reliable daily portfolio check. Success is measured by consistent use and trust in computed values.

### Technical Success

Live pricing is available in version 1. Calculations use strict precision with cost-basis-aware profit/loss. Sync and restore preserve holdings, history, and audit records across device changes.

### Measurable Outcomes

- Initial dashboard load completes within 4-6 seconds under normal network conditions.
- Live refresh completes within 5-7 seconds under normal network conditions.
- Cached values remain available offline and are marked stale after 1 day.
- Pending offline changes sync automatically after reconnect.
- Portfolio view includes total assets, allocation percentages, overall P/L, and per-asset drilldown.

## Product Scope

### MVP - Phase 1

- Android app for personal use with Gold, ETFs, Stocks, and Bank Savings coverage.
- Manual buy/sell entry with quantity, amount, date, fees, and audit trail.
- Live pricing in version 1 and strict precision valuation.
- Portfolio overview with allocation pie chart, P/L, and asset tabs.
- Sync/restore across devices plus offline cached viewing with explicit network status.
- Premium motion baseline: loading, value transitions, tab transitions, and chart reveal.

### Phase 2 - Growth

- Personal spending tracker add-on with monthly allowance, tagged expenses, allocation chart, and month-to-month comparison.
- Advanced notifications for allowance or spending milestones.
- Extra analytics.
- Deeper chart controls.
- Basic alert automation.

### Phase 3 - Expansion

- Additional asset classes.
- Advanced portfolio insight layers.
- Rich automation and alert personalization.

## User Journeys

### 1. Daily Portfolio Check: “Am I up or down?”
You open the app in the morning expecting a fast answer, not a spreadsheet cleanup task. The loading screen appears, live pricing refreshes in the background, and the total asset number resolves once the data is trusted. You land on the main dashboard and immediately see total assets, allocation across Gold, ETFs, Stocks, and Bank Savings, and whether the portfolio is up or down overall. You switch between asset tabs to inspect one category at a time, watching the animated value counters and chart transitions make the movement feel clear instead of abrupt. The moment that matters is when the portfolio view tells you, without interpretation, whether you are ahead or behind and by how much.

### 2. Add or Update Holdings: “Keep the record accurate”
You buy more stock, add cash to savings, or update a gold position and need the app to stay trustworthy. You enter or edit the holding, confirm the purchase date and quantity, and let the app recalculate the portfolio. Live pricing updates the current value, while the historical purchase context keeps the gain/loss meaningful. If the refresh takes time, the app should show that it is working without hiding uncertainty. This journey needs fast editing, strict precision, and clear feedback so you never wonder whether the totals were updated correctly.

### 3. Device Loss Recovery: “I need my portfolio back”
You lose your phone or switch to a new Android device and need the portfolio to come back exactly as you left it. After signing in, the app syncs your holdings, purchase history, and portfolio history so you do not have to rebuild anything manually. The trust moment is seeing the same total assets and asset breakdown reappear on the new device, with no gaps or duplicated entries. If sync is delayed or partially restored, the app should make the state obvious and recover cleanly. This journey reveals that backup, restore, and account continuity are required, not optional.

### 4. Live Pricing Wait State: “The data is slow, but I trust it”
A market price or refresh call takes longer than expected, and the app must not feel broken. Instead of showing a misleading number, it keeps the user oriented with a loading state, a clear refresh status, and smooth motion that makes waiting feel intentional rather than broken. When the value arrives, the animated counter updates and the chart transitions reinforce that the number is current. The user does not need speed at the expense of correctness; they need confidence that the app waited long enough to get the right answer.

### Journey Requirements Summary

These journeys imply the app needs:
- Strictly reliable live pricing and portfolio recalculation
- Account sync and restore for device loss or device switching
- Fast editing for holdings, purchase history, and manual updates
- Clear loading and refresh states when market data is delayed
- Animated value counters, chart reveals, and tab transitions
- A main dashboard that surfaces total assets, allocation, and profit/loss immediately

## Domain-Specific Requirements

### Compliance & Regulatory
- This is not a regulated financial platform with compliance obligations like KYC, AML, PCI, or broker-dealer workflows.
- The app is a personal tracking tool, not an advisory or trading system.
- No special encryption or enterprise-grade compliance is required beyond normal account protection and reliable data handling.
- The domain still requires strict correctness in valuation and history because the user will trust the totals.

### Technical Constraints
- Live pricing is required in version 1.
- Portfolio totals must prioritize precision over speed; slower refresh is acceptable if it improves trust.
- Sync should stay simple and lightweight, with a low-cost or free storage approach suitable for personal backup and device recovery.
- The sync model should support restore on a new device without manual rebuild.
- The app should maintain an audit trail for holding changes so the user can see what changed and when.
- The UI should support loading states and graceful waiting while live data is fetched.

### Integration Requirements
- External market-price data source for live asset pricing.
- Simple cloud-based sync/backup storage for user holdings, history, and audit trail.
- No additional external integrations are required beyond pricing and sync.

### Risk Mitigations
- Prevent stale or partial pricing from being shown as current.
- Preserve historical purchase and edit records so profit/loss remains explainable over time.
- Make sync conflict handling explicit if the same portfolio changes on more than one device.
- Keep restore flows simple enough that a lost phone does not mean lost data.
- Show loading states clearly so a slower refresh does not feel broken or uncertain.

### Cost Basis and Fees
- Support manual input of purchase amount, quantity, and acquisition date for each holding.
- Track additional acquisition fees such as crafting fees or commission separately or as part of total cost basis.
- Calculate profit/loss from total cost basis, not only from live market value versus raw unit price.
- Preserve the original entry values and later edits in the audit trail so every valuation can be explained.

## Android App Specific Requirements

### Project-Type Overview
PortfolioTracker is a personal Android mobile app designed for trusted, on-device portfolio tracking with account sync for device recovery. The core experience is mobile-first: quick portfolio inspection, fast asset updates, live valuation, and clear history. The app must feel premium on Android, with responsive motion and a dashboard optimized for one-handed checking.

### Technical Architecture Considerations
The app should support offline cached reads so the user can inspect previously loaded data without a network connection. When offline, the UI must clearly state that the device is disconnected and that any data-changing action may require reconnecting before it can sync. Live pricing and sync are network-dependent, but the app should continue to present cached values and history instead of becoming unusable. Cloud sync should remain lightweight and simple, with restore support for a new device.

### Mobile-Specific Requirements
- Offline cached viewing is required.
- A visible offline/network status banner or popup is required.
- Data-changing actions taken offline must be clearly warned about and handled with sync awareness.
- Push notifications are required.
- Android is the target platform for version 1.

### Implementation Considerations
The UI should balance responsiveness with trust: cached values can appear immediately, but live values must be clearly refreshed when online. Sync state, offline state, and pending changes should never be ambiguous. Push notifications can be defined later, but the app architecture should leave room for them from the start.

## Project Scoping & Phased Development

### MVP Strategy & Philosophy

MVP Approach: problem-solving MVP focused on trusted daily portfolio visibility for one personal user.  
Resource Requirements: small build scope targeting a lean implementation path (single developer or very small team), with correctness and reliability prioritized over feature breadth.

### MVP Feature Set (Phase 1)

Core User Journeys Supported:
- Daily portfolio check with trusted total value and allocation
- Add/update holdings with auditable history
- Device recovery via sync restore
- Offline cached viewing with clear reconnect/sync messaging

Must-Have Capabilities:
- Android app (v1 target platform)
- Asset coverage for Gold, ETFs, Stocks, and Bank Savings
- Manual entry of amount invested, quantity, date, and fees (cost basis support)
- Strictly precise P/L calculation from cost basis vs live value
- Live pricing in v1
- Portfolio dashboard: total assets, allocation percentages, overall P/L
- Asset tabs with line chart, purchase history, and asset-level P/L
- Sync and restore across devices
- Offline cached data with explicit offline indicator and sync warning
- Audit trail for holding edits and valuation-relevant changes
- Premium UI motion baseline: loading screen, tab transitions, animated counters, chart reveal

### Post-MVP Features

Phase 2 (Post-MVP):
- Personal spending tracker add-on with monthly allowance setup
- Tagged expense logging and category allocation charting
- Month-to-month spending comparison views
- Advanced notifications and allowance milestone alerts
- Extra analytics and deeper chart controls

Phase 3 (Expansion):
- More asset classes
- Advanced portfolio insight layers
- Rich automation and personalization of alerts/workflows

### Risk Mitigation Strategy

Technical Risks:  
Live pricing and sync consistency can drift if refresh and local state are not coordinated.  
Mitigation:  
Treat pricing freshness explicitly in UI, prioritize correctness checks, and preserve auditable calculation inputs.

Market Risks:  
The biggest risk is that the app feels like a spreadsheet with nicer visuals rather than a materially better experience.  
Mitigation:  
Keep first release focused on instant clarity, trust, and polished motion tied to understanding (not decoration).

Resource Risks:  
Too many “good ideas” can dilute the first release.  
Mitigation:  
Freeze MVP around core trust flows and defer all advanced analytics/notifications/automation to post-MVP.

## Functional Requirements

### Portfolio Overview

- FR1: User can view total portfolio value across all supported asset classes.
- FR2: User can view portfolio allocation percentages by asset class.
- FR3: User can view overall profit/loss value and percentage for the portfolio.
- FR4: User can view whether portfolio performance is positive or negative for the current view.
- FR5: User can view data freshness status for the portfolio summary.
- FR6: User can trigger a portfolio refresh to update displayed values.

### Asset Management and Cost Basis

- FR7: User can create a holding entry for supported asset classes.
- FR8: User can record purchase date for each holding entry.
- FR9: User can record purchase quantity for each holding entry.
- FR10: User can record amount invested for each holding entry.
- FR11: User can record additional acquisition fees for each holding entry.
- FR12: User can edit existing holding entries.
- FR13: User can remove holding entries.
- FR14: User can view per-holding cost basis values.
- FR15: User can view asset-level profit/loss calculated from cost basis and current value.

### Asset Detail and History

- FR16: User can navigate asset views by asset-class tabs.
- FR17: User can view current asset value for each asset class.
- FR18: User can view asset-level profit/loss value and percentage.
- FR19: User can view purchase history entries by asset class.
- FR20: User can view historical value charts by asset class.
- FR21: User can select chart time intervals for asset history views.

### Live Pricing and Valuation

- FR22: System can retrieve live market pricing for supported market-priced assets.
- FR23: System can apply live pricing to valuation calculations.
- FR24: System can distinguish between live market value and user-entered cost basis.
- FR25: System can recalculate portfolio and asset profit/loss when pricing changes.
- FR26: System can indicate when live pricing is unavailable or delayed.
- FR27: System can preserve last known values for read-only viewing when fresh pricing is not available.

### Sync, Backup, and Restore

- FR28: User can sign in to access sync-backed portfolio data.
- FR29: System can sync holdings and related records across user devices.
- FR30: System can restore portfolio data on a new device after user authentication.
- FR31: System can identify sync status for pending, successful, and failed sync operations.
- FR32: System can retain portfolio history and audit history through backup and restore flows.
- FR33: System can handle synchronization conflicts and preserve user-visible data consistency.

### Offline and Network Awareness

- FR34: User can view cached portfolio data while offline.
- FR35: System can display explicit offline network status.
- FR36: System can warn user when data-changing actions are taken while offline.
- FR37: System can preserve pending offline changes until network connectivity returns.
- FR38: System can synchronize pending changes when connectivity is restored.
- FR39: System can communicate when displayed values are cached rather than freshly updated.

### Audit and Change Tracking

- FR40: System can record audit events for holding creation, update, and deletion actions.
- FR41: User can view audit history for valuation-relevant changes.
- FR42: Audit records can include change timestamp and changed data fields.
- FR43: System can preserve original entry values and subsequent edits for traceability.
- FR44: System can maintain audit continuity across device sync and restore.

### Notifications and User Alerts

- FR45: User can receive push notifications from the app.
- FR46: User can manage push notification permission state.
- FR47: System can send sync-related status notifications.
- FR48: System can support configurable notification use cases in future releases without breaking existing notification flows.

### Experience and Motion Behavior

- FR49: User can experience animated value transitions for key portfolio numbers.
- FR50: User can experience animated transitions between major asset views.
- FR51: User can experience animated chart reveal behavior in asset history views.
- FR52: User can view loading-state experiences during data retrieval and recalculation.
- FR53: System can preserve user comprehension during state changes by pairing motion with status clarity.

### Allocation and Sell Lifecycle

- FR54: User can view portfolio allocation percentages in a pie chart.
- FR55: User can interact with the allocation pie chart to identify each asset class and its share.
- FR56: User can record a sell transaction for a holding, including sell date, quantity, and proceeds.
- FR57: User can view realized profit/loss for recorded sell transactions.
- FR58: System can update remaining position quantity and cost basis after sell transactions.
- FR59: System can include sell transactions in audit history and synced records.
- FR60: User can view separate unrealized and realized profit/loss totals at portfolio level.
- FR61: User can view combined total performance across unrealized and realized profit/loss.
- FR62: User can view allocation drift over selected time intervals.
- FR63: User can record sell transactions while offline and see pending-sync status.
- FR64: System can preserve pre-sell and post-sell position snapshots in audit history.

### Spending Tracker Add-on

- FR65: User can enter a monthly allowance amount as the starting budget for a selected month.
- FR66: User can record a spending entry with amount, date, note or occasion, and a tag/category.
- FR67: User can edit or delete spending entries while preserving clear user-visible history.
- FR68: User can view spending allocation by tag/category in a chart.
- FR69: User can compare total spending across months.
- FR70: System can calculate remaining allowance for the current month.
- FR71: System can summarize spending totals by tag, occasion, or month.
- FR72: User can filter spending records for a selected month and review the underlying entries.

## Non-Functional Requirements

### Performance

- Initial dashboard load (total assets, allocation, and overall P/L) should complete within 4-6 seconds under normal network conditions.
- Live pricing refresh should complete within 5-7 seconds under normal network conditions.
- If live refresh exceeds the acceptable window, the app should surface a clear timeout/retry state instead of silently waiting.

### Reliability

- Cached portfolio data can be used for offline viewing for up to 1 day, after which the app must visibly mark data as stale.
- Sync should start immediately after network reconnection.
- Pending offline changes should be synchronized automatically once connectivity is restored.
- If sync fails, the app should preserve pending changes and provide a clear recovery path.

### Security

- The app should require authenticated user identity for sync and restore operations.
- User portfolio data should be isolated per account in sync storage.
- Audit records should be tamper-evident from the user perspective (changes are preserved and traceable).

### Integration

- Market-price integration should degrade gracefully when provider data is delayed or unavailable.
- Sync integration should provide explicit status feedback (pending, syncing, success, failed).
- The app should not present stale market values as current without clear labeling.

### Accessibility

- Core portfolio data should remain readable and understandable regardless of animation state.
- Motion should support user comprehension and avoid obscuring critical value changes.
- Color usage for profit/loss should include non-color cues (labels, symbols, or text) to reduce ambiguity.

### Notifications

- Notifications should be important-only by default (e.g., sync failures, restore completion, critical sync state changes).
- The app should support milestone notifications for user-defined portfolio targets.
