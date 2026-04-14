---
stepsCompleted:
  - step-01-init
  - step-02-discovery
  - step-03-core-experience
  - step-04-emotional-response
  - step-05-inspiration
  - step-06-design-system
  - step-07-defining-experience
  - step-08-visual-foundation
  - step-09-design-directions
  - step-10-user-journeys
  - step-11-component-strategy
  - step-12-ux-patterns
  - step-13-responsive-accessibility
  - step-14-complete
lastStep: 14
workflowType: "ux-design"
project_name: "PortfolioTracker"
user_name: "KIET"
date: "2026-04-15"
inputDocuments:
  - _bmad-output/planning-artifacts/prd.md
  - _bmad-output/planning-artifacts/architecture.md
status: "complete"
completedAt: "2026-04-15"
---

# UX Design Specification PortfolioTracker

**Author:** KIET
**Date:** 2026-04-15

---

## Executive Summary

### Project Vision
PortfolioTracker delivers a trust-first mobile portfolio experience for a single personal investor. The product replaces spreadsheet reconciliation with a fast daily ritual: open app, verify total net worth, understand allocation, and assess realized and unrealized performance with clear status signals.

### Target Users
- Primary user: personal investor managing mixed assets (stocks, ETFs, gold, savings) without institutional tooling.
- Skill profile: intermediate finance literacy, moderate technical comfort, mobile-first behavior.
- Context of use: quick check-ins during market hours, occasional deep review, and transaction updates after buys/sells.

### Key Design Challenges
- Preserve confidence when live pricing is delayed or stale.
- Keep financial math and history understandable without visual overload.
- Support offline usage and sync recovery without ambiguous system state.
- Balance premium motion with accessibility and clarity.

### Design Opportunities
- Differentiate with trust signaling: freshness, sync, and pending change transparency.
- Turn complex portfolio math into legible, layered insights.
- Use motion as comprehension support, not decoration.
- Build sticky daily habit loops around fast portfolio check success.

## Core User Experience

### Defining Experience
The defining experience is the daily portfolio check that answers "Am I up or down?" within seconds, with confidence indicators visible before and after refresh. Users should feel they can trust the answer immediately, even under partial connectivity.

### Platform Strategy
- Platform: Android mobile app first, touch-first interaction model.
- Offline strategy: cached read access with explicit stale-state labels.
- Sync strategy: queued writes for safe actions, explicit status and recovery paths.
- Technical UX contract: no silent failure states for pricing, sync, or valuation.

### Effortless Interactions
- Effortless open-to-insight path from launch to total valuation.
- One-step tab switching between asset classes with preserved context.
- Fast add/edit transaction flows with structured defaults and immediate feedback.
- Automatic refresh and sync on reconnect without hidden background surprises.

### Critical Success Moments
- First session: user sees total assets and allocation without confusion.
- Refresh completion: updated values animate in with freshness timestamp.
- Transaction save: recalculated metrics appear immediately and match expectation.
- Device recovery: restored data matches prior device view and history.

### Experience Principles
- Trust before speed: prefer explicit correctness over optimistic ambiguity.
- Explain every number: preserve paths from totals to source transactions.
- Progressive depth: quick summary first, deeper details on demand.
- Motion with meaning: animation should signal change provenance and state transition.

## Desired Emotional Response

### Primary Emotional Goals
- Confidence: users believe values are accurate and current or clearly marked otherwise.
- Control: users can correct holdings and understand impact instantly.
- Calm: even during delays, interface explains what is happening and why.

### Emotional Journey Mapping
- Entry: from uncertainty to orientation in one glance.
- Core interaction: from monitoring to understanding with minimal friction.
- Completion: from concern to confidence in portfolio status.
- Failure paths: from frustration risk to guided recovery through explicit messaging.

### Micro-Emotions
- Positive: clarity, certainty, momentum, accomplishment.
- Negative to prevent: doubt, confusion, hidden error anxiety, stale-data panic.

### Design Implications
- Confidence requires unambiguous freshness and sync indicators.
- Control requires reversible, auditable transaction edits.
- Calm requires consistent loading behavior and predictable information hierarchy.

### Emotional Design Principles
- Never hide uncertainty.
- Confirm user intent before consequential changes.
- Reward correct action with immediate, legible feedback.

## UX Pattern Analysis & Inspiration

### Inspiring Products Analysis
- Provided visual references define the primary inspiration: dark gradient canvases, luminous lime action surfaces, and rounded glass cards.
- Pattern emphasis from references: clustered quick actions (Buy/Sell, Transfers, Exchange), chart-forward hero regions, and compact bottom navigation.
- Tone from references: premium and cinematic, yet still practical for daily financial checks.

### Transferable UX Patterns
- Dashboard-first entry with portfolio balance as hero metric.
- Lime-highlighted active elements for instant tap-target recognition.
- Soft-glass containers for action groups and asset cards.
- Chip-based segment switching (Overview, Statistics, History Data).

