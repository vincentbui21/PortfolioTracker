"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const google_drive_backup_1 = require("./google-drive-backup");
const sync_event_contract_1 = require("../sync-event-contract");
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
function createMemoryStorage() {
    const data = new Map();
    return {
        async getItem(key) {
            return data.get(key) ?? null;
        },
        async setItem(key, value) {
            data.set(key, value);
        }
    };
}
async function run() {
    const storage = createMemoryStorage();
    const accountId = "primary-account";
    const eventType = (0, sync_event_contract_1.buildCanonicalSyncEventType)("sync", "dispatch", "status");
    await (0, google_drive_backup_1.writeGoogleDriveSnapshotArtifact)({
        accountId,
        storage,
        snapshot: {
            accountId,
            capturedAt: "2026-04-15T00:00:00.000Z",
            portfolioName: "Personal Portfolio",
            lastUpdatedAt: "2026-04-15T00:00:00.000Z",
            pendingSyncCount: 2,
            transactionsCount: 4,
            sellTransactionsCount: 1,
            guardedQueueCount: 1,
            auditRecordsCount: 9,
            data: {
                holdings: ["AAPL", "VTI"],
                pendingSyncCount: 2
            }
        }
    });
    const states = ["pending", "syncing", "success", "failed"];
    for (const status of states) {
        await (0, google_drive_backup_1.appendGoogleDriveChangeLog)({
            accountId,
            storage,
            event: (0, sync_event_contract_1.createCanonicalSyncEvent)({
                portfolioId: accountId,
                deviceId: "android-01",
                eventType,
                status,
                idempotencyKey: `operation-1-${status}`,
                payload: {
                    operationId: "operation-1",
                    operationKind: "buy",
                    status
                },
                error: status === "failed"
                    ? {
                        code: "SYNC_DISPATCH_FAILED",
                        message: "Dispatch failed",
                        retryable: true
                    }
                    : null
            })
        });
    }
    const backup = await (0, google_drive_backup_1.readGoogleDriveBackup)({ accountId, storage });
    expect(backup !== null, "Backup should be available after snapshot and log writes.");
    expectEqual(backup?.snapshot.portfolioName, "Personal Portfolio", "Snapshot should persist to Google Drive backup storage.");
    await (0, google_drive_backup_1.writeGoogleDriveSnapshotArtifact)({
        accountId,
        storage,
        snapshot: {
            accountId,
            capturedAt: "2026-04-16T00:00:00.000Z",
            portfolioName: "Empty bootstrap",
            lastUpdatedAt: "2026-04-16T00:00:00.000Z",
            pendingSyncCount: 0,
            transactionsCount: 0,
            sellTransactionsCount: 0,
            guardedQueueCount: 0,
            auditRecordsCount: 0,
            data: {
                holdings: [],
                transactions: [],
                sellTransactions: [],
                guardedOfflineQueue: [],
                auditRecords: []
            }
        }
    });
    const preservedBackup = await (0, google_drive_backup_1.readGoogleDriveBackup)({ accountId, storage });
    expectEqual(preservedBackup?.snapshot.portfolioName, "Personal Portfolio", "Empty bootstrap snapshot should not overwrite richer cloud data.");
    expectEqual(preservedBackup?.snapshot.transactionsCount, 4, "Existing transaction metadata should be preserved when the incoming snapshot is empty.");
    await (0, google_drive_backup_1.writeGoogleDriveSnapshotArtifact)({
        accountId: "metadata-healing",
        storage,
        snapshot: {
            accountId: "metadata-healing",
            capturedAt: "2026-04-16T00:00:00.000Z",
            portfolioName: "Metadata drift",
            lastUpdatedAt: "2026-04-16T00:00:00.000Z",
            pendingSyncCount: 0,
            transactionsCount: 0,
            sellTransactionsCount: 0,
            guardedQueueCount: 0,
            auditRecordsCount: 0,
            data: {
                transactions: [{ id: "buy-1" }, { id: "buy-2" }],
                auditRecords: [{ id: "audit-1" }]
            }
        }
    });
    const repairedBackup = await (0, google_drive_backup_1.readGoogleDriveBackup)({ accountId: "metadata-healing", storage });
    expectEqual(repairedBackup?.snapshot.transactionsCount, 2, "Stored backup should heal stale transaction metadata using the snapshot payload.");
    expectEqual(repairedBackup?.snapshot.auditRecordsCount, 1, "Stored backup should heal stale audit metadata using the snapshot payload.");
    expectEqual(backup?.changeLog.length, 4, "Append-only change log should store all lifecycle updates.");
    expectEqual(backup?.changeLog[0].status, "pending", "Change log should preserve append order.");
    expectEqual(backup?.changeLog[3].status, "failed", "Change log should include failed status events.");
    for (let index = 0; index < 10; index += 1) {
        await (0, google_drive_backup_1.appendGoogleDriveChangeLog)({
            accountId,
            storage,
            maxEntries: 5,
            event: (0, sync_event_contract_1.createCanonicalSyncEvent)({
                portfolioId: accountId,
                deviceId: "android-01",
                eventType,
                status: "pending",
                idempotencyKey: `deterministic-${index}`,
                payload: {
                    operationId: `operation-${index}`,
                    operationKind: "sell",
                    status: "pending"
                }
            })
        });
    }
    const cappedBackup = await (0, google_drive_backup_1.readGoogleDriveBackup)({ accountId, storage });
    expect(cappedBackup !== null, "Backup should still be readable after capped writes.");
    expectEqual(cappedBackup?.changeLog.length, 5, "Change log retention should be deterministic and capped.");
    expectEqual(cappedBackup?.changeLog[0].idempotencyKey, "deterministic-5", "Oldest entries should be trimmed first.");
    expectEqual(cappedBackup?.changeLog[4].idempotencyKey, "deterministic-9", "Newest entry should remain after trimming.");
}
void run();
