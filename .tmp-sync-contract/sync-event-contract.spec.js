"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const sync_event_contract_1 = require("./sync-event-contract");
function expect(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}
function expectEqual(actual, expected, message) {
    if (actual !== expected) {
        throw new Error(`${message} (expected ${String(expected)}, got ${String(actual)})`);
    }
}
function expectDeepEqual(actual, expected, message) {
    const serializedActual = JSON.stringify(actual);
    const serializedExpected = JSON.stringify(expected);
    if (serializedActual !== serializedExpected) {
        throw new Error(`${message} (expected ${serializedExpected}, got ${serializedActual})`);
    }
}
const tests = [
    {
        name: "producer emits canonical fields and naming convention",
        run: () => {
            const event = (0, sync_event_contract_1.createCanonicalSyncEvent)({
                portfolioId: "pf-001",
                deviceId: "android-01",
                eventType: (0, sync_event_contract_1.buildCanonicalSyncEventType)("portfolio", "transaction", "create"),
                payload: { transactionId: "tx-1001" }
            });
            expectEqual(event.schemaVersion, sync_event_contract_1.CANONICAL_SYNC_EVENT_SCHEMA_VERSION, "Default schema version should be canonical");
            expectEqual(event.status, "pending", "Default status should be pending");
            expect(!!event.eventId, "eventId should be populated");
            expect(!!event.idempotencyKey, "idempotencyKey should be populated");
            expectEqual(event.eventType, "portfolio.transaction.create.v1", "Event type should follow canonical convention");
            const validation = (0, sync_event_contract_1.validateCanonicalSyncEvent)(event);
            expect(validation.valid, `Expected valid canonical event, got ${validation.issues.join(", ")}`);
        }
    },
    {
        name: "consumer rejects missing required metadata",
        run: () => {
            const invalid = {
                portfolioId: "pf-001",
                deviceId: "android-01",
                schemaVersion: "1.0.0",
                idempotencyKey: "idem-1",
                eventType: "portfolio.transaction.create.v1",
                status: "pending",
                payload: { transactionId: "tx-1001" }
            };
            const validation = (0, sync_event_contract_1.validateCanonicalSyncEvent)(invalid);
            expect(!validation.valid, "Missing eventId should fail validation");
            expect(validation.issues.some((issue) => issue.includes("eventId is required")), "Missing eventId should be reported");
        }
    },
    {
        name: "major-version compatibility accepts v1 and rejects v2",
        run: () => {
            expect((0, sync_event_contract_1.isSupportedSyncSchemaVersion)("1.0.0"), "Major version 1 should be supported");
            expect((0, sync_event_contract_1.isSupportedSyncSchemaVersion)("1.9.7"), "Minor and patch changes within major 1 should be supported");
            expect(!(0, sync_event_contract_1.isSupportedSyncSchemaVersion)("2.0.0"), "Major version 2 should be rejected");
        }
    },
    {
        name: "failed events may carry optional error envelope",
        run: () => {
            const failed = (0, sync_event_contract_1.createCanonicalSyncEvent)({
                portfolioId: "pf-001",
                deviceId: "android-01",
                eventType: (0, sync_event_contract_1.buildCanonicalSyncEventType)("sync", "dispatch", "status"),
                status: "failed",
                payload: { sourceEventId: "evt-1" },
                error: {
                    code: "SYNC_TIMEOUT",
                    message: "Dispatch timed out",
                    retryable: true,
                    details: { attempt: 3 }
                }
            });
            const validation = (0, sync_event_contract_1.validateCanonicalSyncEvent)(failed);
            expect(validation.valid, `Expected failed event with error envelope to validate, got ${validation.issues.join(", ")}`);
            expectEqual(failed.status, "failed", "Status should remain failed");
            expectDeepEqual(failed.error?.details, { attempt: 3 }, "Error details should be preserved");
        }
    },
    {
        name: "idempotent retries reuse the same idempotency key",
        run: () => {
            const original = (0, sync_event_contract_1.createCanonicalSyncEvent)({
                portfolioId: "pf-001",
                deviceId: "android-01",
                eventType: (0, sync_event_contract_1.buildCanonicalSyncEventType)("portfolio", "transaction", "sell"),
                payload: { transactionId: "tx-2007" },
                idempotencyKey: "retry-key-1"
            });
            const retried = (0, sync_event_contract_1.retryCanonicalSyncEvent)(original, "syncing");
            expectEqual(retried.eventId, original.eventId, "Retry should preserve eventId");
            expectEqual(retried.idempotencyKey, original.idempotencyKey, "Retry should preserve idempotency key");
            expectEqual(retried.status, "syncing", "Retry should update status");
            const seen = new Set([original.idempotencyKey]);
            const consumerResult = (0, sync_event_contract_1.consumeCanonicalSyncEvent)(retried, seen);
            expect(consumerResult.accepted, "Consumer should accept a valid retried event");
            expect(consumerResult.duplicate, "Consumer should detect the retry as a duplicate by idempotency key");
        }
    },
    {
        name: "status lifecycle rejects unexpected error envelopes on active events",
        run: () => {
            const event = (0, sync_event_contract_1.createCanonicalSyncEvent)({
                portfolioId: "pf-001",
                deviceId: "android-01",
                eventType: (0, sync_event_contract_1.buildCanonicalSyncEventType)("sync", "dispatch", "status"),
                status: "pending",
                payload: { sourceEventId: "evt-2" },
                error: {
                    code: "NOT_ALLOWED",
                    message: "Should not be present",
                    retryable: false
                }
            });
            const validation = (0, sync_event_contract_1.validateCanonicalSyncEvent)(event);
            expect(!validation.valid, "Pending event with error envelope should fail validation");
            expect(validation.issues.some((issue) => issue.includes("error is only allowed when status is failed")), "Error envelope restriction should be enforced");
        }
    }
];
for (const testCase of tests) {
    testCase.run();
}
