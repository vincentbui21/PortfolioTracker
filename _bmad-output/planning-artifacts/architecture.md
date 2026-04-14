---
stepsCompleted: [1, 2, 3, 4, 5, 6, 7, 8]
inputDocuments:
  - _bmad-output/planning-artifacts/prd.md
workflowType: 'architecture'
project_name: 'PortfolioTracker'
user_name: 'KIET'
date: '2026-04-14'
lastStep: 8
status: 'complete'
completedAt: '2026-04-15'
---

# Architecture Decision Document

_This document builds collaboratively through step-by-step discovery. Sections are appended as we work through each architectural decision together._

## Project Context Analysis

### Requirements Overview

**Functional Requirements:**
The product requires a complete personal portfolio lifecycle on Android: holdings and transactions (buy/sell), cost basis and fee tracking, live valuation, realized/unrealized performance, allocation visualization (including pie chart), historical charts, sync/restore, offline behavior, audit history, and notifications. Architecturally, this implies clear bounded capabilities for portfolio domain logic, pricing ingestion, sync orchestration, transaction/audit persistence, and presentation state management.

**Non-Functional Requirements:**
Architecture must enforce trust and clarity under imperfect network conditions. Required quality attributes include bounded refresh latency, stale-data labeling, immediate reconnect sync behavior, authenticated sync boundaries, integration fault transparency, and accessibility-safe motion behavior. These NFRs require explicit state modeling, robust retry/error handling, and deterministic valuation/audit pipelines.

**Scale & Complexity:**
The system is medium-high complexity due to cross-cutting correctness constraints (valuation + audit + sync), not user-volume scale.

- Primary domain: Android mobile finance tracker with cloud sync and live data integration
- Complexity level: medium-high
- Estimated architectural components: 8-12 core components (domain services, sync engine, pricing adapter, storage layers, UI state controllers, notification pipeline)

### Technical Constraints & Dependencies

- Live market pricing required in v1.
- Strict precision valuation and cost-basis-aware P/L required.
- Lightweight, low-cost sync/backup strategy preferred.
- Offline cached reads required, with reconnect-triggered sync.
- Explicit network, freshness, and pending-sync state exposure required.
- Push notifications required (important-first + milestone events).
- No enterprise compliance scope, but audit traceability is required.

### Cross-Cutting Concerns Identified

- Data freshness and stale-state communication
- Deterministic valuation across buy/sell/fee lifecycle
- Offline action capture and reconciliation on reconnect
- Sync conflict policy and user-visible consistency guarantees
- Immutable or append-safe audit event lineage
- Error handling and retry semantics for market/sync dependencies
- Motion/animation tied to state changes without reducing readability

## Starter Template Evaluation

### Primary Technology Domain

Mobile application (React Native + Expo) based on project requirements and selected technical preferences.

### Starter Options Considered

- Expo `default` template:
  - Pros: stable baseline, TypeScript + Expo Router included.
  - Trade-off: requires more manual setup for tab-first navigation.
- Expo `tabs` template:
  - Pros: TypeScript + Expo Router + tab navigation ready out of the box.
  - Trade-off: opinionated structure that you may refactor later.
- Expo `blank-typescript`:
  - Pros: minimal surface area.
  - Trade-off: more architecture work up front for routing, shell, and navigation.

### Selected Starter: Expo tabs template

**Rationale for Selection:**

- Matches core UX model (asset tabs are central to product behavior).
- Reduces initial setup decisions while preserving flexibility for architecture choices.
- Keeps the foundation current and maintained through Expo tooling.

**Initialization Command:**

```bash
npx create-expo-app@latest portfolio-tracker --template tabs
```

**Architectural Decisions Provided by Starter:**

**Language and Runtime:**

- React Native with Expo managed workflow
- TypeScript-enabled project template

**Styling Solution:**

- React Native styling primitives by default (no forced UI kit)
- Compatible with richer animation stack additions

**Build Tooling:**

- Expo CLI workflow and Metro bundling defaults
- Expo-managed dependency compatibility path

**Testing Framework:**

- Baseline Expo starter setup (no heavy testing architecture imposed)
- Leaves room for architecture-driven test strategy in later decisions

**Code Organization:**

- Expo Router file-based routing conventions
- Tab-first navigation structure aligned to product usage

**Development Experience:**

- Fast local iteration via Expo tooling
- Expo SDK-compatible package install workflow (`expo install`)
- Good baseline for adding `expo-sqlite`, auth, sync services, and `react-native-reanimated`

