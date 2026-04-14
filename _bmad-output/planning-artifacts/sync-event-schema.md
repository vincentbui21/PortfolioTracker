# Sync Event Schema

**Project:** PortfolioTracker  
**Date:** 2026-04-15

## Purpose

Define the canonical sync event contract used across offline queueing, reconnect dispatch, telemetry, and status UI.

## Required Fields

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| eventId | string (UUID) | yes | Unique identifier for the event instance |
| portfolioId | string | yes | Portfolio scope identifier |
| deviceId | string | yes | Originating device identifier |
| occurredAt | string (ISO-8601 UTC) | yes | Event timestamp |
| schemaVersion | string | yes | Event schema version (for example `1.0.0`) |
| idempotencyKey | string | yes | Key used to deduplicate retries |
| eventType | string | yes | Canonical event name |
| status | string | yes | `pending`, `syncing`, `success`, or `failed` |
| payload | object | yes | Event-specific body |
| error | object or null | no | Error envelope when status is `failed` |

## Event Naming Convention

Use: `domain.entity.action.v1`

Examples:
- `portfolio.transaction.create.v1`
- `portfolio.transaction.sell.v1`
- `sync.dispatch.status.v1`

## Error Envelope

```json
{
  "code": "SYNC_TIMEOUT",
  "message": "Dispatch timed out",
  "retryable": true,
  "details": {
    "attempt": 2
  }
}
```

## Example Events

### Pending

```json
{
  "eventId": "3f3d4f3b-4afb-4e3a-bb8d-2fb8e84ef001",
  "portfolioId": "pf-001",
  "deviceId": "android-01",
  "occurredAt": "2026-04-15T08:10:11Z",
  "schemaVersion": "1.0.0",
  "idempotencyKey": "tx-create-1744704611",
  "eventType": "portfolio.transaction.create.v1",
  "status": "pending",
  "payload": {
    "transactionId": "tx-1001",
    "assetType": "ASSET_TYPE_STOCK"
  },
  "error": null
}
```

### Success

```json
{
  "eventId": "3f3d4f3b-4afb-4e3a-bb8d-2fb8e84ef001",
  "portfolioId": "pf-001",
  "deviceId": "android-01",
  "occurredAt": "2026-04-15T08:10:21Z",
  "schemaVersion": "1.0.0",
  "idempotencyKey": "tx-create-1744704611",
  "eventType": "sync.dispatch.status.v1",
  "status": "success",
  "payload": {
    "sourceEventId": "3f3d4f3b-4afb-4e3a-bb8d-2fb8e84ef001"
  },
  "error": null
}
```

### Failed

```json
{
  "eventId": "5a9c3f74-44e7-4010-94a3-2ff219d4ab90",
  "portfolioId": "pf-001",
  "deviceId": "android-01",
  "occurredAt": "2026-04-15T08:15:21Z",
  "schemaVersion": "1.0.0",
  "idempotencyKey": "tx-sell-1744704921",
  "eventType": "portfolio.transaction.sell.v1",
  "status": "failed",
  "payload": {
    "transactionId": "tx-2007"
  },
  "error": {
    "code": "SYNC_TIMEOUT",
    "message": "Dispatch timed out",
    "retryable": true,
    "details": {
      "attempt": 3
    }
  }
}
```

## Versioning Rules

1. Backward-compatible additions: bump minor version.
2. Breaking field changes: bump major version.
3. Consumers must reject unsupported major versions explicitly.

## Ownership

- Architecture: schema governance.
- Developer: producer/consumer implementation.
- QA: contract validation tests.
