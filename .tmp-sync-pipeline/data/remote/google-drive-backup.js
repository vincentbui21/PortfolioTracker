"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readGoogleDriveBackup = readGoogleDriveBackup;
exports.writeGoogleDriveSnapshotArtifact = writeGoogleDriveSnapshotArtifact;
exports.appendGoogleDriveChangeLog = appendGoogleDriveChangeLog;
const GOOGLE_DRIVE_BACKUP_NAMESPACE = "google-drive-backup";
const defaultStorage = {
    getItem: async (key) => {
        const module = await Promise.resolve().then(() => require("@react-native-async-storage/async-storage"));
        return module.default.getItem(key);
    },
    setItem: async (key, value) => {
        const module = await Promise.resolve().then(() => require("@react-native-async-storage/async-storage"));
        await module.default.setItem(key, value);
    }
};
function normalizeAccountId(value) {
    return value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
}
function getGoogleDriveBackupKey(accountId) {
    return `${GOOGLE_DRIVE_BACKUP_NAMESPACE}:${normalizeAccountId(accountId)}:artifact`;
}
function getArrayLength(value) {
    return Array.isArray(value) ? value.length : 0;
}
function hasMeaningfulHoldings(value) {
    if (!Array.isArray(value)) {
        return false;
    }
    return value.some((holding) => {
        if (!holding || typeof holding !== "object") {
            return false;
        }
        const candidate = holding;
        return Number(candidate.shares ?? 0) > 0 || Number(candidate.costBasis ?? 0) > 0 || Number(candidate.price ?? 0) > 0;
    });
}
function toSafeCount(value) {
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue) || numericValue < 0) {
        return 0;
    }
    return Math.floor(numericValue);
}
function normalizeSnapshotArtifact(snapshot) {
    const data = (snapshot.data && typeof snapshot.data === "object" ? snapshot.data : {});
    return {
        ...snapshot,
        data,
        pendingSyncCount: Math.max(toSafeCount(snapshot.pendingSyncCount), toSafeCount(data.pendingSyncCount)),
        transactionsCount: Math.max(toSafeCount(snapshot.transactionsCount), getArrayLength(data.transactions)),
        sellTransactionsCount: Math.max(toSafeCount(snapshot.sellTransactionsCount), getArrayLength(data.sellTransactions)),
        guardedQueueCount: Math.max(toSafeCount(snapshot.guardedQueueCount), getArrayLength(data.guardedOfflineQueue)),
        auditRecordsCount: Math.max(toSafeCount(snapshot.auditRecordsCount), getArrayLength(data.auditRecords))
    };
}
function getSnapshotRichness(snapshot) {
    const data = snapshot.data ?? {};
    return (Math.max(snapshot.transactionsCount, getArrayLength(data.transactions)) +
        Math.max(snapshot.sellTransactionsCount, getArrayLength(data.sellTransactions)) +
        Math.max(snapshot.guardedQueueCount, getArrayLength(data.guardedOfflineQueue)) +
        Math.max(snapshot.auditRecordsCount, getArrayLength(data.auditRecords)) +
        Math.max(snapshot.pendingSyncCount, 0) +
        (hasMeaningfulHoldings(data.holdings) ? 1 : 0));
}
async function readGoogleDriveBackup({ accountId, storage = defaultStorage }) {
    const serialized = await storage.getItem(getGoogleDriveBackupKey(accountId));
    if (!serialized) {
        return null;
    }
    try {
        const parsed = JSON.parse(serialized);
        if (!parsed.snapshot || !Array.isArray(parsed.changeLog)) {
            return null;
        }
        return {
            snapshot: normalizeSnapshotArtifact(parsed.snapshot),
            changeLog: parsed.changeLog,
            updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString()
        };
    }
    catch {
        return null;
    }
}
async function writeGoogleDriveSnapshotArtifact({ accountId, snapshot, storage = defaultStorage }) {
    const existing = await readGoogleDriveBackup({ accountId, storage });
    const incomingSnapshot = normalizeSnapshotArtifact(snapshot);
    const existingRichness = existing ? getSnapshotRichness(existing.snapshot) : 0;
    const incomingRichness = getSnapshotRichness(incomingSnapshot);
    const snapshotToPersist = existing && existingRichness > incomingRichness && incomingRichness === 0
        ? existing.snapshot
        : incomingSnapshot;
    const payload = {
        snapshot: snapshotToPersist,
        changeLog: existing?.changeLog ?? [],
        updatedAt: new Date().toISOString()
    };
    await storage.setItem(getGoogleDriveBackupKey(accountId), JSON.stringify(payload));
    return payload;
}
async function appendGoogleDriveChangeLog({ accountId, event, storage = defaultStorage, maxEntries = 500 }) {
    const existing = await readGoogleDriveBackup({ accountId, storage });
    const snapshot = normalizeSnapshotArtifact(existing?.snapshot ?? {
        accountId,
        capturedAt: new Date().toISOString(),
        portfolioName: "Unknown portfolio",
        lastUpdatedAt: null,
        pendingSyncCount: 0,
        transactionsCount: 0,
        sellTransactionsCount: 0,
        guardedQueueCount: 0,
        auditRecordsCount: 0,
        data: {}
    });
    const nextChangeLog = [...(existing?.changeLog ?? []), event].slice(-maxEntries);
    const payload = {
        snapshot,
        changeLog: nextChangeLog,
        updatedAt: new Date().toISOString()
    };
    await storage.setItem(getGoogleDriveBackupKey(accountId), JSON.stringify(payload));
    return payload;
}