**Note:**

- Google Drive backup strategy, email/password auth, and sync conflict policy are not solved by starter selection; they will be defined in upcoming architecture decision steps.
- Premium motion requirement is supported by adding current Expo-compatible animation libraries after scaffold.

## Core Architectural Decisions

### Decision Priority Analysis

**Critical Decisions (Block Implementation):**

- Authentication provider: Firebase Authentication (email/password)
- Local persistence: SQLite
- Backup strategy: Google Drive snapshot + append-only change log
- Conflict policy: LWW for non-financial metadata only; append-only reconciliation for financial events
- Offline mutation policy: allow safe writes offline; block risky writes
- State management: Zustand
- Motion/chart baseline: Reanimated + SVG charting stack

**Important Decisions (Shape Architecture):**

- Data model separation between portfolio projection and immutable transaction ledger
- Safe-vs-risky action classification matrix for offline mode
- Sync protocol with version stamps and deterministic replay ordering
- Audit and change-log normalization for buy/sell/fee lifecycle

**Deferred Decisions (Post-MVP):**

- Advanced notification taxonomy and automation logic
- Extended analytics and deeper chart controls
- Multi-provider pricing fallback strategy beyond primary provider

### Data Architecture

- **Primary local store:** SQLite (Expo `expo-sqlite`, SDK-compatible install path)
- **Data model approach:** ledger-first transaction model + derived portfolio projections
- **Validation strategy:** schema-level constraints + domain-level invariant checks before commit
- **Migration approach:** versioned schema migrations with deterministic upgrade steps
- **Caching strategy:** read-through cache from SQLite for dashboard and asset detail views
- **Cloud backup shape:** periodic full snapshot plus append-only change log in Google Drive

**Version references:**

- Expo SQLite docs: bundled package path for current Expo SDK family
- `expo-sqlite` docs indicate provider/hooks and migration-friendly setup

### Authentication & Security

- **Authentication method:** Firebase Authentication with email/password
- **Authorization pattern:** single-user account scope; all backup/sync artifacts namespaced per user identity
- **Credential handling:** secrets/tokens in secure device storage (`expo-secure-store`)
- **API security strategy:** authenticated sync operations only; reject unauthenticated write/upload attempts
- **Encryption posture:** lightweight approach per product choice; no additional custom E2E encryption layer in MVP

**Version references:**

- `firebase` latest verified via npm: `12.12.0`
- Expo SecureStore docs and SDK package support confirmed

### API & Communication Patterns

- **Primary communication pattern:** mobile client orchestrates market data pull, Google Drive backup sync, and Firebase auth session management
- **Error handling standard:** normalized domain error model with user-facing sync/network states
- **Retry policy:** bounded retries for idempotent read/sync operations; explicit user action for non-idempotent retries
- **Conflict handling:** LWW for non-financial fields; append-only reconciliation for financial events
- **Audit continuity:** append-only change log preserved through sync and restore flows

### Frontend Architecture

- **State management:** Zustand (`5.0.12`) with domain slice pattern
- **Navigation/routing base:** Expo Router tabs starter scaffold
- **Animation foundation:** Reanimated (Expo-compatible install path) for counters, tab transitions, and state transitions
- **Charting baseline:** SVG-based chart stack (`react-native-svg`) with animation orchestration from Reanimated
- **Offline UX policy:** explicit offline banner/status; risky operations blocked offline; safe operations accepted and staged
- **Data freshness UX:** stale labels and sync/pending markers first-class in view model

### Infrastructure & Deployment

- **App foundation:** Expo managed workflow using tabs starter
- **Environment configuration:** separate Firebase/Drive credentials per environment
- **Build pipeline direction:** Expo/EAS-compatible workflow with environment-sealed secrets
- **Monitoring/logging baseline:** structured client logs for sync events, conflict resolutions, and pricing refresh outcomes
- **Scalability stance:** optimized for personal-use reliability and correctness rather than high-concurrency throughput

### Decision Impact Analysis

**Implementation Sequence:**

1. Auth/session + secure credential storage
2. SQLite schema + migration + ledger/projection model
3. Offline policy enforcement (safe/risky action gate)
4. Sync engine (snapshot + change log + hybrid reconciliation)
5. Pricing ingestion + valuation projection updates
6. Zustand slice integration and UI state layer
7. Reanimated + SVG chart integration for premium motion views

**Cross-Component Dependencies:**

