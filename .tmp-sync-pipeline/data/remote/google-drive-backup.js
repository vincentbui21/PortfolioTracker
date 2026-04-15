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
            snapshot: parsed.snapshot,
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
    const payload = {
        snapshot,
        changeLog: existing?.changeLog ?? [],
        updatedAt: new Date().toISOString()
    };
    await storage.setItem(getGoogleDriveBackupKey(accountId), JSON.stringify(payload));
    return payload;
}
async function appendGoogleDriveChangeLog({ accountId, event, storage = defaultStorage, maxEntries = 500 }) {
    const existing = await readGoogleDriveBackup({ accountId, storage });
    const snapshot = existing?.snapshot ?? {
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
    };
    const nextChangeLog = [...(existing?.changeLog ?? []), event].slice(-maxEntries);
    const payload = {
        snapshot,
        changeLog: nextChangeLog,
        updatedAt: new Date().toISOString()
    };
    await storage.setItem(getGoogleDriveBackupKey(accountId), JSON.stringify(payload));
    return payload;
}
