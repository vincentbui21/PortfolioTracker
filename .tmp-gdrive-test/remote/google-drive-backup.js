"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.readGoogleDriveBackup = readGoogleDriveBackup;
exports.writeGoogleDriveSnapshotArtifact = writeGoogleDriveSnapshotArtifact;
exports.appendGoogleDriveChangeLog = appendGoogleDriveChangeLog;
const GOOGLE_DRIVE_BACKUP_NAMESPACE = "google-drive-backup";
const defaultStorage = {
    getItem: async (key) => {
        const module = await Promise.resolve().then(() => __importStar(require("@react-native-async-storage/async-storage")));
        return module.default.getItem(key);
    },
    setItem: async (key, value) => {
        const module = await Promise.resolve().then(() => __importStar(require("@react-native-async-storage/async-storage")));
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
    const existingRichness = existing ? getSnapshotRichness(existing.snapshot) : 0;
    const incomingRichness = getSnapshotRichness(snapshot);
    const snapshotToPersist = existing && existingRichness > incomingRichness && incomingRichness === 0
        ? existing.snapshot
        : snapshot;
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