- Auth scopes backup/sync identity
- Ledger model drives valuation correctness and audit explainability
- Offline gate rules constrain UI actions and sync queue semantics
- Sync reconciliation affects dashboard freshness indicators and notification triggers
- Motion layer depends on stable, explicit state transitions from store and sync engine

### Quality Gates for Architecture Validation

- Financial correctness gate: deterministic calculation fixtures, no floating-point persistence for financial math
- Sync resilience gate: reorder/duplicate/drop/delay event testing with idempotency invariants
- Conflict safety gate: no silent overwrite for financial entities under ambiguity
- Backup auditability gate: restore drills and log integrity checks
- Semantic consistency gate: one canonical realized/unrealized/combined P/L definition across layers

## Implementation Patterns & Consistency Rules

### Pattern Categories Defined

Critical conflict points identified: 12 areas where AI agents could diverge (naming, schema, sync events, error shapes, offline guards, and data-state semantics).

### Naming Patterns

**Database Naming Conventions:**

- Tables: `snake_case` plural (`portfolio_transactions`, `asset_positions`)
- Columns: `snake_case` (`created_at`, `asset_type`)
- Foreign keys: `<entity>_id` (`portfolio_id`, `transaction_id`)
- Indexes: `idx_<table>_<columns>` (`idx_transactions_portfolio_id_created_at`)

**API Naming Conventions:**

- Resource paths: plural nouns (`/portfolios`, `/transactions`)
- Route params: `:id` style in router, serialized as `id` in payloads
- Query params: `snake_case` externally
- Version prefix: `/v1/...` for sync and backup APIs

**Code Naming Conventions:**

- TypeScript variables/functions: `camelCase`
- React components/types: `PascalCase`
- File names: `kebab-case` for screens/components, `camelCase` for utility modules
- Store slices: `<domain>Slice` (`portfolioSlice`, `syncSlice`)

### Structure Patterns

**Project Organization:**

- Feature-first modules under `src/features/*`
- Shared code under `src/shared/*`
- State under `src/state/*` (Zustand slices + selectors)
- Data layer under `src/data/*` (SQLite repositories, sync adapters, mappers)

**File Structure Patterns:**

- Co-locate tests with source using `*.test.ts` and `*.test.tsx`
- Migrations under `src/data/migrations/*`
- Domain models under `src/domain/*`
- Config wrappers under `src/config/*`

### Format Patterns

**API Response Formats:**

- Success: `{ data, meta }`
- Failure: `{ error: { code, message, details? } }`
- No mixed success/error payloads
- Include `requestId` in `meta` for traceability

**Data Exchange Formats:**

- Date/time: ISO-8601 UTC strings
- Money/quantity: fixed-precision serialized as string (no floating-point persistence)
- Enum fields: uppercase snake-case values (`ASSET_TYPE_STOCK`)
- Nullable fields explicit as `null`

### Communication Patterns

**Event System Patterns:**

- Event naming: `domain.entity.action.v1` (`portfolio.transaction.created.v1`)
- Event payload includes: `eventId`, `portfolioId`, `deviceId`, `occurredAt`, `schemaVersion`, `idempotencyKey`
- Financial events append-only; no destructive overwrite events for ledger entries

**State Management Patterns:**

- Zustand slices by domain; no cross-slice direct mutation
- Derived selectors for calculated totals/P&L; no duplicated formulas in UI
- Async actions centralized in service layer, not directly in view components
- One canonical valuation engine module used by all views

### Process Patterns

**Error Handling Patterns:**

- Domain errors classified as `AUTH`, `SYNC`, `NETWORK`, `VALIDATION`, `DATA_CONFLICT`
- User-facing messages come from centralized error map
- Retryable errors expose retry intent and safe retry conditions

**Loading State Patterns:**

- Per-slice loading states (`prices`, `sync`, `transactions`, `restore`)
- Freshness state separate from loading state
- Offline banner remains persistent while disconnected
- Pending offline-safe writes are visibly marked until synced

### Enforcement Guidelines

**All AI Agents MUST:**

- Use fixed-precision math paths for financial calculations
- Preserve ledger immutability for financial transaction history
- Apply LWW only to non-financial metadata
- Use the canonical event schema for sync/change-log operations
- Use shared selector/formula modules for realized/unrealized/combined P&L

**Pattern Enforcement:**

- PR checks validate naming and file structure conventions
- Contract tests validate event payload schema and error format
- Golden tests validate financial calculations
- Architecture deviations are logged as ADR updates before merge