### Anti-Patterns to Avoid
- Overloaded chart controls in first-view experience.
- Ambiguous color-only gain/loss indicators without textual support.
- Hidden sync conflict behavior that surprises users later.
- Blocking full-screen loading for non-critical background updates.

### Design Inspiration Strategy
- Adopt: dark premium shell + bright lime action contrast from references.
- Adapt: chart and card density to keep readability high during frequent daily use.
- Avoid: flat monochrome surfaces that weaken hierarchy or interaction clarity.

## Design System Foundation

### 1.1 Design System Choice
Themeable system on top of Expo/React Native primitives with token-driven customization. Use Material-aligned interaction conventions where familiar, but retain a custom visual identity.

### Rationale for Selection
- Balances development speed and brand flexibility.
- Supports accessibility patterns and mobile-native behavior.
- Fits architecture direction with reusable components and tokens.

### Implementation Approach
- Define design tokens for color, spacing, typography, elevation, and motion.
- Build component primitives once, compose feature-specific UI from primitives.
- Enforce UX contracts for state visibility (freshness, sync, offline, pending).

### Customization Strategy
- Create a Portfolio Identity layer: semantic colors, gain/loss visuals, motion rules.
- Keep base components neutral and apply theming at composition level.
- Build only essential custom components for valuation and transaction domain.

## 2. Core User Experience

### 2.1 Defining Experience
PortfolioTracker wins when users can answer three questions at a glance: current total value, allocation shape, and performance trend. This answer must remain understandable even when data is stale, syncing, or partially refreshed.

### 2.2 User Mental Model
- Users think in personal-accounting terms: "what I put in" vs "what it is worth now."
- Users expect portfolio totals to reconcile with transaction history.
- Users expect app state to mirror real world events (buy/sell) without hidden lag.

### 2.3 Success Criteria
- Time-to-core-insight under 6 seconds on normal network.
- Every displayed valuation has visible freshness state.
- Transaction update reflects in summary within one interaction cycle.
- Offline mode remains useful and clearly marked.

### 2.4 Novel UX Patterns
- Established patterns: tabbed assets, KPI cards, chart drill-down.
- Portfolio-specific innovation: trust strip combining freshness, sync state, and pending actions in a single compact region.

### 2.5 Experience Mechanics
- Initiation: app launch restores last context and starts background refresh.
- Interaction: user reviews summary, switches tabs, drills into details, edits transactions.
- Feedback: animated value transitions, sync badges, inline validation, audit confirmations.
- Completion: updated and explainable portfolio view with optional deeper inspection.

## Visual Design Foundation

