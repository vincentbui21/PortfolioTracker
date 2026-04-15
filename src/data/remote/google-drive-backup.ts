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
			snapshot: parsed.snapshot,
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

	const payload: GoogleDriveStoredBackup = {
		snapshot,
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
	const payload: GoogleDriveStoredBackup = {
		snapshot,
		changeLog: nextChangeLog,
		updatedAt: new Date().toISOString()
	};

	await storage.setItem(getGoogleDriveBackupKey(accountId), JSON.stringify(payload));

	return payload;
}