### Pattern Examples

**Good Examples:**

- `portfolio_transactions.created_at` (database naming consistency)
- Event `portfolio.transaction.sold.v1` with immutable financial payload
- UI reads `selectPortfolioTotals()` instead of recomputing inline

**Anti-Patterns:**

- Recomputing P/L differently in each screen
- Writing floating-point numbers directly to persisted transaction values
- Overwriting financial ledger rows during conflict resolution
- Collapsing loading/freshness/offline state into one boolean flag

## Project Structure & Boundaries

### Complete Project Directory Structure

```text
portfolio-tracker/
├── README.md
├── package.json
├── app.json
├── babel.config.js
├── tsconfig.json
├── eslint.config.js
├── .gitignore
├── .env.example
├── .env.development
├── .env.production
├── eas.json
├── metro.config.js
├── assets/
│   ├── images/
│   ├── icons/
│   └── fonts/
├── docs/
│   ├── architecture/
│   │   ├── adrs/
│   │   ├── traceability-matrix.md
│   │   └── data-contracts/
│   └── api/
├── app/
│   ├── _layout.tsx
│   ├── (tabs)/
│   │   ├── _layout.tsx
│   │   ├── dashboard.tsx
│   │   ├── assets.tsx
│   │   ├── transactions.tsx
│   │   ├── history.tsx
│   │   └── settings.tsx
│   ├── auth/
│   │   ├── login.tsx
│   │   ├── register.tsx
│   │   └── forgot-password.tsx
│   ├── portfolio/
│   │   ├── [assetId].tsx
│   │   └── allocation.tsx
│   ├── sync/
│   │   └── status.tsx
│   └── modals/
│       ├── add-buy.tsx
│       ├── add-sell.tsx
│       └── edit-transaction.tsx
├── src/
│   ├── app/
│   │   └── use-cases/
│   ├── domain/
│   │   ├── portfolio/
│   │   │   ├── entities/
│   │   │   ├── value-objects/
│   │   │   ├── services/
│   │   │   └── rules/
│   │   ├── transactions/
│   │   │   ├── entities/
│   │   │   ├── events/
│   │   │   └── services/
│   │   ├── valuation/
│   │   │   ├── calculators/
│   │   │   ├── formulas/
│   │   │   └── selectors/
│   │   └── sync/
│   │       ├── policies/
│   │       ├── reconciliation/
│   │       └── classifiers/
│   ├── data/
│   │   ├── local/
│   │   │   └── sqlite/
│   │   │       ├── db.ts
│   │   │       ├── repositories/
│   │   │       ├── migrations/
│   │   │       └── schema/
│   │   ├── remote/
│   │   │   ├── firebase/
│   │   │   │   ├── authClient.ts
│   │   │   │   └── session.ts
│   │   │   ├── google-drive/
│   │   │   │   ├── driveClient.ts
│   │   │   │   ├── snapshotStore.ts
│   │   │   │   └── changelogStore.ts
│   │   │   └── market-data/
│   │   │       ├── priceClient.ts
│   │   │       └── normalization.ts
│   │   ├── sync-engine/
│   │   ├── mappers/
│   │   └── contracts/
│   ├── state/
│   │   ├── store.ts
│   │   ├── slices/
│   │   │   ├── authSlice.ts
│   │   │   ├── portfolioSlice.ts
│   │   │   ├── transactionSlice.ts
│   │   │   ├── pricingSlice.ts
│   │   │   ├── syncSlice.ts
│   │   │   └── uiSlice.ts
│   │   └── selectors/
│   ├── features/
│   │   ├── dashboard/
│   │   ├── allocation/
│   │   ├── assets/
│   │   ├── transactions/
│   │   ├── history/
│   │   ├── sync-status/
│   │   └── notifications/
│   ├── shared/
│   │   ├── components/
│   │   │   ├── charts/
│   │   │   ├── motion/
│   │   │   ├── forms/
│   │   │   └── feedback/
│   │   ├── hooks/
│   │   ├── utils/
│   │   ├── constants/
│   │   ├── errors/
│   │   └── formatting/
│   ├── ux-contracts/
│   │   ├── trust-states.ts
│   │   ├── motion-tokens.ts
│   │   └── chart-interaction-rules.ts
│   ├── config/
│   │   ├── env.ts
│   │   ├── firebase.ts
│   │   ├── drive.ts
│   │   └── featureFlags.ts
│   ├── notifications/
│   │   ├── channels.ts
│   │   ├── milestones.ts
│   │   └── dispatcher.ts
│   └── telemetry/
│       ├── logger.ts
│       └── syncEvents.ts
├── tests/
│   ├── unit/
│   │   ├── domain/
│   │   ├── valuation/
│   │   ├── sync/
│   │   └── state/
│   ├── integration/
│   │   ├── sqlite/
│   │   ├── sync/
│   │   ├── auth/
│   │   └── pricing/
│   ├── contract/
│   │   ├── events/
│   │   ├── api-format/
│   │   └── error-shapes/
│   ├── e2e/
│   │   ├── offline-online.spec.ts
│   │   ├── buy-sell-flow.spec.ts
│   │   ├── restore-device.spec.ts
│   │   └── stale-data-indicator.spec.ts
│   └── fixtures/
│       ├── valuation/
│       ├── sync-chaos/
│       └── migrations/
└── scripts/
  ├── validate-architecture.mjs
  ├── run-migrations.mjs
  └── seed-dev-data.mjs
```

