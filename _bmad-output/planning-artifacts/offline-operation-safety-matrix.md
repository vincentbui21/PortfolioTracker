# Offline Operation Safety Matrix

**Project:** PortfolioTracker  
**Date:** 2026-04-15

## Purpose

Define which user actions are safe, guarded, or blocked while offline, and specify required UX feedback and sync behavior.

## Classification Rules

- `safe`: can execute offline and be queued for sync.
- `guarded`: can execute offline only after explicit user acknowledgment.
- `blocked`: cannot execute offline; must wait for connectivity.

## Action Matrix

| Action | Class | Offline Behavior | UX Feedback | Sync Queue Behavior |
| --- | --- | --- | --- | --- |
| View dashboard and asset data | safe | Read from cache only | Trust strip shows offline + freshness state | No queue entry |
| Create buy transaction | safe | Persist locally with pending status | Inline success + pending-sync badge | Enqueue `transaction.create` |
| Create sell transaction | safe | Persist locally with pending status | Inline success + pending-sync badge | Enqueue `transaction.sell` |
| Edit existing transaction metadata | guarded | Allow only after warning confirmation | Warning modal with risk explanation | Enqueue `transaction.update` |
| Delete existing transaction | guarded | Allow only after warning confirmation | Warning modal with audit reminder | Enqueue `transaction.delete` |
| Trigger live pricing refresh | blocked | Do not execute | Show offline message + retry affordance | No queue entry |
| Restore from cloud backup | blocked | Do not execute | Show reconnect requirement | No queue entry |
| Resolve sync conflicts | blocked | Do not execute | Show reconnect requirement | No queue entry |
| Change notification permissions | guarded | Local preference update allowed; OS call may defer | Show local-only pending state if OS sync unavailable | Optional `preferences.update` queue |

## Guarded Action UX Contract

For all `guarded` actions, the app must:

1. Show a confirmation message explaining offline risk.
2. Preserve before/after details in audit metadata.
3. Mark result as pending until sync success.

## Retry and Failure Contract

- Pending items use status transitions: `pending -> syncing -> success|failed`.
- Failed queued operations remain visible with actionable retry.
- Successful operations never regress to pending.

## Ownership

- Product owner: behavior policy.
- Developer: queue and state implementation.
- UX: warning language and status visibility.