### Color System
- Primary surface: deep charcoal-green range (#0f140f to #202a1f) for immersive depth.
- Primary action accent: neon lime range (#c2f322 to #b0e51d) for CTA and selected-state emphasis.
- Profit/Loss: lime-positive and rose-red negative (#ff6b82) with icon + text labels.
- Support neutrals: fog gray text and muted olive dividers for reduced glare.
- Surface treatment: translucent card overlays (glass effect) with subtle light border.

### Typography System
- Primary font style: humanist sans profile for mobile legibility.
- Hierarchy:
  - Display for total valuation
  - Heading for section framing
  - Body for transaction and metadata
  - Label for chips and helper text
- Numeric formatting style emphasizes tabular alignment for monetary values.

### Spacing & Layout Foundation
- Base spacing scale: 8-point system.
- Density model: compact summary cards, comfortable detail screens.
- Layout principle: one-screen priority stack on mobile with progressive reveal.

### Accessibility Considerations
- Minimum text contrast target: WCAG AA.
- Touch targets: minimum 44x44dp.
- Motion alternatives for reduced-motion preferences.
- Profit/loss never encoded by color alone.

## Design Direction Decision

### Design Directions Explored
Eight directions were explored around the provided reference language: neon-lime intensity, chart prominence, and card-density balance.

### Chosen Direction
Direction A: Neon Dashboard with Trust Strip. This direction matches the references most closely while preserving accessibility and daily-check clarity.

### Design Rationale
- Mirrors the attached visuals users already perceive as premium and modern.
- Keeps high-value actions and performance signals instantly recognizable.
- Supports fast glance behavior through clear contrast and stacked card hierarchy.

### Implementation Approach
- Lead with chart-and-balance hero, followed by quick action cluster.
- Use bright lime highlights only on active/priority surfaces to prevent visual fatigue.
- Preserve dark neutral backgrounds for content blocks and history rows.
- Maintain compact bottom navigation with one strongly highlighted active tab.

## User Journey Flows

### Daily Portfolio Check
Goal: understand current portfolio health quickly.

```mermaid
flowchart TD
  A[Open App] --> B{Cached Data Available?}
  B -- Yes --> C[Show Cached Summary + Stale Marker]
  B -- No --> D[Show Loading Skeleton]
  C --> E[Start Live Refresh]
  D --> E
  E --> F{Refresh Success?}
  F -- Yes --> G[Animate Updated Totals]
  F -- No --> H[Show Retry + Last Known State]
  G --> I[User Reviews Allocation and P/L]
  H --> I
  I --> J[Drill into Asset Tab]
```

### Add Buy/Sell Transaction
Goal: update position and trust resulting calculations.

```mermaid
flowchart TD
  A[Open Transaction Modal] --> B[Select Buy or Sell]
  B --> C[Enter Quantity Amount Date Fees]
  C --> D{Validation Pass?}
  D -- No --> E[Inline Error Guidance]
  E --> C
  D -- Yes --> F{Online?}
  F -- Yes --> G[Save + Recalculate + Sync]
  F -- No --> H[Queue Pending Change + Offline Badge]
  G --> I[Show Success + Updated Portfolio]
  H --> I
  I --> J[Audit Entry Available]
```

### Device Recovery and Restore
Goal: recover complete portfolio state on a new device.

```mermaid
flowchart TD
  A[Install and Sign In] --> B[Detect Backup Snapshot]
  B --> C{Snapshot Found?}
  C -- No --> D[Start Empty Portfolio Guidance]
  C -- Yes --> E[Restore Snapshot]
  E --> F[Replay Change Log]
  F --> G{Conflicts?}
  G -- No --> H[Finalize Restore]
  G -- Yes --> I[Apply Conflict Policy + Notify]
  I --> H
  H --> J[Show Restored Totals and History]
```

### Journey Patterns
- Trust strip appears in all top-level portfolio contexts.
- Errors are local-first with explicit recovery action.
- Complex decisions are staged, not bundled into single screens.

### Flow Optimization Principles
- Minimize time to first meaningful number.
- Delay non-essential controls until intent is clear.
- Preserve continuity when network state changes mid-flow.

## Component Strategy

### Design System Components
- Reuse: buttons, text inputs, tabs, chips, cards, modals, toasts, progress indicators.
- Extend: chart containers, KPI cards, status chips with financial semantics.

### Custom Components
- Trust Strip: unified freshness, sync, and network indicator.
- Portfolio KPI Stack: total assets, realized/unrealized totals, combined performance.
- Allocation Pie with Legend Drill: touch-first legend highlighting and filtering.
- Transaction Composer: buy/sell form with inline precision cues.
- Audit Timeline Row: compact before/after and timestamp display.

### Component Implementation Strategy
- Build primitives with token hooks and state variants first.
- Compose domain components from primitives to avoid style drift.
- Include accessibility contracts in component APIs.

### Implementation Roadmap
- Phase 1: Trust Strip, KPI Stack, Transaction Composer.
- Phase 2: Allocation Pie enhancements and Audit Timeline.
- Phase 3: advanced chart interactions and customizable alerts.

## UX Consistency Patterns

### Button Hierarchy
- Primary: one per screen section, high-contrast fill.
- Secondary: outline or tonal actions.
- Destructive: reserved red styling with confirmation for irreversible actions.

### Feedback Patterns
- Success: concise toast plus inline state confirmation.
- Error: inline field error + contextual recovery action.
- Warning: caution chips for stale data or partial sync.
- Info: unobtrusive helper text for background operations.

### Form Patterns
- Monetary inputs use fixed formatting and locale-aware separators.
- Validation occurs on blur and submit, never silently deferred.
- Edit flows preserve previous values for comparison.

### Navigation Patterns
- Bottom tab navigation for main sections.
- In-tab stacked navigation for detail and edit flows.
- Return paths always preserve prior filter and tab context.

### Additional Patterns
- Empty states: explain value and next action, not just missing data.
- Loading states: skeletons for structure, spinners for localized actions.
- Offline states: persistent indicator and queued-action visibility.

## Responsive Design & Accessibility

### Responsive Strategy
- Mobile-first baseline for all primary interactions.
- Tablet adaptation: two-column detail and comparison where useful.
- Large-screen adaptation (future): enhanced analytics split views.

### Breakpoint Strategy
- Mobile: 320-767.
- Tablet: 768-1023.
- Desktop/foldable expanded: 1024+.
- Component-level adaptation favors fluid containers over abrupt jumps.

### Accessibility Strategy
- Target WCAG 2.2 AA for MVP.
- Full screen-reader labeling for KPI, chart, and transaction controls.
- Logical focus order and visible focus indicators.
- Reduced-motion mode preserves information priority.

### Testing Strategy
- Device matrix: low/mid/high Android tiers.
- Accessibility tests: TalkBack, keyboard navigation, contrast scans.
- Journey tests: daily check, offline update, restore, stale-data recovery.

### Implementation Guidelines
- Use semantic roles and meaningful labels for non-text visuals.
- Keep interaction targets large and spacing predictable.
- Treat sync/network/freshness as first-class UX states in all screens.

## Completion Summary
This UX specification is complete and implementation-ready. It aligns with the PRD and architecture artifacts and provides actionable guidance for visual design, interaction design, component implementation, and accessibility compliance.