### Architectural Boundaries

**API Boundaries:**

- Firebase Auth boundary: auth/session only
- Market data boundary: pricing fetch and normalization only
- Google Drive boundary: snapshot/changelog upload/download only

**Component Boundaries:**

- Route files in `app/` remain thin and navigation-focused
- Feature behavior, hooks, and view models live in `src/features/`
- Shared visual primitives and motion components live in `src/shared/components/`

**Service Boundaries:**

- Domain rules in `src/domain/`
- External IO in `src/data/remote/` adapters
- Local persistence in `src/data/local/`
- Sync orchestration in `src/data/sync-engine/`
- No feature module calls provider SDKs directly

**Data Boundaries:**

- Source of truth: SQLite ledger + projections
- Sync layer transfers snapshot and changelog artifacts
- External DTOs mapped into internal canonical models at adapter boundaries

### Requirements to Structure Mapping

**Feature Mapping:**

- Portfolio overview and allocation → `app/(tabs)/dashboard.tsx`, `src/features/dashboard`, `src/features/allocation`
- Buy/sell lifecycle and auditability → `app/modals/*`, `src/features/transactions`, `src/domain/transactions`, `src/data/local/sqlite/repositories`
- Live pricing and stale markers → `src/features/assets`, `src/data/remote/market-data`, `src/state/pricingSlice`
- Sync/restore and offline policy → `src/domain/sync`, `src/data/sync-engine`, `src/data/remote/google-drive`, `src/state/syncSlice`, `app/sync/status.tsx`
- Notifications and milestones → `src/notifications/*`, `src/features/notifications`

**Cross-Cutting Concerns:**

- Precision calculations → `src/domain/valuation/*`
- Hybrid conflict policy enforcement → `src/domain/sync/policies/*`
- Trust-state UX consistency → `src/ux-contracts/trust-states.ts`
- Motion consistency and reduced-motion behavior → `src/ux-contracts/motion-tokens.ts`
- Documentation traceability → `docs/architecture/traceability-matrix.md`

### Integration Points

**Internal Communication:**

- UI invokes Zustand actions/selectors
- Zustand slices call application use-cases
- Use-cases call domain services and repository/adapters
- Domain events feed sync and notifications modules

**External Integrations:**

- Firebase authentication adapter
- Google Drive snapshot/changelog adapter
- Market pricing adapter

**Data Flow:**

- User action creates immutable financial transaction event
- SQLite persists events and updates read models
- Selectors derive totals and P/L for views
- Sync engine exports/imports snapshot + changelog and reconciles per policy

### File Organization Patterns

**Configuration Files:**

- Environment/provider config in `src/config`
- No feature reads environment variables directly

**Source Organization:**

- Feature-first UI organization
- Domain-centered rules and valuation logic
- Adapters isolate provider-specific schemas

**Test Organization:**

- Unit tests for formulas and domain rules
- Integration tests for adapters and persistence
- Contract tests for event, API, and error shape consistency
- E2E tests for trust-critical flows

**Asset Organization:**

- Static assets in `assets/`
- Chart and motion primitives in `src/shared/components/charts` and `src/shared/components/motion`

### Development Workflow Integration

**Development Server Structure:**

- Expo Router handles route composition
- Zustand store initializes application state
- SQLite bootstraps before feature usage

**Build Process Structure:**

- Environment-specific config loaded via `src/config/env.ts`
- Architecture validation script checks boundaries and naming conventions before merge

