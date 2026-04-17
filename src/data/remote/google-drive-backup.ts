import type { CanonicalSyncEvent } from "../sync-event-contract";

const GOOGLE_DRIVE_BACKUP_NAMESPACE = "google-drive-backup";

export type SyncBackupSnapshotArtifact = {
	accountId: string;
	capturedAt: string;
	portfolioName: string;
	lastUpdatedAt: string | null;
	pendingSyncCount: number;
	transactionsCount: number;
	sellTransactionsCount: number;
	guardedQueueCount: number;
	auditRecordsCount: number;
	data: Record<string, unknown>;
};

export type GoogleDriveStoredBackup = {
	snapshot: SyncBackupSnapshotArtifact;
	changeLog: CanonicalSyncEvent[];
	updatedAt: string;
};

export type GoogleDriveBackupStorage = {
	getItem: (key: string) => Promise<string | null>;
	setItem: (key: string, value: string) => Promise<void>;
};

type PersistSnapshotInput = {
	accountId: string;
	snapshot: SyncBackupSnapshotArtifact;
	storage?: GoogleDriveBackupStorage;
};

type AppendChangeLogInput = {
	accountId: string;
	event: CanonicalSyncEvent;
	storage?: GoogleDriveBackupStorage;
	maxEntries?: number;
};

const defaultStorage: GoogleDriveBackupStorage = {
	getItem: async (key: string) => {
		const module = await import("@react-native-async-storage/async-storage");
		return module.default.getItem(key);
	},
	setItem: async (key: string, value: string) => {
		const module = await import("@react-native-async-storage/async-storage");
		await module.default.setItem(key, value);
	}
};

function normalizeAccountId(value: string) {
	return value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
}

function getGoogleDriveBackupKey(accountId: string) {
	return `${GOOGLE_DRIVE_BACKUP_NAMESPACE}:${normalizeAccountId(accountId)}:artifact`;
}

function getArrayLength(value: unknown) {
	return Array.isArray(value) ? value.length : 0;
}

function hasMeaningfulHoldings(value: unknown) {
	if (!Array.isArray(value)) {
		return false;
	}

	return value.some((holding) => {
		if (!holding || typeof holding !== "object") {
			return false;
		}

		const candidate = holding as {
			shares?: unknown;
			costBasis?: unknown;
			price?: unknown;
		};

		return Number(candidate.shares ?? 0) > 0 || Number(candidate.costBasis ?? 0) > 0 || Number(candidate.price ?? 0) > 0;
	});
}

function toSafeCount(value: unknown) {
	const numericValue = Number(value);

	if (!Number.isFinite(numericValue) || numericValue < 0) {
		return 0;
	}

	return Math.floor(numericValue);
}

function normalizeSnapshotArtifact(snapshot: SyncBackupSnapshotArtifact): SyncBackupSnapshotArtifact {
	const data = (snapshot.data && typeof snapshot.data === "object" ? snapshot.data : {}) as Record<string, unknown>;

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

function getSnapshotRichness(snapshot: SyncBackupSnapshotArtifact) {
	const data = snapshot.data ?? {};

	return (
		Math.max(snapshot.transactionsCount, getArrayLength(data.transactions)) +
		Math.max(snapshot.sellTransactionsCount, getArrayLength(data.sellTransactions)) +
		Math.max(snapshot.guardedQueueCount, getArrayLength(data.guardedOfflineQueue)) +
		Math.max(snapshot.auditRecordsCount, getArrayLength(data.auditRecords)) +
		Math.max(snapshot.pendingSyncCount, 0) +
		(hasMeaningfulHoldings(data.holdings) ? 1 : 0)
	);
}

export async function readGoogleDriveBackup({
	accountId,
	storage = defaultStorage
}: {
	accountId: string;
	storage?: GoogleDriveBackupStorage;
}): Promise<GoogleDriveStoredBackup | null> {
	const serialized = await storage.getItem(getGoogleDriveBackupKey(accountId));

	if (!serialized) {
		return null;
	}

	try {
		const parsed = JSON.parse(serialized) as Partial<GoogleDriveStoredBackup>;

		if (!parsed.snapshot || !Array.isArray(parsed.changeLog)) {
			return null;
		}

		return {
			snapshot: normalizeSnapshotArtifact(parsed.snapshot as SyncBackupSnapshotArtifact),
			changeLog: parsed.changeLog,
			updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString()
		};
	} catch {
		return null;
	}
}

export async function writeGoogleDriveSnapshotArtifact({
	accountId,
	snapshot,
	storage = defaultStorage
}: PersistSnapshotInput) {
	const existing = await readGoogleDriveBackup({ accountId, storage });
	const incomingSnapshot = normalizeSnapshotArtifact(snapshot);
	const existingRichness = existing ? getSnapshotRichness(existing.snapshot) : 0;
	const incomingRichness = getSnapshotRichness(incomingSnapshot);
	const snapshotToPersist = existing && existingRichness > incomingRichness && incomingRichness === 0
		? existing.snapshot
		: incomingSnapshot;

	const payload: GoogleDriveStoredBackup = {
		snapshot: snapshotToPersist,
		changeLog: existing?.changeLog ?? [],
		updatedAt: new Date().toISOString()
	};

	await storage.setItem(getGoogleDriveBackupKey(accountId), JSON.stringify(payload));

	return payload;
}

export async function appendGoogleDriveChangeLog({
	accountId,
	event,
	storage = defaultStorage,
	maxEntries = 500
}: AppendChangeLogInput) {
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
	const payload: GoogleDriveStoredBackup = {
		snapshot,
		changeLog: nextChangeLog,
		updatedAt: new Date().toISOString()
	};

	await storage.setItem(getGoogleDriveBackupKey(accountId), JSON.stringify(payload));

	return payload;
}