**Deployment Structure:**

- EAS profiles per environment
- Secrets injected by environment
- Migration and restore checks run before release candidates

## Architecture Validation Results

### Coherence Validation ✅

**Decision Compatibility:**

- Stack decisions are compatible: Expo, React Native, Zustand, SQLite, Firebase Auth, and Google Drive backup strategy.
- Hybrid conflict policy is coherent with financial-domain constraints (LWW limited to non-financial metadata).
- Offline policy and sync strategy align with trust-first product requirements.

**Pattern Consistency:**

- Naming, format, structure, communication, and process patterns are internally consistent.
- Fixed-precision and immutable-ledger rules align with valuation and audit goals.
- Error, freshness, and offline patterns support both UX and implementation consistency.

**Structure Alignment:**

- Directory structure supports all selected architectural decisions.
- Boundaries between domain, data, state, features, and shared modules are explicit.
- Use-case and adapter boundaries reduce long-term drift.

### Requirements Coverage Validation ✅

**Feature Coverage:**

- Core flows covered: portfolio view, buy/sell lifecycle, valuation, sync/restore, offline handling, notifications.
- Cross-cutting concerns covered: precision, auditability, stale-state visibility, conflict handling.

**Functional Requirements Coverage:**

- FR categories are mapped to concrete modules and boundaries.
- Allocation pie chart, realized/unrealized P/L, and offline sell pending-sync semantics are architecturally supported.

**Non-Functional Requirements Coverage:**

- Performance targets supported by cache-first and bounded refresh architecture.
- Reliability supported by snapshot + changelog sync and explicit sync states.
- Security scope aligned with selected constraints (auth/session isolation).
- Accessibility and motion readability constraints reflected in UX contract modules.

### Implementation Readiness Validation ✅

**Decision Completeness:**

- Critical decisions documented with version verification references.
- Rationale and impact analysis present.

**Structure Completeness:**

- Concrete project tree and integration points are defined.
- Test strategy spans unit, integration, contract, and end-to-end trust-critical flows.

**Pattern Completeness:**

- Core conflict points have enforceable patterns.
- AI-agent consistency rules are explicit and actionable.

### Gap Analysis Results

**Critical Gaps:**

- None blocking implementation.

**Important Gaps (Recommended before coding):**

- Add an explicit offline operation safety matrix artifact (`safe`, `guarded`, `blocked`).
- Add canonical sync event schema with required fields and examples.
- Add canonical valuation specification for realized, unrealized, and combined P/L definitions.

**Nice-to-Have Gaps:**

- Add ADR template with required front matter.
- Add PR checklist for architecture-boundary compliance.
- Add sync restore recovery runbook.

### Validation Issues Addressed

- Conflict-policy ambiguity resolved: LWW only for non-financial metadata; financial records use append-only reconciliation.
- Structural ambiguity reduced by adding use-case layer, anti-corruption adapter boundaries, and trust/motion UX contracts.

### Architecture Completeness Checklist

**✅ Requirements Analysis**

- [x] Project context analyzed
- [x] Scale and constraints assessed
- [x] Cross-cutting concerns mapped

**✅ Architectural Decisions**

- [x] Critical decisions documented
- [x] Stack and integration paths defined
- [x] Sync, conflict, and offline strategy defined

**✅ Implementation Patterns**

- [x] Naming and format conventions defined
- [x] Communication and process patterns specified
- [x] Enforcement guidance included

**✅ Project Structure**

- [x] Complete project tree provided
- [x] Boundaries and integration points defined
- [x] Requirement-to-structure mapping documented

### Architecture Readiness Assessment

**Overall Status:** READY FOR IMPLEMENTATION

**Confidence Level:** HIGH

**Key Strengths:**

- Trust-centric financial correctness model
- Clear sync, offline, and reconciliation architecture
- Strong anti-drift patterns for multi-agent implementation

**Areas for Future Enhancement:**

- Richer notification automation
- Multi-provider pricing fallback
- Deeper analytics architecture after MVP stabilization

### Implementation Handoff

**AI Agent Guidelines:**

- Follow documented boundaries and naming/format contracts exactly.
- Treat financial events as immutable ledger operations.
- Use canonical valuation and selector paths only.
- Apply LWW only where explicitly allowed.

**First Implementation Priority:**

- Initialize starter and foundation:
  - `npx create-expo-app@latest portfolio-tracker --template tabs`
- Scaffold data, auth, and sync boundaries before feature UI expansion.