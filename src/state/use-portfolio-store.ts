import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

import {
	portfolioFixtures,
	type BuyTransaction,
	type SellTransaction,
	type TransactionAuditDelta,
	type TransactionAuditOperation,
	type TransactionAuditRecord,
	type TransactionPositionSnapshot
} from "@/src/data/portfolio-fixtures";
import {
	appendGoogleDriveChangeLog,
	readGoogleDriveBackup,
	writeGoogleDriveSnapshotArtifact,
	type GoogleDriveStoredBackup,
	type SyncBackupSnapshotArtifact
} from "@/src/data/remote/google-drive-backup";
import {
	buildCanonicalSyncEventType,
	createCanonicalSyncEvent,
	type CanonicalSyncEvent,
	type CanonicalSyncEventStatus
} from "@/src/data/sync-event-contract";
import { fetchMarketQuotes, summarizeQuoteHealth, type MarketQuote, type MarketQuoteStatus } from "@/src/data/remote/market-pricing";
import { evaluateAlertRules, type AlertRule } from "@/src/state/portfolio-alert-framework";

const REFRESH_FAILURE_RATE = 0.3;
const REFRESH_MIN_DELAY_MS = 900;
const REFRESH_MAX_DELAY_MS = 2200;
const SYNC_STORAGE_NAMESPACE = "portfolio-sync";
const SECURE_SESSION_NAMESPACE = "portfolio-session";
const SECURE_ACTIVE_SESSION_KEY = `${SECURE_SESSION_NAMESPACE}.active-session`;
const SECURE_FALLBACK_NAMESPACE = `${SECURE_SESSION_NAMESPACE}.fallback`;
const SYNC_PIPELINE_DEVICE_ID = "portfolio-tracker-device";
const SYNC_PROGRESS_EVENT_TYPE = buildCanonicalSyncEventType("sync", "dispatch", "status");

type SyncSessionContext = {
	accountId: string;
	signedInAt: string;
};

type PersistedSyncArtifacts = {
	accountId: string;
	transactions: BuyTransactionRecord[];
	sellTransactions: SellTransactionRecord[];
	guardedOfflineQueue: GuardedOfflineQueueEntry[];
	pendingSyncCount: number;
	lastUpdatedAt: string | null;
	restoredAt: string;
};

type SecureSessionArtifacts = {
	accountId: string;
	sessionToken: string;
	signedInAt: string;
	lastSyncAttemptAt: string | null;
	lastSyncOutcome: "idle" | "success" | "failed";
	failedOperationCount: number;
	updatedAt: string;
};

type SecureActiveSessionRecord = {
	accountId: string;
	signedInAt: string;
	updatedAt: string;
};

type PersistedAccountSnapshot = {
	portfolioName: string;
	holdings: typeof portfolioFixtures.holdings;
	totalValue: number;
	overallGainLoss: number;
	overallGainLossPercent: number;
	dayChange: number;
	dayChangePercent: number;
	pricingStatusMessage: string | null;
	unrealizedGainLoss: number;
	unrealizedGainLossPercent: number;
	realizedGainLoss: number;
	realizedCostBasis: number;
	realizedGainLossPercent: number;
	realizedGainLossBySymbol: Record<string, number>;
	combinedGainLoss: number;
	combinedGainLossPercent: number;
	unrealizedGainLossBySymbol: Record<string, number>;
	combinedGainLossBySymbol: Record<string, number>;
	notificationPreferences: NotificationPreferenceState;
	criticalSyncNotifications: CriticalSyncNotification[];
	milestoneAlertState: MilestoneAlertState;
	syncProgressStates: SyncDispatchProgressState[];
	syncTelemetryRecords: SyncTelemetryRecord[];
	guardedOfflineQueue: GuardedOfflineQueueEntry[];
	selectedAssetClass: typeof portfolioFixtures.selectedAssetClass;
	assetClassSummaries: typeof portfolioFixtures.assetClassSummaries;
	activities: typeof portfolioFixtures.activities;
	transactions: BuyTransactionRecord[];
	sellTransactions: SellTransactionRecord[];
	auditRecords: TransactionAuditRecord[];
	isOffline: boolean;
	isDataStale: boolean;
	lastUpdatedAt: string | null;
	pendingSyncCount: number;
	refreshError: string | null;
};

type SyncDispatchProgressState = {
	eventId: string;
	idempotencyKey: string;
	eventType: string;
	operationId: string;
	operationKind: DispatchableQueueOperation["kind"];
	status: CanonicalSyncEventStatus;
	message: string;
	occurredAt: string;
	errorCode?: string;
};

type SyncFailureCategory = "network" | "auth" | "validation" | "conflict" | "timeout" | "unknown";

type SyncTelemetryRecord = {
	id: string;
	traceId: string;
	dispatchCycleId: string;
	operationId: string;
	operationKind: DispatchableQueueOperation["kind"];
	status: CanonicalSyncEventStatus;
	errorCategory?: SyncFailureCategory;
	retryable: boolean;
	errorCode?: string;
	errorMessage?: string;
	attempt: number;
	occurredAt: string;
	queueDepth: number;
	remainingPending: number;
};

type RestoreIntegrityReport = {
	passed: boolean;
	issues: string[];
	recomputedPendingSyncCount: number;
	auditRecordsValidated: number;
};

type HybridConflictOutcome = {
	conflictDetected: boolean;
	metadataPolicy: "lww";
	financialPolicy: "append-only";
	metadataWinner: "local" | "remote";
	localFinancialEvents: number;
	remoteFinancialEvents: number;
	resolvedFinancialEvents: number;
	summary: string;
};

type HybridConflictResolutionResult = {
	resolvedSnapshot: PersistedAccountSnapshot;
	outcome: HybridConflictOutcome;
};

type ClassifiedSyncError = {
	category: SyncFailureCategory;
	code: string;
	message: string;
	retryable: boolean;
};

type NotificationPermissionState = "unknown" | "granted" | "denied";
type NotificationChannelKey = "price-alerts" | "sync-digest";

type NotificationChannelRegistrationState = {
	channelId: NotificationChannelKey;
	registered: boolean;
	status: "idle" | "pending" | "registered";
	registeredAt: string | null;
	errorMessage: string | null;
};

type PendingNotificationPermissionChange = {
	requestedPermission: NotificationPermissionState;
	requestedAt: string;
	status: "pending" | "applied";
	notice: string;
};

type NotificationPreferenceState = {
	permission: NotificationPermissionState;
	preferenceEnabled: boolean;
	channels: Record<NotificationChannelKey, boolean>;
	channelRegistrations: Record<NotificationChannelKey, NotificationChannelRegistrationState>;
	pendingPermissionChange: PendingNotificationPermissionChange | null;
	lastPermissionChangeAt: string | null;
	lastChannelSyncAt: string | null;
	statusMessage: string | null;
};

type NotificationPreferenceResult = Promise<
	| { success: true; message: string; pending: boolean }
	| { success: false; error: string; guardrail?: { class: "guarded" | "blocked"; requiresConfirmation?: boolean; retryGuidance?: string } }
>;

type CriticalSyncNotificationKind =
	| "sync-failure"
	| "restore-complete"
	| "restore-failed"
	| "recovery-started"
	| "recovery-outcome"
	| "milestone-net-worth"
	| "milestone-drawdown";

type CriticalSyncNotification = {
	id: string;
	kind: CriticalSyncNotificationKind;
	title: string;
	message: string;
	occurredAt: string;
	deepLink: string;
	context: Record<string, string | number | boolean | null>;
	acknowledged: boolean;
};

type MilestoneAlertState = {
	triggeredSignals: Record<string, string>;
	lastEvaluatedAt: string | null;
};

type MilestoneAlertSnapshot = {
	totalValue: number;
	dayChangePercent: number;
	combinedGainLossPercent: number;
};

type MilestoneAlertEvent = {
	kind: Extract<CriticalSyncNotificationKind, "milestone-net-worth" | "milestone-drawdown">;
	message: string;
	activityTitle: string;
	activityDetail: string;
	context: Record<string, string | number | boolean | null>;
	occurredAt: string;
};

function normalizeAccountId(value: string) {
	return value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
}

function normalizeSecureStoreSegment(value: string, fallback: string) {
	const normalized = value.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "-");

	return normalized.length > 0 ? normalized : fallback;
}

function createTraceId(prefix: string) {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return `${prefix}-${crypto.randomUUID()}`;
	}

	return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function getAccountScopedStoragePath(accountId: string, artifact: string) {
	return `${SYNC_STORAGE_NAMESPACE}:${normalizeAccountId(accountId)}:${artifact}`;
}

function getAccountScopedSecurePath(accountId: string, artifact: string) {
	const secureAccountId = normalizeSecureStoreSegment(normalizeAccountId(accountId), "default-account");
	const secureArtifact = normalizeSecureStoreSegment(artifact, "artifact");

	return `${SECURE_SESSION_NAMESPACE}.${secureAccountId}.${secureArtifact}`;
}

function getSecureFallbackPath(key: string) {
	return `${SECURE_FALLBACK_NAMESPACE}.${key}`;
}

async function secureGetItem(key: string) {
	try {
		return await SecureStore.getItemAsync(key);
	} catch {
		try {
			return await AsyncStorage.getItem(getSecureFallbackPath(key));
		} catch {
			return null;
		}
	}
}

async function secureSetItem(key: string, value: string) {
	try {
		await SecureStore.setItemAsync(key, value);
		return;
	} catch {
		await AsyncStorage.setItem(getSecureFallbackPath(key), value);
	}
}

async function secureDeleteItem(key: string) {
	try {
		await SecureStore.deleteItemAsync(key);
	} catch {
		// Ignore secure storage provider failures; AsyncStorage fallback is still cleared below.
	}

	try {
		await AsyncStorage.removeItem(getSecureFallbackPath(key));
	} catch {
		// Ignore fallback cleanup failures to keep session teardown resilient.
	}
}

type RefreshResult = {
	holdings: typeof portfolioFixtures.holdings;
	totalValue: number;
	overallGainLoss: number;
	overallGainLossPercent: number;
	dayChange: number;
	dayChangePercent: number;
	assetClassSummaries: typeof portfolioFixtures.assetClassSummaries;
	pricingStatusMessage: string | null;
};

type PortfolioSnapshot = {
	holdings: typeof portfolioFixtures.holdings;
	totalValue: number;
	overallGainLoss: number;
	overallGainLossPercent: number;
	assetClassSummaries: typeof portfolioFixtures.assetClassSummaries;
};

type CanonicalPerformanceSummary = {
	unrealizedGainLoss: number;
	unrealizedGainLossPercent: number;
	combinedGainLoss: number;
	combinedGainLossPercent: number;
	unrealizedGainLossBySymbol: Record<string, number>;
	combinedGainLossBySymbol: Record<string, number>;
};

export type BuyTransactionInput = {
	symbol: string;
	quantity: number;
	investedAmount: number;
	tradeDate: string;
	acquisitionFees: number;
};

export type EditTransactionInput = {
	transactionId: string;
	quantity: number;
	investedAmount: number;
	tradeDate: string;
	acquisitionFees: number;
	offlineGuardAcknowledged?: boolean;
};

export type SellTransactionInput = {
	symbol: string;
	quantity: number;
	proceeds: number;
	tradeDate: string;
};

type TransactionActionResult = Promise<
	| { success: true; pendingSync: boolean; message: string }
	| { success: false; error: string; guardrail?: { class: "guarded" | "blocked"; requiresConfirmation?: boolean; retryGuidance?: string } }
>;

type QueueRecoveryResult = Promise<{ success: boolean; message: string; retriedCount: number }>;

type OfflineActionClass = "safe" | "guarded" | "blocked";

type GuardedOfflineQueueStatus = "pending" | "syncing" | "success" | "failed";

type GuardedOfflineQueueEntry = {
	id: string;
	actionType: "transaction.update" | "transaction.delete";
	actionClass: OfflineActionClass;
	status: GuardedOfflineQueueStatus;
	symbol: string;
	riskNote: string;
	createdAt: string;
	auditMetadata: {
		transactionId: string;
		before: TransactionRecordValues | null;
		after: TransactionRecordValues | null;
		beforePosition: TransactionPositionSnapshot | null;
		afterPosition: TransactionPositionSnapshot | null;
	};
};

type BuyTransactionRecord = BuyTransaction;
type SellTransactionRecord = SellTransaction;

type TransactionSyncStatus = "synced" | "pending" | "syncing" | "success" | "failed";

type SyncableTransaction = {
	syncStatus?: TransactionSyncStatus;
};

type DispatchableQueueOperation = {
	kind: "buy" | "sell" | "guarded";
	id: string;
	symbol: string;
	createdAt: string;
};

type PricingAwareHolding = typeof portfolioFixtures.holdings[number] & {
	pricingStatus?: MarketQuoteStatus | "cached";
	pricingUpdatedAt?: string | null;
	pricingSource?: string | null;
	pricingNote?: string | null;
};

type TransactionRecordValues = {
	quantity: number;
	investedAmount: number;
	acquisitionFees: number;
	tradeDate: string;
	unitPrice: number;
};

function roundCurrency(value: number) {
	return Number(value.toFixed(2));
}

function roundQuantity(value: number) {
	return Number(value.toFixed(4));
}

function getAssetClassForSymbol(symbol: string) {
	if (symbol === "CASH") {
		return "cash" as const;
	}

	if (symbol === "VTI") {
		return "etfs" as const;
	}

	return "equities" as const;
}

function formatRelativeTimestamp(date: Date) {
	return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function normalizeTransactionValues({
	quantity,
	investedAmount,
	acquisitionFees,
	tradeDate
}: {
	quantity: number;
	investedAmount: number;
	acquisitionFees: number;
	tradeDate: string;
}) {
	const normalizedQuantity = roundQuantity(quantity);
	const normalizedInvestedAmount = roundCurrency(investedAmount);
	const normalizedAcquisitionFees = roundCurrency(acquisitionFees);
	const normalizedTradeDate = tradeDate.trim();
	const unitPrice = roundCurrency(normalizedInvestedAmount / normalizedQuantity);

	return {
		quantity: normalizedQuantity,
		investedAmount: normalizedInvestedAmount,
		acquisitionFees: normalizedAcquisitionFees,
		tradeDate: normalizedTradeDate,
		unitPrice
	};
}

function getAuditOperationLabel(operation: TransactionAuditOperation) {
	return operation.toUpperCase();
}

function createPositionSnapshot(
	holding: typeof portfolioFixtures.holdings[number] | undefined,
	totalValue: number
): TransactionPositionSnapshot | null {
	if (!holding) {
		return null;
	}

	const marketValue = roundCurrency(holding.shares * holding.price);

	return {
		shares: roundQuantity(holding.shares),
		costBasis: roundCurrency(holding.costBasis),
		price: roundCurrency(holding.price),
		marketValue,
		allocation: totalValue > 0 ? roundCurrency((marketValue / totalValue) * 100) : 0
	};
}

function createEmptyPositionSnapshot(price = 0): TransactionPositionSnapshot {
	return {
		shares: 0,
		costBasis: 0,
		price: roundCurrency(price),
		marketValue: 0,
		allocation: 0
	};
}

function createAuditDelta({
	portfolioValue,
	beforePosition,
	afterPosition,
	investedAmount = 0,
	acquisitionFees = 0,
	proceeds = 0,
	realizedGainLoss = 0
}: {
	portfolioValue: number;
	beforePosition: TransactionPositionSnapshot | null;
	afterPosition: TransactionPositionSnapshot | null;
	investedAmount?: number;
	acquisitionFees?: number;
	proceeds?: number;
	realizedGainLoss?: number;
}): TransactionAuditDelta {
	return {
		shares: roundQuantity((afterPosition?.shares ?? 0) - (beforePosition?.shares ?? 0)),
		investedAmount: roundCurrency(investedAmount),
		acquisitionFees: roundCurrency(acquisitionFees),
		proceeds: roundCurrency(proceeds),
		costBasis: roundCurrency((afterPosition?.costBasis ?? 0) - (beforePosition?.costBasis ?? 0)),
		marketValue: roundCurrency((afterPosition?.marketValue ?? 0) - (beforePosition?.marketValue ?? 0)),
		portfolioValue: roundCurrency(portfolioValue),
		realizedGainLoss: roundCurrency(realizedGainLoss)
	};
}

function createAuditRecord({
	id,
	operation,
	transactionId,
	symbol,
	summary,
	changedFields,
	before,
	after,
	beforePosition,
	afterPosition,
	deltas,
	timestamp
}: {
	id: string;
	operation: TransactionAuditOperation;
	transactionId: string;
	symbol: string;
	summary: string;
	changedFields: Array<"quantity" | "investedAmount" | "acquisitionFees" | "tradeDate" | "unitPrice">;
	before: TransactionRecordValues | null;
	after: TransactionRecordValues | null;
	beforePosition: TransactionPositionSnapshot | null;
	afterPosition: TransactionPositionSnapshot | null;
	deltas: TransactionAuditDelta;
	timestamp: string;
}): TransactionAuditRecord {
	return {
		id,
		operation,
		action: operation,
		transactionId,
		symbol,
		summary,
		changedFields,
		before,
		after,
		beforePosition,
		afterPosition,
		deltas,
		timestamp
	};
}

function getPricingStatusLabel(status?: MarketQuoteStatus | "cached") {
	switch (status) {
		case "live":
			return "Live";
		case "delayed":
			return "Delayed";
		case "unavailable":
			return "Unavailable";
		case "cached":
			return "Cached";
		default:
			return "Cached";
	}
}

function mergeMarketQuotesIntoHoldings({
	holdings,
	quotes,
	asOf
}: {
	holdings: typeof portfolioFixtures.holdings;
	quotes: Record<string, MarketQuote>;
	asOf: string;
}): PricingAwareHolding[] {
	return holdings.map((holding) => {
		if (holding.symbol === "CASH") {
			return {
				...holding,
				pricingStatus: "cached",
				pricingUpdatedAt: asOf,
				pricingSource: "Cash reserve",
				pricingNote: "Cash uses a static balance and does not require market data."
			};
		}

		const quote = quotes[holding.symbol];

		if (!quote) {
			return {
				...holding,
				pricingStatus: "unavailable",
				pricingUpdatedAt: asOf,
				pricingSource: null,
				pricingNote: "No pricing quote returned. Using the previous value."
			};
		}

		if (quote.price === null) {
			return {
				...holding,
				pricingStatus: quote.status,
				pricingUpdatedAt: quote.asOf ?? asOf,
				pricingSource: quote.source,
				pricingNote: quote.note
			};
		}

		return {
			...holding,
			price: quote.price,
			pricingStatus: quote.status,
			pricingUpdatedAt: quote.asOf ?? asOf,
			pricingSource: quote.source,
			pricingNote: quote.note
		};
	});
}

function summarizePricingStatus(quotes: Record<string, MarketQuote>) {
	return summarizeQuoteHealth(Object.values(quotes));
}
function normalizeSellTransactionValues({
	quantity,
	proceeds,
	tradeDate
}: {
	quantity: number;
	proceeds: number;
	tradeDate: string;
}) {
	const normalizedQuantity = roundQuantity(quantity);
	const normalizedProceeds = roundCurrency(proceeds);
	const normalizedTradeDate = tradeDate.trim();
	const unitPrice = roundCurrency(normalizedProceeds / normalizedQuantity);

	return {
		quantity: normalizedQuantity,
		proceeds: normalizedProceeds,
		tradeDate: normalizedTradeDate,
		unitPrice
	};
}

function countPendingSyncItems(
	transactions: SyncableTransaction[],
	sellTransactions: SyncableTransaction[],
	guardedQueue: GuardedOfflineQueueEntry[] = []
) {
	return (
		transactions.filter((transaction) => isTransactionQueued(transaction.syncStatus)).length +
		sellTransactions.filter((transaction) => isTransactionQueued(transaction.syncStatus)).length +
		guardedQueue.filter((entry) => isGuardedQueueQueued(entry.status)).length
	);
}

function isTransactionQueued(status?: TransactionSyncStatus) {
	return status === "pending" || status === "syncing" || status === "failed";
}

function isGuardedQueueQueued(status: GuardedOfflineQueueStatus) {
	return status === "pending" || status === "syncing" || status === "failed";
}

function hasAuthenticatedSession(session: SyncSessionContext | null) {
	return Boolean(session?.accountId);
}

function createBaselineAccountSnapshot(selectedAssetClass = portfolioFixtures.selectedAssetClass): PersistedAccountSnapshot {
	const now = new Date().toISOString();

	return {
		portfolioName: portfolioFixtures.portfolioName,
		holdings: portfolioFixtures.holdings.map((holding) => ({ ...holding })),
		totalValue: portfolioFixtures.totalValue,
		overallGainLoss: portfolioFixtures.overallGainLoss,
		overallGainLossPercent: portfolioFixtures.overallGainLossPercent,
		dayChange: portfolioFixtures.dayChange,
		dayChangePercent: portfolioFixtures.dayChangePercent,
		pricingStatusMessage: null,
		unrealizedGainLoss: portfolioFixtures.overallGainLoss,
		unrealizedGainLossPercent: portfolioFixtures.overallGainLossPercent,
		realizedGainLoss: portfolioFixtures.realizedGainLoss,
		realizedCostBasis: 0,
		realizedGainLossPercent: portfolioFixtures.realizedGainLossPercent,
		realizedGainLossBySymbol: { ...portfolioFixtures.realizedGainLossBySymbol },
		combinedGainLoss: roundCurrency(portfolioFixtures.overallGainLoss + portfolioFixtures.realizedGainLoss),
		combinedGainLossPercent: portfolioFixtures.overallGainLossPercent,
		unrealizedGainLossBySymbol: deriveUnrealizedGainLossBySymbol(portfolioFixtures.holdings as PricingAwareHolding[]),
		combinedGainLossBySymbol: deriveUnrealizedGainLossBySymbol(portfolioFixtures.holdings as PricingAwareHolding[]),
		syncProgressStates: [],
		syncTelemetryRecords: [],
		notificationPreferences: createDefaultNotificationPreferenceState(),
		criticalSyncNotifications: [],
		milestoneAlertState: createDefaultMilestoneAlertState(),
		guardedOfflineQueue: [],
		selectedAssetClass,
		assetClassSummaries: portfolioFixtures.assetClassSummaries.map((summary) => ({ ...summary })),
		activities: portfolioFixtures.activities.map((activity) => ({ ...activity })),
		transactions: [],
		sellTransactions: [],
		auditRecords: [],
		isOffline: false,
		isDataStale: false,
		lastUpdatedAt: now,
		pendingSyncCount: 0,
		refreshError: null
	};
}

function normalizePersistedAccountSnapshot(
	snapshot: Partial<PersistedAccountSnapshot> | null,
	selectedAssetClass = portfolioFixtures.selectedAssetClass
): PersistedAccountSnapshot {
	const baseline = createBaselineAccountSnapshot(selectedAssetClass);

	if (!snapshot) {
		return baseline;
	}

	return {
		...baseline,
		...snapshot,
		holdings: snapshot.holdings ?? baseline.holdings,
		assetClassSummaries: snapshot.assetClassSummaries ?? baseline.assetClassSummaries,
		activities: snapshot.activities ?? baseline.activities,
		transactions: snapshot.transactions ?? baseline.transactions,
		sellTransactions: snapshot.sellTransactions ?? baseline.sellTransactions,
		auditRecords: snapshot.auditRecords ?? baseline.auditRecords,
		guardedOfflineQueue: snapshot.guardedOfflineQueue ?? baseline.guardedOfflineQueue,
		realizedGainLossBySymbol: snapshot.realizedGainLossBySymbol ?? baseline.realizedGainLossBySymbol,
		unrealizedGainLossBySymbol: snapshot.unrealizedGainLossBySymbol ?? baseline.unrealizedGainLossBySymbol,
		combinedGainLossBySymbol: snapshot.combinedGainLossBySymbol ?? baseline.combinedGainLossBySymbol,
		selectedAssetClass: snapshot.selectedAssetClass ?? baseline.selectedAssetClass,
		lastUpdatedAt: snapshot.lastUpdatedAt ?? baseline.lastUpdatedAt,
		criticalSyncNotifications: snapshot.criticalSyncNotifications ?? baseline.criticalSyncNotifications,
		milestoneAlertState: snapshot.milestoneAlertState ?? baseline.milestoneAlertState,
		syncProgressStates: snapshot.syncProgressStates ?? baseline.syncProgressStates,
		syncTelemetryRecords: snapshot.syncTelemetryRecords ?? baseline.syncTelemetryRecords,
		notificationPreferences: snapshot.notificationPreferences ?? baseline.notificationPreferences
	};
}

function buildPersistedAccountSnapshot(state: Record<string, any>): PersistedAccountSnapshot {
	return normalizePersistedAccountSnapshot({
		portfolioName: state.portfolioName,
		holdings: state.holdings,
		totalValue: state.totalValue,
		overallGainLoss: state.overallGainLoss,
		overallGainLossPercent: state.overallGainLossPercent,
		dayChange: state.dayChange,
		dayChangePercent: state.dayChangePercent,
		pricingStatusMessage: state.pricingStatusMessage,
		unrealizedGainLoss: state.unrealizedGainLoss,
		unrealizedGainLossPercent: state.unrealizedGainLossPercent,
		realizedGainLoss: state.realizedGainLoss,
		realizedCostBasis: state.realizedCostBasis,
		realizedGainLossPercent: state.realizedGainLossPercent,
		realizedGainLossBySymbol: state.realizedGainLossBySymbol,
		combinedGainLoss: state.combinedGainLoss,
		combinedGainLossPercent: state.combinedGainLossPercent,
		unrealizedGainLossBySymbol: state.unrealizedGainLossBySymbol,
		combinedGainLossBySymbol: state.combinedGainLossBySymbol,
		notificationPreferences: state.notificationPreferences,
		criticalSyncNotifications: state.criticalSyncNotifications,
		milestoneAlertState: state.milestoneAlertState,
		guardedOfflineQueue: state.guardedOfflineQueue,
		selectedAssetClass: state.selectedAssetClass,
		assetClassSummaries: state.assetClassSummaries,
		activities: state.activities,
		transactions: state.transactions,
		sellTransactions: state.sellTransactions,
		auditRecords: state.auditRecords,
		isOffline: state.isOffline,
		isDataStale: state.isDataStale,
		lastUpdatedAt: state.lastUpdatedAt,
		pendingSyncCount: state.pendingSyncCount,
		refreshError: state.refreshError,
		syncProgressStates: state.syncProgressStates,
		syncTelemetryRecords: state.syncTelemetryRecords
	}, state.selectedAssetClass);
}

function buildRestoreSnapshotFromGoogleDriveBackup({
	backup,
	selectedAssetClass
}: {
	backup: GoogleDriveStoredBackup;
	selectedAssetClass: typeof portfolioFixtures.selectedAssetClass;
}) {
	const backupData = backup.snapshot.data as Partial<PersistedAccountSnapshot>;

	return normalizePersistedAccountSnapshot(
		{
			...backupData,
			portfolioName: backupData.portfolioName ?? backup.snapshot.portfolioName,
			lastUpdatedAt: backupData.lastUpdatedAt ?? backup.snapshot.lastUpdatedAt ?? backup.updatedAt,
			pendingSyncCount: backupData.pendingSyncCount ?? backup.snapshot.pendingSyncCount
		},
		selectedAssetClass
	);
}

function toTimestamp(value: string | null | undefined) {
	if (!value) {
		return 0;
	}

	const parsed = new Date(value).getTime();
	return Number.isNaN(parsed) ? 0 : parsed;
}

function getTransactionSyncWeight(status?: TransactionSyncStatus) {
	switch (status) {
		case "success":
			return 4;
		case "syncing":
			return 3;
		case "pending":
			return 2;
		case "failed":
			return 1;
		default:
			return 0;
	}
}

function getGuardedSyncWeight(status?: GuardedOfflineQueueStatus) {
	switch (status) {
		case "success":
			return 4;
		case "syncing":
			return 3;
		case "pending":
			return 2;
		case "failed":
			return 1;
		default:
			return 0;
	}
}

function mergeAppendOnlyFinancialEvents({
	localSnapshot,
	remoteSnapshot
}: {
	localSnapshot: PersistedAccountSnapshot;
	remoteSnapshot: PersistedAccountSnapshot;
}) {
	const transactionsById = new Map<string, BuyTransactionRecord>();

	for (const transaction of [...remoteSnapshot.transactions, ...localSnapshot.transactions]) {
		const existing = transactionsById.get(transaction.id);

		if (!existing || getTransactionSyncWeight(transaction.syncStatus) >= getTransactionSyncWeight(existing.syncStatus)) {
			transactionsById.set(transaction.id, transaction);
		}
	}

	const sellTransactionsById = new Map<string, SellTransactionRecord>();

	for (const transaction of [...remoteSnapshot.sellTransactions, ...localSnapshot.sellTransactions]) {
		const existing = sellTransactionsById.get(transaction.id);

		if (!existing || getTransactionSyncWeight(transaction.syncStatus) >= getTransactionSyncWeight(existing.syncStatus)) {
			sellTransactionsById.set(transaction.id, transaction);
		}
	}

	const guardedQueueById = new Map<string, GuardedOfflineQueueEntry>();

	for (const entry of [...remoteSnapshot.guardedOfflineQueue, ...localSnapshot.guardedOfflineQueue]) {
		const existing = guardedQueueById.get(entry.id);

		if (!existing || getGuardedSyncWeight(entry.status) >= getGuardedSyncWeight(existing.status)) {
			guardedQueueById.set(entry.id, entry);
		}
	}

	const auditRecordsById = new Map<string, TransactionAuditRecord>();

	for (const record of [...remoteSnapshot.auditRecords, ...localSnapshot.auditRecords]) {
		if (!auditRecordsById.has(record.id)) {
			auditRecordsById.set(record.id, record);
		}
	}

	const mergedTransactions = [...transactionsById.values()].sort(
		(left, right) => toTimestamp(left.createdAt) - toTimestamp(right.createdAt)
	);
	const mergedSellTransactions = [...sellTransactionsById.values()].sort(
		(left, right) => toTimestamp(left.createdAt) - toTimestamp(right.createdAt)
	);
	const mergedGuardedQueue = [...guardedQueueById.values()].sort(
		(left, right) => toTimestamp(left.createdAt) - toTimestamp(right.createdAt)
	);
	const mergedAuditRecords = [...auditRecordsById.values()].sort(
		(left, right) => toTimestamp(right.timestamp) - toTimestamp(left.timestamp)
	);

	return {
		mergedTransactions,
		mergedSellTransactions,
		mergedGuardedQueue,
		mergedAuditRecords
	};
}

function resolveHybridConflictSnapshots({
	localSnapshot,
	remoteSnapshot
}: {
	localSnapshot: PersistedAccountSnapshot;
	remoteSnapshot: PersistedAccountSnapshot;
}): HybridConflictResolutionResult {
	const localTs = toTimestamp(localSnapshot.lastUpdatedAt);
	const remoteTs = toTimestamp(remoteSnapshot.lastUpdatedAt);
	const metadataWinner = localTs >= remoteTs ? "local" : "remote";
	const lwwSnapshot = metadataWinner === "local" ? localSnapshot : remoteSnapshot;

	const {
		mergedTransactions,
		mergedSellTransactions,
		mergedGuardedQueue,
		mergedAuditRecords
	} = mergeAppendOnlyFinancialEvents({
		localSnapshot,
		remoteSnapshot
	});

	const localFinancialEvents =
		localSnapshot.transactions.length +
		localSnapshot.sellTransactions.length +
		localSnapshot.guardedOfflineQueue.length +
		localSnapshot.auditRecords.length;
	const remoteFinancialEvents =
		remoteSnapshot.transactions.length +
		remoteSnapshot.sellTransactions.length +
		remoteSnapshot.guardedOfflineQueue.length +
		remoteSnapshot.auditRecords.length;
	const resolvedFinancialEvents =
		mergedTransactions.length +
		mergedSellTransactions.length +
		mergedGuardedQueue.length +
		mergedAuditRecords.length;

	const conflictDetected =
		localFinancialEvents !== remoteFinancialEvents ||
		localSnapshot.lastUpdatedAt !== remoteSnapshot.lastUpdatedAt;

	const reconciledSnapshot = recomputeFromTransactions({
		startingHoldings: createValuationBaselineHoldings(lwwSnapshot.holdings as PricingAwareHolding[]),
		transactions: mergedTransactions,
		sellTransactions: mergedSellTransactions
	});
	const realizedTotals = deriveRealizedTotalsFromSellTransactions(mergedSellTransactions);
	const canonicalPerformance = deriveCanonicalPerformanceSummary({
		holdings: reconciledSnapshot.holdings as PricingAwareHolding[],
		realizedGainLoss: realizedTotals.realizedGainLoss,
		realizedCostBasis: realizedTotals.realizedCostBasis,
		realizedGainLossBySymbol: realizedTotals.realizedGainLossBySymbol
	});

	const resolvedSnapshot = normalizePersistedAccountSnapshot(
		{
			...lwwSnapshot,
			...reconciledSnapshot,
			...canonicalPerformance,
			realizedGainLoss: realizedTotals.realizedGainLoss,
			realizedCostBasis: realizedTotals.realizedCostBasis,
			realizedGainLossPercent: realizedTotals.realizedGainLossPercent,
			realizedGainLossBySymbol: realizedTotals.realizedGainLossBySymbol,
			transactions: mergedTransactions,
			sellTransactions: mergedSellTransactions,
			guardedOfflineQueue: mergedGuardedQueue,
			auditRecords: mergedAuditRecords,
			pendingSyncCount: countPendingSyncItems(mergedTransactions, mergedSellTransactions, mergedGuardedQueue),
			lastUpdatedAt: metadataWinner === "local" ? localSnapshot.lastUpdatedAt : remoteSnapshot.lastUpdatedAt
		},
		lwwSnapshot.selectedAssetClass
	);

	const outcome: HybridConflictOutcome = {
		conflictDetected,
		metadataPolicy: "lww",
		financialPolicy: "append-only",
		metadataWinner,
		localFinancialEvents,
		remoteFinancialEvents,
		resolvedFinancialEvents,
		summary: `Conflict policy applied: LWW metadata (${metadataWinner}) + append-only financial reconciliation (${resolvedFinancialEvents} merged events).`
	};

	return {
		resolvedSnapshot,
		outcome
	};
}

function verifyRestoreSnapshotIntegrity(snapshot: PersistedAccountSnapshot): RestoreIntegrityReport {
	const issues: string[] = [];

	const recomputedPendingSyncCount = countPendingSyncItems(
		snapshot.transactions,
		snapshot.sellTransactions,
		snapshot.guardedOfflineQueue
	);

	if (snapshot.pendingSyncCount !== recomputedPendingSyncCount) {
		issues.push(
			`Pending sync count mismatch: expected ${recomputedPendingSyncCount}, received ${snapshot.pendingSyncCount}.`
		);
	}

	const seenAuditIds = new Set<string>();
	const sortedAuditRecords = [...snapshot.auditRecords].sort(
		(left, right) => new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime()
	);
	const seenTransactionAuditOperations = new Map<string, Set<string>>();

	for (const record of sortedAuditRecords) {
		if (seenAuditIds.has(record.id)) {
			issues.push(`Duplicate audit record id detected: ${record.id}.`);
			continue;
		}

		seenAuditIds.add(record.id);

		if (Number.isNaN(new Date(record.timestamp).getTime())) {
			issues.push(`Audit record ${record.id} has an invalid timestamp.`);
		}

		const operations = seenTransactionAuditOperations.get(record.transactionId) ?? new Set<string>();
		if (operations.size === 0 && record.operation !== "buy" && record.operation !== "sell") {
			issues.push(
				`Audit continuity broken for transaction ${record.transactionId}: first operation must be buy or sell.`
			);
		}
		operations.add(record.operation);
		seenTransactionAuditOperations.set(record.transactionId, operations);
	}

	return {
		passed: issues.length === 0,
		issues,
		recomputedPendingSyncCount,
		auditRecordsValidated: sortedAuditRecords.length
	};
}

function verifyGoogleDriveBackupMetadata({
	backup,
	snapshot
}: {
	backup: GoogleDriveStoredBackup;
	snapshot: PersistedAccountSnapshot;
}) {
	const issues: string[] = [];

	if (backup.snapshot.transactionsCount !== snapshot.transactions.length) {
		issues.push("Google Drive transactions count metadata does not match restored snapshot.");
	}

	if (backup.snapshot.sellTransactionsCount !== snapshot.sellTransactions.length) {
		issues.push("Google Drive sell transactions count metadata does not match restored snapshot.");
	}

	if (backup.snapshot.guardedQueueCount !== snapshot.guardedOfflineQueue.length) {
		issues.push("Google Drive guarded queue count metadata does not match restored snapshot.");
	}

	if (backup.snapshot.auditRecordsCount !== snapshot.auditRecords.length) {
		issues.push("Google Drive audit records count metadata does not match restored snapshot.");
	}

	return issues;
}

function buildGoogleDriveSnapshotArtifact({
	accountId,
	state
}: {
	accountId: string;
	state: Record<string, any>;
}): SyncBackupSnapshotArtifact {
	return {
		accountId,
		capturedAt: new Date().toISOString(),
		portfolioName: state.portfolioName,
		lastUpdatedAt: state.lastUpdatedAt,
		pendingSyncCount: state.pendingSyncCount,
		transactionsCount: state.transactions.length,
		sellTransactionsCount: state.sellTransactions.length,
		guardedQueueCount: state.guardedOfflineQueue.length,
		auditRecordsCount: state.auditRecords.length,
		data: {
			holdings: state.holdings,
			transactions: state.transactions,
			sellTransactions: state.sellTransactions,
			guardedOfflineQueue: state.guardedOfflineQueue,
			auditRecords: state.auditRecords,
			activities: state.activities,
			assetClassSummaries: state.assetClassSummaries,
			notificationPreferences: state.notificationPreferences,
			criticalSyncNotifications: state.criticalSyncNotifications,
			milestoneAlertState: state.milestoneAlertState,
			syncProgressStates: state.syncProgressStates,
			syncTelemetryRecords: state.syncTelemetryRecords
		}
	};
}

async function persistGoogleDriveBackupSnapshot({
	session,
	state
}: {
	session: SyncSessionContext | null;
	state: Record<string, any>;
}) {
	if (!hasAuthenticatedSession(session)) {
		return;
	}

	const snapshot = buildGoogleDriveSnapshotArtifact({
		accountId: session.accountId,
		state
	});

	await writeGoogleDriveSnapshotArtifact({
		accountId: session.accountId,
		snapshot
	});
}

async function appendGoogleDriveSyncProgressLog({
	session,
	event
}: {
	session: SyncSessionContext | null;
	event: CanonicalSyncEvent;
}) {
	if (!hasAuthenticatedSession(session)) {
		return;
	}

	await appendGoogleDriveChangeLog({
		accountId: session.accountId,
		event
	});
}

function normalizeSyncingEntriesForReconnect(state: {
	transactions: BuyTransactionRecord[];
	sellTransactions: SellTransactionRecord[];
	guardedOfflineQueue: GuardedOfflineQueueEntry[];
}) {
	let changed = false;

	const nextTransactions = state.transactions.map((transaction) => {
		if (transaction.syncStatus !== "syncing") {
			return transaction;
		}

		changed = true;
		return { ...transaction, syncStatus: "pending" as const };
	});

	const nextSellTransactions = state.sellTransactions.map((transaction) => {
		if (transaction.syncStatus !== "syncing") {
			return transaction;
		}

		changed = true;
		return { ...transaction, syncStatus: "pending" as const };
	});

	const nextGuardedQueue = state.guardedOfflineQueue.map((entry) => {
		if (entry.status !== "syncing") {
			return entry;
		}

		changed = true;
		return { ...entry, status: "pending" as const };
	});

	return {
		changed,
		nextTransactions,
		nextSellTransactions,
		nextGuardedQueue
	};
}

function buildDispatchProgressEvent({
	session,
	operation,
	status,
	message,
	error
}: {
	session: SyncSessionContext;
	operation: DispatchableQueueOperation;
	status: CanonicalSyncEventStatus;
	message: string;
	error?: { code: string; message: string; retryable: boolean };
}) {
	const idempotencyKey = `${operation.kind}-${operation.id}-${status}`;

	return createCanonicalSyncEvent({
		portfolioId: session.accountId,
		deviceId: SYNC_PIPELINE_DEVICE_ID,
		eventType: SYNC_PROGRESS_EVENT_TYPE,
		status,
		idempotencyKey,
		payload: {
			operationId: operation.id,
			operationKind: operation.kind,
			symbol: operation.symbol,
			message
		},
		error: error ?? null
	});
}

function convertEventToProgressState(event: CanonicalSyncEvent): SyncDispatchProgressState {
	const payload = event.payload as {
		operationId?: string;
		operationKind?: DispatchableQueueOperation["kind"];
		message?: string;
	};

	return {
		eventId: event.eventId,
		idempotencyKey: event.idempotencyKey,
		eventType: event.eventType,
		operationId: payload.operationId ?? "unknown",
		operationKind: payload.operationKind ?? "guarded",
		status: event.status,
		message: payload.message ?? "Sync progress update",
		occurredAt: event.occurredAt,
		errorCode: event.error?.code
	};
}

async function loadPersistedAccountSnapshot(accountId: string) {
	const serialized = await AsyncStorage.getItem(getAccountScopedStoragePath(accountId, "artifacts"));

	if (!serialized) {
		return null;
	}

	try {
		return normalizePersistedAccountSnapshot(JSON.parse(serialized) as Partial<PersistedAccountSnapshot>);
	} catch {
		return null;
}
}

async function loadAuthenticatedSession() {
	const activeSerialized = await secureGetItem(SECURE_ACTIVE_SESSION_KEY);

	if (!activeSerialized) {
		return null;
	}

	try {
		const activeSession = JSON.parse(activeSerialized) as Partial<SecureActiveSessionRecord>;
		const normalizedAccountId = activeSession.accountId ? normalizeAccountId(activeSession.accountId) : "";

		if (!normalizedAccountId || !activeSession.signedInAt) {
			return null;
		}

		const securePath = getAccountScopedSecurePath(normalizedAccountId, "session-artifacts");
		const sessionSerialized = await secureGetItem(securePath);

		if (!sessionSerialized) {
			return null;
		}

		const secureSession = JSON.parse(sessionSerialized) as Partial<SecureSessionArtifacts>;

		if (!secureSession.sessionToken) {
			return null;
		}

		return {
			accountId: normalizedAccountId,
			signedInAt: activeSession.signedInAt
		};
	} catch {
		return null;
	}
}

async function persistAccountSyncArtifacts({
	session,
	state
}: {
	session: SyncSessionContext | null;
	state: Record<string, any>;
}) {
	if (!hasAuthenticatedSession(session)) {
		return;
	}

	const payload = {
		accountId: session.accountId,
		restoredAt: new Date().toISOString(),
		...buildPersistedAccountSnapshot(state)
	};

	await AsyncStorage.setItem(getAccountScopedStoragePath(session.accountId, "artifacts"), JSON.stringify(payload));
	await persistGoogleDriveBackupSnapshot({ session, state });
}

async function persistSecureSessionArtifacts({
	session,
	sessionToken,
	lastSyncOutcome,
	failedOperationCount
}: {
	session: SyncSessionContext | null;
	sessionToken?: string;
	lastSyncOutcome: "idle" | "success" | "failed";
	failedOperationCount: number;
}) {
	if (!hasAuthenticatedSession(session)) {
		return;
	}

	const activeSession: SecureActiveSessionRecord = {
		accountId: session.accountId,
		signedInAt: session.signedInAt,
		updatedAt: new Date().toISOString()
	};

	const securePath = getAccountScopedSecurePath(session.accountId, "session-artifacts");
	const previousSerialized = await secureGetItem(securePath);
	const previousToken = previousSerialized
		? ((JSON.parse(previousSerialized) as Partial<SecureSessionArtifacts>).sessionToken ?? "")
		: "";

	const payload: SecureSessionArtifacts = {
		accountId: session.accountId,
		sessionToken: sessionToken ?? previousToken,
		signedInAt: session.signedInAt,
		lastSyncAttemptAt: new Date().toISOString(),
		lastSyncOutcome,
		failedOperationCount,
		updatedAt: new Date().toISOString()
	};

	await secureSetItem(SECURE_ACTIVE_SESSION_KEY, JSON.stringify(activeSession));
	await secureSetItem(securePath, JSON.stringify(payload));
}

async function clearSecureSessionArtifacts(session: SyncSessionContext | null) {
	await secureDeleteItem(SECURE_ACTIVE_SESSION_KEY);

	if (hasAuthenticatedSession(session)) {
		await secureDeleteItem(getAccountScopedSecurePath(session.accountId, "session-artifacts"));
	}
}

function buildDispatchQueue(state: {
	transactions: BuyTransactionRecord[];
	sellTransactions: SellTransactionRecord[];
	guardedOfflineQueue: GuardedOfflineQueueEntry[];
}) {
	const operations: DispatchableQueueOperation[] = [
		...state.transactions
			.filter((transaction) => isTransactionQueued(transaction.syncStatus))
			.map((transaction) => ({
				kind: "buy" as const,
				id: transaction.id,
				symbol: transaction.symbol,
				createdAt: transaction.createdAt
			})),
		...state.sellTransactions
			.filter((transaction) => isTransactionQueued(transaction.syncStatus))
			.map((transaction) => ({
				kind: "sell" as const,
				id: transaction.id,
				symbol: transaction.symbol,
				createdAt: transaction.createdAt
			})),
		...state.guardedOfflineQueue
			.filter((entry) => isGuardedQueueQueued(entry.status))
			.map((entry) => ({
				kind: "guarded" as const,
				id: entry.id,
				symbol: entry.symbol,
				createdAt: entry.createdAt
			}))
	];

	const kindOrder: Record<DispatchableQueueOperation["kind"], number> = {
		buy: 0,
		sell: 1,
		guarded: 2
	};

	return operations.sort((left, right) => {
		const leftTs = new Date(left.createdAt).getTime();
		const rightTs = new Date(right.createdAt).getTime();

		if (leftTs !== rightTs) {
			return leftTs - rightTs;
		}

		if (kindOrder[left.kind] !== kindOrder[right.kind]) {
			return kindOrder[left.kind] - kindOrder[right.kind];
		}

		return left.id.localeCompare(right.id);
	});
}

function getTransactionValidationError({
	symbol,
	quantity,
	investedAmount,
	acquisitionFees,
	tradeDate
}: {
	symbol: string;
	quantity: number;
	investedAmount: number;
	acquisitionFees: number;
	tradeDate: string;
}) {
	if (!symbol) {
		return "Select an asset symbol before saving.";
	}

	if (!Number.isFinite(quantity) || quantity <= 0) {
		return "Enter a valid quantity greater than zero.";
	}

	if (!Number.isFinite(investedAmount) || investedAmount <= 0) {
		return "Enter a valid invested amount greater than zero.";
	}

	if (!Number.isFinite(acquisitionFees) || acquisitionFees < 0) {
		return "Acquisition fees must be zero or greater.";
	}

	if (!/^\d{4}-\d{2}-\d{2}$/.test(tradeDate)) {
		return "Use trade date format YYYY-MM-DD.";
	}

	const tradeDateValue = new Date(`${tradeDate}T00:00:00.000Z`);

	if (Number.isNaN(tradeDateValue.getTime())) {
		return "Enter a valid trade date.";
	}

	return null;
}

function getSellTransactionValidationError({
	symbol,
	quantity,
	proceeds,
	tradeDate,
	availableQuantity
}: {
	symbol: string;
	quantity: number;
	proceeds: number;
	tradeDate: string;
	availableQuantity: number;
}) {
	const baseValidation = getTransactionValidationError({ symbol, quantity, investedAmount: proceeds, acquisitionFees: 0, tradeDate });

	if (baseValidation && baseValidation !== "Enter a valid invested amount greater than zero.") {
		return baseValidation;
	}

	if (!Number.isFinite(proceeds) || proceeds <= 0) {
		return "Enter a valid proceeds amount greater than zero.";
	}

	if (quantity > availableQuantity) {
		return `You can only sell up to ${availableQuantity.toFixed(4)} shares.`;
	}

	return null;
}

function applyTransactionLotToHoldings({
	holdings,
	transaction,
	direction
}: {
	holdings: PricingAwareHolding[];
	transaction: typeof portfolioFixtures.transactions[number];
	direction: 1 | -1;
}) {
	const symbol = transaction.symbol;
	const existingHolding = holdings.find((holding) => holding.symbol === symbol);
	const lotShares = roundQuantity(transaction.quantity * direction);
	const lotCostBasis = roundCurrency((transaction.investedAmount + transaction.acquisitionFees) * direction);

	if (!existingHolding && direction < 0) {
		return holdings;
	}

	if (!existingHolding) {
		return [
			...holdings,
			{
				symbol,
				name: `${symbol} position`,
				shares: roundQuantity(Math.max(lotShares, 0)),
				price: transaction.unitPrice,
				costBasis: roundCurrency(Math.max(lotCostBasis, 0)),
				allocation: 0
			}
		];
	}

	const nextShares = roundQuantity(existingHolding.shares + lotShares);
	const nextCostBasis = roundCurrency(existingHolding.costBasis + lotCostBasis);

	const nextHoldings = holdings
		.map((holding) => {
			if (holding.symbol !== symbol) {
				return holding;
			}

			return {
				...holding,
				shares: nextShares,
				costBasis: nextCostBasis,
				price: holding.price > 0 ? holding.price : transaction.unitPrice
			};
		})
		.filter((holding) => !(holding.symbol === symbol && holding.shares <= 0));

	return nextHoldings;
}

function applyBuyTransactionToHoldings({
	holdings,
	transaction
}: {
	holdings: PricingAwareHolding[];
	transaction: BuyTransactionRecord;
}) {
	const symbol = transaction.symbol;
	const existingHolding = holdings.find((holding) => holding.symbol === symbol);
	const lotShares = transaction.quantity;
	const lotCostBasis = roundCurrency(transaction.investedAmount + transaction.acquisitionFees);

	if (!existingHolding) {
		return [
			...holdings,
			{
				symbol,
				name: `${symbol} position`,
				shares: lotShares,
				price: transaction.unitPrice,
				costBasis: lotCostBasis,
				allocation: 0
			}
		];
	}

	const nextShares = roundQuantity(existingHolding.shares + lotShares);
	const nextCostBasis = roundCurrency(existingHolding.costBasis + lotCostBasis);

	return holdings.map((holding) => {
		if (holding.symbol !== symbol) {
			return holding;
		}

		return {
			...holding,
			shares: nextShares,
			costBasis: nextCostBasis,
			price: holding.price > 0 ? holding.price : transaction.unitPrice
		};
	});
}

function applySellTransactionToHoldings({
	holdings,
	transaction
}: {
	holdings: PricingAwareHolding[];
	transaction: SellTransactionRecord;
}) {
	const symbol = transaction.symbol;
	const existingHolding = holdings.find((holding) => holding.symbol === symbol);

	if (!existingHolding) {
		return holdings;
	}

	const averageCostPerShare = existingHolding.shares > 0 ? existingHolding.costBasis / existingHolding.shares : 0;
	const costBasisDisposed = roundCurrency(averageCostPerShare * transaction.quantity);
	const nextShares = roundQuantity(Math.max(existingHolding.shares - transaction.quantity, 0));
	const nextCostBasis = roundCurrency(Math.max(existingHolding.costBasis - costBasisDisposed, 0));

	const holdingsAfterSell = holdings
		.map((holding) => {
			if (holding.symbol !== symbol) {
				return holding;
			}

			return {
				...holding,
				shares: nextShares,
				costBasis: nextCostBasis,
				price: holding.price
			};
		});

	const cashHoldingIndex = holdingsAfterSell.findIndex((holding) => holding.symbol === "CASH");

	if (cashHoldingIndex >= 0) {
		const cashHolding = holdingsAfterSell[cashHoldingIndex];
		holdingsAfterSell[cashHoldingIndex] = {
			...cashHolding,
			price: roundCurrency(cashHolding.price + transaction.proceeds),
			costBasis: roundCurrency(cashHolding.costBasis + transaction.proceeds)
		};
	}

	return holdingsAfterSell;
}

function getChangedFields(
	before: BuyTransactionRecord,
	after: BuyTransactionRecord
) {
	const changedFields: Array<"quantity" | "investedAmount" | "acquisitionFees" | "tradeDate" | "unitPrice"> = [];

	if (before.quantity !== after.quantity) {
		changedFields.push("quantity");
	}

	if (before.investedAmount !== after.investedAmount) {
		changedFields.push("investedAmount");
	}

	if (before.acquisitionFees !== after.acquisitionFees) {
		changedFields.push("acquisitionFees");
	}

	if (before.tradeDate !== after.tradeDate) {
		changedFields.push("tradeDate");
	}

	if (before.unitPrice !== after.unitPrice) {
		changedFields.push("unitPrice");
	}

	return changedFields;
}

function deriveRealizedTotalsFromSellTransactions(sellTransactions: SellTransactionRecord[]) {
	const realizedGainLossBySymbol: Record<string, number> = {};
	let realizedGainLoss = 0;
	let realizedCostBasis = 0;

	for (const transaction of sellTransactions) {
		realizedGainLoss += transaction.realizedGainLoss;
		realizedCostBasis += transaction.costBasisDisposed;
		realizedGainLossBySymbol[transaction.symbol] = roundCurrency((realizedGainLossBySymbol[transaction.symbol] ?? 0) + transaction.realizedGainLoss);
	}

	return {
		realizedGainLoss: roundCurrency(realizedGainLoss),
		realizedCostBasis: roundCurrency(realizedCostBasis),
		realizedGainLossPercent: realizedCostBasis > 0 ? roundCurrency((realizedGainLoss / realizedCostBasis) * 100) : 0,
		realizedGainLossBySymbol
	};
}

function deriveUnrealizedGainLossBySymbol(holdings: PricingAwareHolding[]) {
	return holdings.reduce<Record<string, number>>((summary, holding) => {
		summary[holding.symbol] = roundCurrency(holding.shares * holding.price - holding.costBasis);
		return summary;
	}, {});
}

function deriveCanonicalPerformanceSummary({
	holdings,
	realizedGainLoss,
	realizedCostBasis,
	realizedGainLossBySymbol
}: {
	holdings: PricingAwareHolding[];
	realizedGainLoss: number;
	realizedCostBasis: number;
	realizedGainLossBySymbol: Record<string, number>;
}): CanonicalPerformanceSummary {
	const unrealizedCostBasis = roundCurrency(holdings.reduce((sum, holding) => sum + holding.costBasis, 0));
	const unrealizedGainLoss = roundCurrency(holdings.reduce((sum, holding) => sum + holding.shares * holding.price - holding.costBasis, 0));
	const combinedCostBasis = roundCurrency(unrealizedCostBasis + realizedCostBasis);
	const combinedGainLoss = roundCurrency(unrealizedGainLoss + realizedGainLoss);
	const unrealizedGainLossBySymbol = deriveUnrealizedGainLossBySymbol(holdings);
	const combinedGainLossBySymbol = Object.keys({ ...unrealizedGainLossBySymbol, ...realizedGainLossBySymbol }).reduce<Record<string, number>>((summary, symbol) => {
		summary[symbol] = roundCurrency((unrealizedGainLossBySymbol[symbol] ?? 0) + (realizedGainLossBySymbol[symbol] ?? 0));
		return summary;
	}, {});

	return {
		unrealizedGainLoss,
		unrealizedGainLossPercent: unrealizedCostBasis > 0 ? roundCurrency((unrealizedGainLoss / unrealizedCostBasis) * 100) : 0,
		combinedGainLoss,
		combinedGainLossPercent: combinedCostBasis > 0 ? roundCurrency((combinedGainLoss / combinedCostBasis) * 100) : 0,
		unrealizedGainLossBySymbol,
		combinedGainLossBySymbol
	};
}

function recomputeFromTransactions({
	startingHoldings,
	transactions,
	sellTransactions
}: {
	startingHoldings: PricingAwareHolding[];
	transactions: BuyTransactionRecord[];
	sellTransactions: SellTransactionRecord[];
}) {
	let holdings = startingHoldings.map((holding) => ({ ...holding }));

	for (const transaction of transactions) {
		holdings = applyBuyTransactionToHoldings({ holdings, transaction });
	}

	for (const transaction of sellTransactions) {
		holdings = applySellTransactionToHoldings({ holdings, transaction });
	}

	return derivePortfolioSnapshot(holdings);
}

function createValuationBaselineHoldings(currentHoldings: PricingAwareHolding[]): PricingAwareHolding[] {
	const currentHoldingsMap = new Map(currentHoldings.map((holding) => [holding.symbol, holding]));
	const fixtureSymbols = new Set(portfolioFixtures.holdings.map((holding) => holding.symbol));

	const baselineHoldings = portfolioFixtures.holdings.map((fixtureHolding) => {
		if (fixtureHolding.symbol === "CASH") {
			return fixtureHolding;
		}

		const currentHolding = currentHoldingsMap.get(fixtureHolding.symbol);

		if (!currentHolding || !Number.isFinite(currentHolding.price)) {
			return fixtureHolding;
		}

		return {
			...fixtureHolding,
			price: roundCurrency(currentHolding.price),
			pricingStatus: currentHolding.pricingStatus,
			pricingUpdatedAt: currentHolding.pricingUpdatedAt ?? null,
			pricingSource: currentHolding.pricingSource ?? null,
			pricingNote: currentHolding.pricingNote ?? null
		};
	});

	const syntheticBaselines = currentHoldings
		.filter((holding) => !fixtureSymbols.has(holding.symbol) && holding.symbol !== "CASH")
		.map((holding) => ({
			symbol: holding.symbol,
			name: holding.name,
			shares: 0,
			price: roundCurrency(holding.price),
			costBasis: 0,
			allocation: 0,
			pricingStatus: holding.pricingStatus,
			pricingUpdatedAt: holding.pricingUpdatedAt ?? null,
			pricingSource: holding.pricingSource ?? null,
			pricingNote: holding.pricingNote ?? null
		}));

	return [...baselineHoldings, ...syntheticBaselines];
}

function derivePortfolioSnapshot(holdings: PricingAwareHolding[]): PortfolioSnapshot {
	const totalValue = roundCurrency(holdings.reduce((sum, holding) => sum + holding.shares * holding.price, 0));
	const overallCostBasis = roundCurrency(holdings.reduce((sum, holding) => sum + holding.costBasis, 0));
	const overallGainLoss = roundCurrency(totalValue - overallCostBasis);
	const overallGainLossPercent = overallCostBasis > 0 ? roundCurrency((overallGainLoss / overallCostBasis) * 100) : 0;

	const holdingsWithAllocation = holdings.map((holding) => {
		const holdingValue = holding.shares * holding.price;

		return {
			...holding,
			allocation: totalValue > 0 ? roundCurrency((holdingValue / totalValue) * 100) : 0
		};
	});

	const equitiesValue = holdingsWithAllocation
		.filter((holding) => getAssetClassForSymbol(holding.symbol) === "equities")
		.reduce((sum, holding) => sum + holding.shares * holding.price, 0);
	const equitiesCost = holdingsWithAllocation
		.filter((holding) => getAssetClassForSymbol(holding.symbol) === "equities")
		.reduce((sum, holding) => sum + holding.costBasis, 0);

	const etfValue = holdingsWithAllocation
		.filter((holding) => getAssetClassForSymbol(holding.symbol) === "etfs")
		.reduce((sum, holding) => sum + holding.shares * holding.price, 0);
	const etfCost = holdingsWithAllocation
		.filter((holding) => getAssetClassForSymbol(holding.symbol) === "etfs")
		.reduce((sum, holding) => sum + holding.costBasis, 0);

	const cashValue = holdingsWithAllocation
		.filter((holding) => getAssetClassForSymbol(holding.symbol) === "cash")
		.reduce((sum, holding) => sum + holding.shares * holding.price, 0);

	return {
		holdings: holdingsWithAllocation,
		totalValue,
		overallGainLoss,
		overallGainLossPercent,
		assetClassSummaries: [
			{
				key: "all",
				label: "All assets",
				value: totalValue,
				gainLoss: overallGainLoss,
				allocation: 100
			},
			{
				key: "equities",
				label: "Equities",
				value: roundCurrency(equitiesValue),
				gainLoss: roundCurrency(equitiesValue - equitiesCost),
				allocation: totalValue > 0 ? roundCurrency((equitiesValue / totalValue) * 100) : 0
			},
			{
				key: "etfs",
				label: "ETFs",
				value: roundCurrency(etfValue),
				gainLoss: roundCurrency(etfValue - etfCost),
				allocation: totalValue > 0 ? roundCurrency((etfValue / totalValue) * 100) : 0
			},
			{
				key: "cash",
				label: "Cash",
				value: roundCurrency(cashValue),
				gainLoss: 0,
				allocation: totalValue > 0 ? roundCurrency((cashValue / totalValue) * 100) : 0
			}
		]
	};
}

async function fetchLatestValuationsFromPricing(
	holdings: PricingAwareHolding[],
	baselineTotalValue: number
): Promise<RefreshResult> {
	const symbols = holdings.filter((holding) => holding.symbol !== "CASH").map((holding) => holding.symbol);
	const quotes = await fetchMarketQuotes(symbols, REFRESH_MAX_DELAY_MS - 250);
	const refreshedAt = new Date().toISOString();
	const updatedHoldings = mergeMarketQuotesIntoHoldings({ holdings, quotes, asOf: refreshedAt });
	const snapshot = derivePortfolioSnapshot(updatedHoldings);
	const totalValue = snapshot.totalValue;
	const dayChange = roundCurrency(totalValue - baselineTotalValue);
	const dayChangePercent = baselineTotalValue > 0 ? roundCurrency((dayChange / baselineTotalValue) * 100) : 0;
	const pricingStatusMessage = summarizePricingStatus(quotes).message;

	return {
		holdings: snapshot.holdings,
		totalValue: snapshot.totalValue,
		overallGainLoss: snapshot.overallGainLoss,
		overallGainLossPercent: snapshot.overallGainLossPercent,
		dayChange,
		dayChangePercent,
		assetClassSummaries: snapshot.assetClassSummaries,
		pricingStatusMessage
	};
}

type PortfolioStore = typeof portfolioFixtures & {
	isLoading: boolean;
	isRefreshing: boolean;
	isLocalActionPending: boolean;
	isOffline: boolean;
	isSyncDispatching: boolean;
	authSession: SyncSessionContext | null;
	sessionGuardMessage: string | null;
	isDataStale: boolean;
	pendingSyncCount: number;
	lastUpdatedAt: string | null;
	refreshError: string | null;
	pricingStatusMessage: string | null;
	unrealizedGainLoss: number;
	unrealizedGainLossPercent: number;
	realizedGainLoss: number;
	realizedCostBasis: number;
	realizedGainLossPercent: number;
	realizedGainLossBySymbol: Record<string, number>;
	combinedGainLoss: number;
	combinedGainLossPercent: number;
	unrealizedGainLossBySymbol: Record<string, number>;
	combinedGainLossBySymbol: Record<string, number>;
	syncTelemetryRecords: SyncTelemetryRecord[];
	notificationPreferences: NotificationPreferenceState;
	criticalSyncNotifications: CriticalSyncNotification[];
	milestoneAlertState: MilestoneAlertState;
	guardedOfflineQueue: GuardedOfflineQueueEntry[];
	selectedAssetClass: typeof portfolioFixtures.selectedAssetClass;
	setLoading: (isLoading: boolean) => void;
	refreshPortfolio: () => Promise<void>;
	startAuthenticatedSession: (input: { accountId: string; sessionToken: string }) => Promise<{ success: boolean; message: string }>;
	endAuthenticatedSession: () => Promise<void>;
	restoreAccountSyncArtifacts: () => Promise<{ success: boolean; message: string }>;
	addBuyTransaction: (input: BuyTransactionInput) => TransactionActionResult;
	addSellTransaction: (input: SellTransactionInput) => TransactionActionResult;
	editTransaction: (input: EditTransactionInput) => TransactionActionResult;
	deleteTransaction: (transactionId: string, options?: { offlineGuardAcknowledged?: boolean }) => TransactionActionResult;
	setNotificationPermission: (input: {
		permission: NotificationPermissionState;
		offlineGuardAcknowledged?: boolean;
	}) => NotificationPreferenceResult;
	setNotificationPreferenceEnabled: (input: { enabled: boolean }) => NotificationPreferenceResult;
	setNotificationChannelEnabled: (input: { channelId: NotificationChannelKey; enabled: boolean }) => NotificationPreferenceResult;
	retryFailedQueueDispatch: () => QueueRecoveryResult;
	setLocalActionPending: (isLocalActionPending: boolean) => void;
	setOffline: (isOffline: boolean) => void;
	setDataStale: (isDataStale: boolean) => void;
	setSelectedAssetClass: (selectedAssetClass: PortfolioStore["selectedAssetClass"]) => void;
};

export const usePortfolioStore = create<PortfolioStore>()((set, get) => ({
		...portfolioFixtures,
		isLoading: true,
		isRefreshing: false,
		isLocalActionPending: false,
		isOffline: false,
		isSyncDispatching: false,
		authSession: null,
		sessionGuardMessage: "Sign in to enable sync and restore operations.",
		isDataStale: false,
		pendingSyncCount: 0,
		lastUpdatedAt: new Date().toISOString(),
		refreshError: null,
		pricingStatusMessage: null,
		unrealizedGainLoss: portfolioFixtures.overallGainLoss,
		unrealizedGainLossPercent: portfolioFixtures.overallGainLossPercent,
		realizedGainLoss: portfolioFixtures.realizedGainLoss,
		realizedCostBasis: 0,
		realizedGainLossPercent: portfolioFixtures.realizedGainLossPercent,
		realizedGainLossBySymbol: portfolioFixtures.realizedGainLossBySymbol,
		combinedGainLoss: roundCurrency(portfolioFixtures.overallGainLoss + portfolioFixtures.realizedGainLoss),
		combinedGainLossPercent: portfolioFixtures.overallGainLossPercent,
		unrealizedGainLossBySymbol: deriveUnrealizedGainLossBySymbol(portfolioFixtures.holdings as PricingAwareHolding[]),
		combinedGainLossBySymbol: deriveUnrealizedGainLossBySymbol(portfolioFixtures.holdings as PricingAwareHolding[]),
		syncTelemetryRecords: [],
		notificationPreferences: createDefaultNotificationPreferenceState(),
		criticalSyncNotifications: [],
		milestoneAlertState: createDefaultMilestoneAlertState(),
		guardedOfflineQueue: [],
		selectedAssetClass: portfolioFixtures.selectedAssetClass,
		setLoading: (isLoading) => set({ isLoading }),
		startAuthenticatedSession: async ({ accountId, sessionToken }) => {
			const normalizedAccountId = normalizeAccountId(accountId);

			if (!normalizedAccountId) {
				set({ sessionGuardMessage: "Enter a valid account id to enable sync." });
				return { success: false, message: "A valid account id is required." };
			}

			if (!sessionToken.trim()) {
				set({ sessionGuardMessage: "Enter a session token to enable sync." });
				return { success: false, message: "A session token is required." };
			}

			const previousState = get();

			if (hasAuthenticatedSession(previousState.authSession)) {
				await persistAccountSyncArtifacts({
					session: previousState.authSession,
					state: previousState
				});
			}

			const signedInAt = new Date().toISOString();
			const nextSession: SyncSessionContext = {
				accountId: normalizedAccountId,
				signedInAt
			};

			await persistSecureSessionArtifacts({
				session: nextSession,
				sessionToken: sessionToken.trim(),
				lastSyncOutcome: "idle",
				failedOperationCount: 0
			});

			const accountSnapshot = await loadPersistedAccountSnapshot(normalizedAccountId);

			set({
				...(accountSnapshot ?? createBaselineAccountSnapshot(previousState.selectedAssetClass)),
				authSession: nextSession,
				sessionGuardMessage: null
			});

			return { success: true, message: `Authenticated sync session started for ${normalizedAccountId}.` };
		},
		endAuthenticatedSession: async () => {
			const currentState = get();
			await persistAccountSyncArtifacts({
				session: currentState.authSession,
				state: currentState
			});

			await clearSecureSessionArtifacts(currentState.authSession);

			set(createBaselineAccountSnapshot(currentState.selectedAssetClass));

			set({
				authSession: null,
				sessionGuardMessage: "Sign in to enable sync and restore operations."
			});
		},
		restoreAccountSyncArtifacts: async () => {
			const currentState = get();

			if (!hasAuthenticatedSession(currentState.authSession)) {
				set({
					sessionGuardMessage: "Restore blocked. Sign in with an authenticated account first.",
					refreshError: "Restore blocked. Sign in to restore account-scoped sync artifacts."
				});
				return { success: false, message: "Restore blocked without authenticated session." };
			}

			const localArtifacts = await loadPersistedAccountSnapshot(currentState.authSession.accountId);
			const googleDriveBackup = await readGoogleDriveBackup({
				accountId: currentState.authSession.accountId
			});
			const googleDriveSnapshot = googleDriveBackup
				? buildRestoreSnapshotFromGoogleDriveBackup({
					backup: googleDriveBackup,
					selectedAssetClass: currentState.selectedAssetClass
				})
				: null;

			const hybridResolution =
				localArtifacts && googleDriveSnapshot
					? resolveHybridConflictSnapshots({
						localSnapshot: localArtifacts,
						remoteSnapshot: googleDriveSnapshot
					})
					: null;

			const artifacts = hybridResolution
				? hybridResolution.resolvedSnapshot
				: localArtifacts ?? googleDriveSnapshot;

			if (!artifacts || !hasAuthenticatedSession(currentState.authSession)) {
				set({
					sessionGuardMessage: null,
					refreshError: `No saved sync artifacts found for ${currentState.authSession.accountId}.`
				});
				return { success: false, message: "No account-scoped sync artifacts were found." };
			}

			const integrity = verifyRestoreSnapshotIntegrity(artifacts);
			const metadataIssues = googleDriveBackup
				? verifyGoogleDriveBackupMetadata({
					backup: googleDriveBackup,
					snapshot: artifacts
				})
				: [];
			const integrityIssues = [...integrity.issues, ...metadataIssues];

			if (integrityIssues.length > 0) {
				const restoreFailedNotification = createCriticalSyncNotification({
					kind: "restore-failed",
					message: `Restore verification failed for ${currentState.authSession.accountId}. ${integrityIssues[0]}`,
					context: {
						accountId: currentState.authSession.accountId,
						issueCount: integrityIssues.length,
						auditRecordsValidated: integrity.auditRecordsValidated
					}
				});

				set({
					sessionGuardMessage: null,
					refreshError: `Restore verification failed for ${currentState.authSession.accountId}: ${integrityIssues[0]}`,
					criticalSyncNotifications: appendCriticalSyncNotification({
						existing: currentState.criticalSyncNotifications,
						notification: restoreFailedNotification
					})
				});
				return {
					success: false,
					message: `Restore verification failed: ${integrityIssues.join(" ")}`
				};
			}

			const restoredAt = new Date();
			const restoreSource = hybridResolution
				? "hybrid local+Google Drive reconciliation"
				: localArtifacts
					? "device storage"
					: "Google Drive backup";
			const conflictOutcome = hybridResolution?.outcome ?? null;
			const restoreCompleteNotification = createCriticalSyncNotification({
				kind: "restore-complete",
				message: `Restore completed for ${currentState.authSession.accountId} from ${restoreSource}. ${integrity.auditRecordsValidated} audit records verified.`,
				context: {
					accountId: currentState.authSession.accountId,
					restoreSource,
					auditRecordsValidated: integrity.auditRecordsValidated,
					pendingSyncCount: integrity.recomputedPendingSyncCount,
					conflictDetected: Boolean(conflictOutcome?.conflictDetected)
				}
			});

			set((state) => {
				const baseActivities = [
					...(conflictOutcome?.conflictDetected
						? [{
							id: `activity-${restoredAt.getTime()}-conflict-resolution`,
							title: "Hybrid sync conflict resolved",
							detail: `${conflictOutcome.summary} Local events: ${conflictOutcome.localFinancialEvents}, remote events: ${conflictOutcome.remoteFinancialEvents}.`,
							timestamp: formatRelativeTimestamp(restoredAt)
						}]
						: []),
					{
						id: `activity-${restoredAt.getTime()}-sync-restore`,
						title: "Device restore verified and completed",
						detail: `Restored holdings, history, and ${integrity.auditRecordsValidated} audit entries for ${currentState.authSession?.accountId} from ${restoreSource}.`,
						timestamp: formatRelativeTimestamp(restoredAt)
					},
					...state.activities
				];
				const baseCriticalNotifications = appendCriticalSyncNotification({
					existing: state.criticalSyncNotifications,
					notification: restoreCompleteNotification
				});
				const nextMilestoneAlerts = evaluateMilestoneAlertEvents({
					previousSnapshot: toMilestoneAlertSnapshot(state),
					nextSnapshot: toMilestoneAlertSnapshot(artifacts),
					milestoneAlertState: artifacts.milestoneAlertState ?? state.milestoneAlertState,
					occurredAt: restoredAt.toISOString(),
					activities: baseActivities,
					criticalSyncNotifications: baseCriticalNotifications
				});

				return {
					...artifacts,
					transactions: artifacts.transactions,
					sellTransactions: artifacts.sellTransactions,
					guardedOfflineQueue: artifacts.guardedOfflineQueue,
					pendingSyncCount: integrity.recomputedPendingSyncCount,
					lastUpdatedAt: artifacts.lastUpdatedAt,
					isDataStale: integrity.recomputedPendingSyncCount > 0,
					sessionGuardMessage: null,
					refreshError: null,
					activities: nextMilestoneAlerts.activities,
					pricingStatusMessage: conflictOutcome?.conflictDetected
						? conflictOutcome.summary
						: state.pricingStatusMessage,
					criticalSyncNotifications: nextMilestoneAlerts.criticalSyncNotifications,
					milestoneAlertState: nextMilestoneAlerts.milestoneAlertState
				};
			});

			const refreshedState = get();
			await persistAccountSyncArtifacts({
				session: currentState.authSession,
				state: refreshedState
			});

			return {
				success: true,
				message: `Restore completed with integrity verification for ${currentState.authSession.accountId}.`
			};
		},
		refreshPortfolio: async () => {
			if (get().isRefreshing) {
				return;
			}

			const previous = get();

			if (!hasAuthenticatedSession(previous.authSession)) {
				set({
					sessionGuardMessage: "Sync request blocked. Sign in with an authenticated session.",
					isDataStale: true,
					refreshError: "Sync blocked. Authenticate before requesting refresh or restore.",
					pricingStatusMessage: "Authentication required for sync operations.",
					lastUpdatedAt: previous.lastUpdatedAt
				});

				return;
			}

			if (previous.isOffline) {
				set({
					isDataStale: true,
					refreshError: "Live pricing refresh is blocked while offline. Reconnect, then tap Refresh values to retry.",
					pricingStatusMessage: "Live pricing refresh blocked offline. Reconnect and retry refresh.",
					lastUpdatedAt: previous.lastUpdatedAt
				});

				return;
			}

			set({
				isRefreshing: true,
				refreshError: null,
				pricingStatusMessage: null
			});

			try {
				const refreshed = await fetchLatestValuationsFromPricing(previous.holdings, previous.totalValue);
				const canonicalPerformance = deriveCanonicalPerformanceSummary({
					holdings: refreshed.holdings as PricingAwareHolding[],
					realizedGainLoss: previous.realizedGainLoss,
					realizedCostBasis: previous.realizedCostBasis,
					realizedGainLossBySymbol: previous.realizedGainLossBySymbol
				});

				const refreshedAt = new Date().toISOString();

				set((state) => {
					const nextMilestoneAlerts = evaluateMilestoneAlertEvents({
						previousSnapshot: toMilestoneAlertSnapshot(state),
						nextSnapshot: {
							totalValue: refreshed.totalValue,
							dayChangePercent: refreshed.dayChangePercent,
							combinedGainLossPercent: canonicalPerformance.combinedGainLossPercent
						},
						milestoneAlertState: state.milestoneAlertState,
						occurredAt: refreshedAt,
						activities: state.activities,
						criticalSyncNotifications: state.criticalSyncNotifications
					});

					return {
						...refreshed,
						...canonicalPerformance,
						activities: nextMilestoneAlerts.activities,
						criticalSyncNotifications: nextMilestoneAlerts.criticalSyncNotifications,
						milestoneAlertState: nextMilestoneAlerts.milestoneAlertState,
						isRefreshing: false,
						isDataStale: false,
						pendingSyncCount: previous.pendingSyncCount,
						lastUpdatedAt: refreshedAt,
						refreshError: null,
						pricingStatusMessage: refreshed.pricingStatusMessage
					};
				});

				const nextState = get();
				await persistAccountSyncArtifacts({
					session: previous.authSession,
					state: nextState
				});
			} catch {
				set({
					isRefreshing: false,
					isDataStale: true,
					refreshError: "Refresh did not complete. Showing your last known values. Try again in a moment.",
					pricingStatusMessage: "Pricing refresh did not complete. Showing cached values."
				});
			}
		},
		setNotificationPermission: async ({ permission, offlineGuardAcknowledged = false }) => {
			const currentState = get();
			const normalizedPermission: NotificationPermissionState = permission;

			if (!hasAuthenticatedSession(currentState.authSession)) {
				return {
					success: false,
					error: "Authenticate before changing notification permission preferences.",
					guardrail: {
						class: "blocked",
						retryGuidance: "Sign in first, then update notification permission settings."
					}
				};
			}

			if (currentState.isOffline && !offlineGuardAcknowledged) {
				return {
					success: false,
					error: "Offline guardrail: permission changes are queued and applied after reconnect. Confirm to continue.",
					guardrail: {
						class: "guarded",
						requiresConfirmation: true,
						retryGuidance: "Confirm to queue permission change safely while offline, or reconnect to apply immediately."
					}
				};
			}

			const now = new Date().toISOString();

			if (currentState.isOffline) {
				set((state) => ({
					notificationPreferences: {
						...state.notificationPreferences,
						pendingPermissionChange: {
							requestedPermission: normalizedPermission,
							requestedAt: now,
							status: "pending",
							notice: "Permission change queued while offline and will be applied after reconnect."
						},
						statusMessage: "Notification permission change queued offline. Reconnect to apply and register channels."
					},
					activities: [
						{
							id: `activity-${Date.now()}-notification-permission-pending`,
							title: "Notification permission change queued",
							detail: `Queued permission change to ${normalizedPermission}. It will apply automatically after reconnect.`,
							timestamp: formatRelativeTimestamp(new Date(now))
						},
						...state.activities
					],
					lastUpdatedAt: now
				}));

				const pendingState = get();
				await persistAccountSyncArtifacts({
					session: pendingState.authSession,
					state: pendingState
				});

				return {
					success: true,
					pending: true,
					message: `Notification permission change to ${normalizedPermission} queued while offline.`
				};
			}

			set((state) => {
				const nextNotificationState = syncNotificationChannelsState({
					notificationState: {
						...state.notificationPreferences,
						permission: normalizedPermission,
						pendingPermissionChange: null,
						lastPermissionChangeAt: now
					},
					now
				});

				return {
					notificationPreferences: nextNotificationState,
					activities: [
						{
							id: `activity-${Date.now()}-notification-permission`,
							title: "Notification permission updated",
							detail: `Permission is now ${normalizedPermission}. ${nextNotificationState.statusMessage ?? ""}`.trim(),
							timestamp: formatRelativeTimestamp(new Date(now))
						},
						...state.activities
					],
					lastUpdatedAt: now
				};
			});

			const nextState = get();
			await persistAccountSyncArtifacts({
				session: nextState.authSession,
				state: nextState
			});

			return {
				success: true,
				pending: false,
				message: `Notification permission updated to ${normalizedPermission}.`
			};
		},
		setNotificationPreferenceEnabled: async ({ enabled }) => {
			const currentState = get();

			if (!hasAuthenticatedSession(currentState.authSession)) {
				return {
					success: false,
					error: "Authenticate before updating notification preferences."
				};
			}

			const now = new Date().toISOString();

			set((state) => {
				const nextNotificationState = syncNotificationChannelsState({
					notificationState: {
						...state.notificationPreferences,
						preferenceEnabled: enabled
					},
					now
				});

				return {
					notificationPreferences: nextNotificationState,
					activities: [
						{
							id: `activity-${Date.now()}-notification-preference`,
							title: enabled ? "Notifications enabled" : "Notifications disabled",
							detail: nextNotificationState.statusMessage ?? "Notification preference updated.",
							timestamp: formatRelativeTimestamp(new Date(now))
						},
						...state.activities
					],
					lastUpdatedAt: now
				};
			});

			const nextState = get();
			await persistAccountSyncArtifacts({
				session: nextState.authSession,
				state: nextState
			});

			return {
				success: true,
				pending: false,
				message: enabled ? "Notifications enabled for this account." : "Notifications disabled for this account."
			};
		},
		setNotificationChannelEnabled: async ({ channelId, enabled }) => {
			const currentState = get();

			if (!hasAuthenticatedSession(currentState.authSession)) {
				return {
					success: false,
					error: "Authenticate before updating notification channels."
				};
			}

			const now = new Date().toISOString();

			set((state) => {
				const nextNotificationState = syncNotificationChannelsState({
					notificationState: {
						...state.notificationPreferences,
						channels: {
							...state.notificationPreferences.channels,
							[channelId]: enabled
						}
					},
					now
				});

				return {
					notificationPreferences: nextNotificationState,
					activities: [
						{
							id: `activity-${Date.now()}-notification-channel-${channelId}`,
							title: enabled ? "Notification channel enabled" : "Notification channel disabled",
							detail: `${channelId} is now ${enabled ? "enabled" : "disabled"}. ${nextNotificationState.statusMessage ?? ""}`.trim(),
							timestamp: formatRelativeTimestamp(new Date(now))
						},
						...state.activities
					],
					lastUpdatedAt: now
				};
			});

			const nextState = get();
			await persistAccountSyncArtifacts({
				session: nextState.authSession,
				state: nextState
			});

			return {
				success: true,
				pending: false,
				message: `${channelId} ${enabled ? "enabled" : "disabled"}.`
			};
		},
	addBuyTransaction: async (input) => {
		const symbol = input.symbol.trim().toUpperCase();
		const normalized = normalizeTransactionValues({
			quantity: input.quantity,
			investedAmount: input.investedAmount,
			acquisitionFees: input.acquisitionFees,
			tradeDate: input.tradeDate
		});

		const validationError = getTransactionValidationError({
			symbol,
			quantity: normalized.quantity,
			investedAmount: normalized.investedAmount,
			acquisitionFees: normalized.acquisitionFees,
			tradeDate: normalized.tradeDate
		});

		if (validationError) {
			return { success: false, error: validationError };
		}

		set({ isLocalActionPending: true });

		try {
			await delay(250);

			const currentState = get();
			const isPendingSync = currentState.isOffline;
			const transactionId = `tx-${Date.now()}`;
			const beforePosition = createPositionSnapshot(
				currentState.holdings.find((holding) => holding.symbol === symbol),
				currentState.totalValue
			) ?? createEmptyPositionSnapshot(normalized.unitPrice);
			const nextTransactions = [
				...currentState.transactions,
				{
					id: transactionId,
					symbol,
					quantity: normalized.quantity,
					investedAmount: normalized.investedAmount,
					acquisitionFees: normalized.acquisitionFees,
					tradeDate: normalized.tradeDate,
					unitPrice: normalized.unitPrice,
					createdAt: new Date().toISOString(),
					syncStatus: isPendingSync ? "pending" : "success"
				}
			];
			const portfolioSnapshot = recomputeFromTransactions({
				startingHoldings: createValuationBaselineHoldings(currentState.holdings),
				transactions: nextTransactions,
				sellTransactions: currentState.sellTransactions
			});
			const afterPosition = createPositionSnapshot(
				portfolioSnapshot.holdings.find((holding) => holding.symbol === symbol),
				portfolioSnapshot.totalValue
			);
			const realizedTotals = deriveRealizedTotalsFromSellTransactions(currentState.sellTransactions);
			const canonicalPerformance = deriveCanonicalPerformanceSummary({
				holdings: portfolioSnapshot.holdings as PricingAwareHolding[],
				realizedGainLoss: realizedTotals.realizedGainLoss,
				realizedCostBasis: realizedTotals.realizedCostBasis,
				realizedGainLossBySymbol: realizedTotals.realizedGainLossBySymbol
			});
			const now = new Date();
			const pendingSyncCount = countPendingSyncItems(nextTransactions, currentState.sellTransactions, currentState.guardedOfflineQueue);

			const nextDayChange = roundCurrency(portfolioSnapshot.totalValue - currentState.totalValue);
			const nextDayChangePercent = currentState.totalValue > 0 ? roundCurrency((nextDayChange / currentState.totalValue) * 100) : 0;
			const nextCombinedGainLossPercent = canonicalPerformance.combinedGainLossPercent;
			const nextMilestoneAlerts = evaluateMilestoneAlertEvents({
				previousSnapshot: toMilestoneAlertSnapshot(currentState),
				nextSnapshot: {
					totalValue: portfolioSnapshot.totalValue,
					dayChangePercent: nextDayChangePercent,
					combinedGainLossPercent: nextCombinedGainLossPercent
				},
				milestoneAlertState: currentState.milestoneAlertState,
				occurredAt: now.toISOString(),
				activities: [
					{
						id: `activity-${now.getTime()}`,
						title: isPendingSync ? `Buy queued for ${symbol}` : `Buy recorded for ${symbol}`,
						detail: isPendingSync
							? `Saved locally with ${normalized.quantity.toFixed(4)} shares for $${normalized.investedAmount.toFixed(2)}. It will sync after reconnect.`
							: `Bought ${normalized.quantity.toFixed(4)} shares for $${normalized.investedAmount.toFixed(2)} with $${normalized.acquisitionFees.toFixed(2)} in fees.`,
						timestamp: formatRelativeTimestamp(now)
					},
					...currentState.activities
				],
				criticalSyncNotifications: currentState.criticalSyncNotifications
			});

			set({
				...portfolioSnapshot,
				...canonicalPerformance,
				transactions: nextTransactions,
				sellTransactions: currentState.sellTransactions,
				realizedGainLoss: realizedTotals.realizedGainLoss,
				realizedCostBasis: realizedTotals.realizedCostBasis,
				realizedGainLossPercent: realizedTotals.realizedGainLossPercent,
				realizedGainLossBySymbol: realizedTotals.realizedGainLossBySymbol,
				activities: nextMilestoneAlerts.activities,
				criticalSyncNotifications: nextMilestoneAlerts.criticalSyncNotifications,
				milestoneAlertState: nextMilestoneAlerts.milestoneAlertState,
				dayChange: nextDayChange,
				dayChangePercent: nextDayChangePercent,
				pendingSyncCount,
				auditRecords: [
					createAuditRecord({
						id: `audit-${now.getTime()}-${transactionId}`,
						operation: "buy",
						transactionId,
						symbol,
						summary: `Buy recorded for ${symbol}`,
						changedFields: ["quantity", "investedAmount", "acquisitionFees", "tradeDate", "unitPrice"],
						before: null,
						after: {
							quantity: normalized.quantity,
							investedAmount: normalized.investedAmount,
							acquisitionFees: normalized.acquisitionFees,
							tradeDate: normalized.tradeDate,
							unitPrice: normalized.unitPrice
						},
						beforePosition,
						afterPosition,
						deltas: createAuditDelta({
							portfolioValue: nextDayChange,
							beforePosition,
							afterPosition,
							investedAmount: normalized.investedAmount,
							acquisitionFees: normalized.acquisitionFees
						}),
						timestamp: now.toISOString()
					}),
					...currentState.auditRecords
				],
				isLocalActionPending: false,
				isDataStale: false,
				refreshError: null,
				lastUpdatedAt: now.toISOString()
			});

			const nextState = get();
			await persistAccountSyncArtifacts({
				session: nextState.authSession,
				state: nextState
			});

			return {
				success: true,
				pendingSync: isPendingSync,
				message: isPendingSync ? "Buy transaction saved locally. Pending sync after reconnect." : "Buy transaction saved and synced."
			};
		} catch {
			set({ isLocalActionPending: false });

			return { success: false, error: "Unable to save transaction right now. Please retry." };
		}
	},
	addSellTransaction: async (input) => {
		const symbol = input.symbol.trim().toUpperCase();
		const normalized = normalizeSellTransactionValues({
			quantity: input.quantity,
			proceeds: input.proceeds,
			tradeDate: input.tradeDate
		});
		const currentState = get();
		const holding = currentState.holdings.find((item) => item.symbol === symbol);
		const validationError = getSellTransactionValidationError({
			symbol,
			quantity: normalized.quantity,
			proceeds: normalized.proceeds,
			tradeDate: normalized.tradeDate,
			availableQuantity: holding?.shares ?? 0
		});

		if (validationError) {
			return { success: false, error: validationError };
		}

		set({ isLocalActionPending: true });

		try {
			await delay(220);

			const stateBeforeSell = get();
			const isPendingSync = stateBeforeSell.isOffline;
			const sellingHolding = stateBeforeSell.holdings.find((item) => item.symbol === symbol);
			const beforePosition = createPositionSnapshot(sellingHolding, stateBeforeSell.totalValue);

			if (!sellingHolding) {
				set({ isLocalActionPending: false });
				return { success: false, error: "Holding no longer exists for this symbol." };
			}

			const averageCostPerShare = sellingHolding.shares > 0 ? sellingHolding.costBasis / sellingHolding.shares : 0;
			const costBasisDisposed = roundCurrency(averageCostPerShare * normalized.quantity);
			const realizedGainLoss = roundCurrency(normalized.proceeds - costBasisDisposed);
			const transactionId = `sell-${Date.now()}`;
			const sellTransaction: SellTransactionRecord = {
				id: transactionId,
				symbol,
				quantity: normalized.quantity,
				proceeds: normalized.proceeds,
				tradeDate: normalized.tradeDate,
				unitPrice: normalized.unitPrice,
				costBasisDisposed,
				realizedGainLoss,
				createdAt: new Date().toISOString(),
				syncStatus: isPendingSync ? "pending" : "success"
			};
			const nextSellTransactions = [sellTransaction, ...stateBeforeSell.sellTransactions];
			const portfolioSnapshot = recomputeFromTransactions({
				startingHoldings: createValuationBaselineHoldings(stateBeforeSell.holdings),
				transactions: stateBeforeSell.transactions,
				sellTransactions: nextSellTransactions
			});
			const afterPosition = createPositionSnapshot(
				portfolioSnapshot.holdings.find((item) => item.symbol === symbol),
				portfolioSnapshot.totalValue
			) ?? createEmptyPositionSnapshot(normalized.unitPrice);
			const realizedTotals = deriveRealizedTotalsFromSellTransactions(nextSellTransactions);
			const canonicalPerformance = deriveCanonicalPerformanceSummary({
				holdings: portfolioSnapshot.holdings as PricingAwareHolding[],
				realizedGainLoss: realizedTotals.realizedGainLoss,
				realizedCostBasis: realizedTotals.realizedCostBasis,
				realizedGainLossBySymbol: realizedTotals.realizedGainLossBySymbol
			});
			const now = new Date();
			const pendingSyncCount = countPendingSyncItems(stateBeforeSell.transactions, nextSellTransactions, stateBeforeSell.guardedOfflineQueue);
			const nextDayChange = roundCurrency(portfolioSnapshot.totalValue - stateBeforeSell.totalValue);
			const nextDayChangePercent = stateBeforeSell.totalValue > 0 ? roundCurrency((nextDayChange / stateBeforeSell.totalValue) * 100) : 0;
			const nextCombinedGainLossPercent = canonicalPerformance.combinedGainLossPercent;
			const nextMilestoneAlerts = evaluateMilestoneAlertEvents({
				previousSnapshot: toMilestoneAlertSnapshot(stateBeforeSell),
				nextSnapshot: {
					totalValue: portfolioSnapshot.totalValue,
					dayChangePercent: nextDayChangePercent,
					combinedGainLossPercent: nextCombinedGainLossPercent
				},
				milestoneAlertState: stateBeforeSell.milestoneAlertState,
				occurredAt: now.toISOString(),
				activities: [
					{
						id: `activity-${now.getTime()}`,
						title: isPendingSync ? `Sell queued for ${symbol}` : `Sell recorded for ${symbol}`,
						detail: isPendingSync
							? `Saved locally with ${normalized.quantity.toFixed(4)} shares for $${normalized.proceeds.toFixed(2)}. It will sync after reconnect.`
							: `Sold ${normalized.quantity.toFixed(4)} shares for $${normalized.proceeds.toFixed(2)} and realized $${realizedGainLoss.toFixed(2)}.`,
						timestamp: formatRelativeTimestamp(now)
					},
					...stateBeforeSell.activities
				],
				criticalSyncNotifications: stateBeforeSell.criticalSyncNotifications
			});

			set({
				...portfolioSnapshot,
				...canonicalPerformance,
				transactions: stateBeforeSell.transactions,
				sellTransactions: nextSellTransactions,
				realizedGainLoss: realizedTotals.realizedGainLoss,
				realizedCostBasis: realizedTotals.realizedCostBasis,
				realizedGainLossPercent: realizedTotals.realizedGainLossPercent,
				realizedGainLossBySymbol: realizedTotals.realizedGainLossBySymbol,
				activities: nextMilestoneAlerts.activities,
				criticalSyncNotifications: nextMilestoneAlerts.criticalSyncNotifications,
				milestoneAlertState: nextMilestoneAlerts.milestoneAlertState,
				dayChange: nextDayChange,
				dayChangePercent: nextDayChangePercent,
				pendingSyncCount,
				auditRecords: [
					createAuditRecord({
						id: `audit-${now.getTime()}-${transactionId}`,
						operation: "sell",
						transactionId,
						symbol,
						summary: `Sell recorded for ${symbol}`,
						changedFields: ["quantity", "investedAmount", "acquisitionFees", "tradeDate", "unitPrice"],
						before: null,
						after: {
							quantity: normalized.quantity,
							investedAmount: normalized.proceeds,
							acquisitionFees: 0,
							tradeDate: normalized.tradeDate,
							unitPrice: normalized.unitPrice
						},
						beforePosition,
						afterPosition,
						deltas: createAuditDelta({
							portfolioValue: nextDayChange,
							beforePosition,
							afterPosition,
							proceeds: normalized.proceeds,
							realizedGainLoss
						}),
						timestamp: now.toISOString()
					}),
					...stateBeforeSell.auditRecords
				],
				isLocalActionPending: false,
				isDataStale: false,
				refreshError: null,
				lastUpdatedAt: now.toISOString()
			});

			const nextState = get();
			await persistAccountSyncArtifacts({
				session: nextState.authSession,
				state: nextState
			});

			return {
				success: true,
				pendingSync: isPendingSync,
				message: isPendingSync ? "Sell transaction saved locally. Pending sync after reconnect." : "Sell transaction saved and synced."
			};
		} catch {
			set({ isLocalActionPending: false });
			return { success: false, error: "Unable to save sell transaction right now. Please retry." };
		}
	},
	editTransaction: async (input) => {
		const transactionId = input.transactionId.trim();

		if (!transactionId) {
			return { success: false, error: "Select a transaction to edit." };
		}

		set({ isLocalActionPending: true });

		try {
			await delay(200);

			const currentState = get();

			if (currentState.isOffline && !input.offlineGuardAcknowledged) {
				set({ isLocalActionPending: false });
				return {
					success: false,
					error: "Offline guardrail: editing transaction metadata can affect cost basis history before sync. Confirm to continue.",
					guardrail: {
						class: "guarded",
						requiresConfirmation: true,
						retryGuidance: "Review the risk note and confirm edit to queue this guarded action offline."
					}
				};
			}

			const existingTransaction = currentState.transactions.find((transaction) => transaction.id === transactionId);

			if (!existingTransaction) {
				set({ isLocalActionPending: false });
				return { success: false, error: "Transaction no longer exists." };
			}

			const normalized = normalizeTransactionValues({
				quantity: input.quantity,
				investedAmount: input.investedAmount,
				acquisitionFees: input.acquisitionFees,
				tradeDate: input.tradeDate
			});

			const validationError = getTransactionValidationError({
				symbol: existingTransaction.symbol,
				quantity: normalized.quantity,
				investedAmount: normalized.investedAmount,
				acquisitionFees: normalized.acquisitionFees,
				tradeDate: normalized.tradeDate
			});

			if (validationError) {
				set({ isLocalActionPending: false });
				return { success: false, error: validationError };
			}

			const beforePosition = createPositionSnapshot(
				currentState.holdings.find((holding) => holding.symbol === existingTransaction.symbol),
				currentState.totalValue
			);

			const updatedTransaction = {
				...existingTransaction,
				quantity: normalized.quantity,
				investedAmount: normalized.investedAmount,
				acquisitionFees: normalized.acquisitionFees,
				tradeDate: normalized.tradeDate,
				unitPrice: normalized.unitPrice,
				syncStatus:
					currentState.isOffline || isTransactionQueued(existingTransaction.syncStatus)
						? "pending"
						: "success"
			};
			const nextTransactions = currentState.transactions.map((transaction) =>
				transaction.id === transactionId ? updatedTransaction : transaction
			);
			const portfolioSnapshot = recomputeFromTransactions({
				startingHoldings: createValuationBaselineHoldings(currentState.holdings),
				transactions: nextTransactions,
				sellTransactions: currentState.sellTransactions
			});
			const afterPosition = createPositionSnapshot(
				portfolioSnapshot.holdings.find((holding) => holding.symbol === updatedTransaction.symbol),
				portfolioSnapshot.totalValue
			) ?? createEmptyPositionSnapshot(updatedTransaction.unitPrice);
			const realizedTotals = deriveRealizedTotalsFromSellTransactions(currentState.sellTransactions);
			const canonicalPerformance = deriveCanonicalPerformanceSummary({
				holdings: portfolioSnapshot.holdings as PricingAwareHolding[],
				realizedGainLoss: realizedTotals.realizedGainLoss,
				realizedCostBasis: realizedTotals.realizedCostBasis,
				realizedGainLossBySymbol: realizedTotals.realizedGainLossBySymbol
			});
			const changedFields = getChangedFields(existingTransaction, updatedTransaction);

			if (changedFields.length === 0) {
				set({ isLocalActionPending: false });
				return { success: false, error: "No changes detected for this transaction." };
			}

			const now = new Date();
			const guardedQueueEntry: GuardedOfflineQueueEntry | null = currentState.isOffline
				? {
					id: `guarded-${now.getTime()}-${transactionId}`,
					actionType: "transaction.update",
					actionClass: "guarded",
					status: "pending",
					symbol: updatedTransaction.symbol,
					riskNote: "Editing transaction metadata while offline can temporarily diverge valuation history until sync succeeds.",
					createdAt: now.toISOString(),
					auditMetadata: {
						transactionId,
						before: {
							quantity: existingTransaction.quantity,
							investedAmount: existingTransaction.investedAmount,
							acquisitionFees: existingTransaction.acquisitionFees,
							tradeDate: existingTransaction.tradeDate,
							unitPrice: existingTransaction.unitPrice
						},
						after: {
							quantity: updatedTransaction.quantity,
							investedAmount: updatedTransaction.investedAmount,
							acquisitionFees: updatedTransaction.acquisitionFees,
							tradeDate: updatedTransaction.tradeDate,
							unitPrice: updatedTransaction.unitPrice
						},
						beforePosition,
						afterPosition
					}
				}
				: null;
			const nextGuardedQueue = guardedQueueEntry ? [guardedQueueEntry, ...currentState.guardedOfflineQueue] : currentState.guardedOfflineQueue;
			const pendingSyncCount = countPendingSyncItems(nextTransactions, currentState.sellTransactions, nextGuardedQueue);
			const nextDayChange = roundCurrency(portfolioSnapshot.totalValue - currentState.totalValue);
			const nextDayChangePercent = currentState.totalValue > 0 ? roundCurrency((nextDayChange / currentState.totalValue) * 100) : 0;
			const nextCombinedGainLossPercent = canonicalPerformance.combinedGainLossPercent;
			const nextMilestoneAlerts = evaluateMilestoneAlertEvents({
				previousSnapshot: toMilestoneAlertSnapshot(currentState),
				nextSnapshot: {
					totalValue: portfolioSnapshot.totalValue,
					dayChangePercent: nextDayChangePercent,
					combinedGainLossPercent: nextCombinedGainLossPercent
				},
				milestoneAlertState: currentState.milestoneAlertState,
				occurredAt: now.toISOString(),
				activities: [
					{
						id: `activity-${now.getTime()}-${transactionId}`,
						title: updatedTransaction.syncStatus === "pending" ? `Transaction queued for ${updatedTransaction.symbol}` : `Transaction edited for ${updatedTransaction.symbol}`,
						detail: updatedTransaction.syncStatus === "pending"
							? `Updated fields: ${changedFields.join(", ")}. Changes will sync after reconnect.`
							: `Updated fields: ${changedFields.join(", ")}.`,
						timestamp: formatRelativeTimestamp(now)
					},
					...currentState.activities
				],
				criticalSyncNotifications: currentState.criticalSyncNotifications
			});

			set({
				...portfolioSnapshot,
				...canonicalPerformance,
				transactions: nextTransactions,
				sellTransactions: currentState.sellTransactions,
				guardedOfflineQueue: nextGuardedQueue,
				realizedGainLoss: realizedTotals.realizedGainLoss,
				realizedCostBasis: realizedTotals.realizedCostBasis,
				realizedGainLossPercent: realizedTotals.realizedGainLossPercent,
				realizedGainLossBySymbol: realizedTotals.realizedGainLossBySymbol,
				activities: nextMilestoneAlerts.activities,
				criticalSyncNotifications: nextMilestoneAlerts.criticalSyncNotifications,
				milestoneAlertState: nextMilestoneAlerts.milestoneAlertState,
				dayChange: nextDayChange,
				dayChangePercent: nextDayChangePercent,
				pendingSyncCount,
				isLocalActionPending: false,
				lastUpdatedAt: now.toISOString(),
				isDataStale: false,
				refreshError: null,
				auditRecords: [
					createAuditRecord({
						id: `audit-${now.getTime()}-${transactionId}`,
						operation: "edit",
						transactionId,
						symbol: updatedTransaction.symbol,
						summary: `Transaction edited for ${updatedTransaction.symbol}`,
						changedFields,
						before: {
							quantity: existingTransaction.quantity,
							investedAmount: existingTransaction.investedAmount,
							acquisitionFees: existingTransaction.acquisitionFees,
							tradeDate: existingTransaction.tradeDate,
							unitPrice: existingTransaction.unitPrice
						},
						after: {
							quantity: updatedTransaction.quantity,
							investedAmount: updatedTransaction.investedAmount,
							acquisitionFees: updatedTransaction.acquisitionFees,
							tradeDate: updatedTransaction.tradeDate,
							unitPrice: updatedTransaction.unitPrice
						},
						beforePosition,
						afterPosition,
						deltas: createAuditDelta({
							portfolioValue: nextDayChange,
							beforePosition,
							afterPosition,
							investedAmount: updatedTransaction.investedAmount - existingTransaction.investedAmount,
							acquisitionFees: updatedTransaction.acquisitionFees - existingTransaction.acquisitionFees
						}),
						timestamp: now.toISOString()
					}),
					...currentState.auditRecords
				]
			});

			const nextState = get();
			await persistAccountSyncArtifacts({
				session: nextState.authSession,
				state: nextState
			});

			return {
				success: true,
				pendingSync: updatedTransaction.syncStatus === "pending",
				message: updatedTransaction.syncStatus === "pending" ? "Guarded edit queued locally. Pending sync after reconnect." : "Transaction updated and synced."
			};
		} catch {
			set({ isLocalActionPending: false });
			return { success: false, error: "Unable to edit transaction right now. Please retry." };
		}
	},
	deleteTransaction: async (transactionId, options) => {
		const normalizedTransactionId = transactionId.trim();

		if (!normalizedTransactionId) {
			return { success: false, error: "Select a transaction to delete." };
		}

		set({ isLocalActionPending: true });

		try {
			await delay(180);

			const currentState = get();

			if (currentState.isOffline && !options?.offlineGuardAcknowledged) {
				set({ isLocalActionPending: false });
				return {
					success: false,
					error: "Offline guardrail: deleting a transaction is irreversible before sync and requires explicit confirmation.",
					guardrail: {
						class: "guarded",
						requiresConfirmation: true,
						retryGuidance: "Confirm delete to queue this guarded action offline, or reconnect first."
					}
				};
			}

			const transaction = currentState.transactions.find((item) => item.id === normalizedTransactionId);

			if (!transaction) {
				set({ isLocalActionPending: false });
				return { success: false, error: "Transaction no longer exists." };
			}

			const nextTransactions = currentState.transactions.filter((item) => item.id !== normalizedTransactionId);
			const portfolioSnapshot = recomputeFromTransactions({
				startingHoldings: createValuationBaselineHoldings(currentState.holdings),
				transactions: nextTransactions,
				sellTransactions: currentState.sellTransactions
			});
			const beforePosition = createPositionSnapshot(
				transaction ? currentState.holdings.find((holding) => holding.symbol === transaction.symbol) : undefined,
				currentState.totalValue
			);
			const afterPosition = createPositionSnapshot(
				portfolioSnapshot.holdings.find((holding) => holding.symbol === transaction.symbol),
				portfolioSnapshot.totalValue
			) ?? createEmptyPositionSnapshot(transaction.unitPrice);
			const realizedTotals = deriveRealizedTotalsFromSellTransactions(currentState.sellTransactions);
			const canonicalPerformance = deriveCanonicalPerformanceSummary({
				holdings: portfolioSnapshot.holdings as PricingAwareHolding[],
				realizedGainLoss: realizedTotals.realizedGainLoss,
				realizedCostBasis: realizedTotals.realizedCostBasis,
				realizedGainLossBySymbol: realizedTotals.realizedGainLossBySymbol
			});
			const now = new Date();
			const guardedQueueEntry: GuardedOfflineQueueEntry | null = currentState.isOffline
				? {
					id: `guarded-${now.getTime()}-${normalizedTransactionId}`,
					actionType: "transaction.delete",
					actionClass: "guarded",
					status: "pending",
					symbol: transaction.symbol,
					riskNote: "Deleting a transaction offline removes local history before cloud confirmation.",
					createdAt: now.toISOString(),
					auditMetadata: {
						transactionId: normalizedTransactionId,
						before: {
							quantity: transaction.quantity,
							investedAmount: transaction.investedAmount,
							acquisitionFees: transaction.acquisitionFees,
							tradeDate: transaction.tradeDate,
							unitPrice: transaction.unitPrice
						},
						after: null,
						beforePosition,
						afterPosition
					}
				}
				: null;
			const nextGuardedQueue = guardedQueueEntry ? [guardedQueueEntry, ...currentState.guardedOfflineQueue] : currentState.guardedOfflineQueue;
			const pendingSyncCount = countPendingSyncItems(nextTransactions, currentState.sellTransactions, nextGuardedQueue);
			const nextDayChange = roundCurrency(portfolioSnapshot.totalValue - currentState.totalValue);
			const nextDayChangePercent = currentState.totalValue > 0 ? roundCurrency((nextDayChange / currentState.totalValue) * 100) : 0;
			const nextCombinedGainLossPercent = canonicalPerformance.combinedGainLossPercent;
			const nextMilestoneAlerts = evaluateMilestoneAlertEvents({
				previousSnapshot: toMilestoneAlertSnapshot(currentState),
				nextSnapshot: {
					totalValue: portfolioSnapshot.totalValue,
					dayChangePercent: nextDayChangePercent,
					combinedGainLossPercent: nextCombinedGainLossPercent
				},
				milestoneAlertState: currentState.milestoneAlertState,
				occurredAt: now.toISOString(),
				activities: [
					{
						id: `activity-${now.getTime()}-${normalizedTransactionId}`,
						title: `Transaction deleted for ${transaction.symbol}`,
						detail: `Removed ${transaction.quantity.toFixed(4)} shares from recorded buys.`,
						timestamp: formatRelativeTimestamp(now)
					},
					...currentState.activities
				],
				criticalSyncNotifications: currentState.criticalSyncNotifications
			});

			set({
				...portfolioSnapshot,
				...canonicalPerformance,
				transactions: nextTransactions,
				sellTransactions: currentState.sellTransactions,
				guardedOfflineQueue: nextGuardedQueue,
				realizedGainLoss: realizedTotals.realizedGainLoss,
				realizedCostBasis: realizedTotals.realizedCostBasis,
				realizedGainLossPercent: realizedTotals.realizedGainLossPercent,
				realizedGainLossBySymbol: realizedTotals.realizedGainLossBySymbol,
				activities: nextMilestoneAlerts.activities,
				criticalSyncNotifications: nextMilestoneAlerts.criticalSyncNotifications,
				milestoneAlertState: nextMilestoneAlerts.milestoneAlertState,
				dayChange: nextDayChange,
				dayChangePercent: nextDayChangePercent,
				pendingSyncCount,
				isLocalActionPending: false,
				lastUpdatedAt: now.toISOString(),
				isDataStale: false,
				refreshError: null,
				auditRecords: [
					createAuditRecord({
						id: `audit-${now.getTime()}-${normalizedTransactionId}`,
						operation: "delete",
						transactionId: normalizedTransactionId,
						symbol: transaction.symbol,
						summary: `Transaction deleted for ${transaction.symbol}`,
						changedFields: ["quantity", "investedAmount", "acquisitionFees", "tradeDate", "unitPrice"],
						before: {
							quantity: transaction.quantity,
							investedAmount: transaction.investedAmount,
							acquisitionFees: transaction.acquisitionFees,
							tradeDate: transaction.tradeDate,
							unitPrice: transaction.unitPrice
						},
						after: null,
						beforePosition,
						afterPosition,
						deltas: createAuditDelta({
							portfolioValue: nextDayChange,
							beforePosition,
							afterPosition
						}),
						timestamp: now.toISOString()
					}),
					...currentState.auditRecords
				]
			});

			const nextState = get();
			await persistAccountSyncArtifacts({
				session: nextState.authSession,
				state: nextState
			});

			return {
				success: true,
				pendingSync: currentState.isOffline,
				message: currentState.isOffline ? "Guarded delete queued locally. Pending sync after reconnect." : "Transaction deleted and synced."
			};
		} catch {
			set({ isLocalActionPending: false });
			return { success: false, error: "Unable to delete transaction right now. Please retry." };
		}
	},
	retryFailedQueueDispatch: async () => {
		const stateBeforeRetry = get();

		if (!hasAuthenticatedSession(stateBeforeRetry.authSession)) {
			set({
				sessionGuardMessage: "Retry blocked. Sign in to restore and retry queued sync operations.",
				refreshError: "Retry blocked without authenticated session."
			});
			return {
				success: false,
				message: "Authenticate before retrying failed operations.",
				retriedCount: 0
			};
		}

		if (stateBeforeRetry.isOffline) {
			return {
				success: false,
				message: "Reconnect first, then retry failed operations.",
				retriedCount: 0
			};
		}

		if (stateBeforeRetry.isSyncDispatching) {
			return {
				success: false,
				message: "Queue dispatch is already running.",
				retriedCount: 0
			};
		}

		const latestFailureByOperation = getLatestFailedTelemetryByOperation(stateBeforeRetry.syncTelemetryRecords);

		const failedBuyCount = stateBeforeRetry.transactions.filter((transaction) => transaction.syncStatus === "failed").length;
		const failedSellCount = stateBeforeRetry.sellTransactions.filter((transaction) => transaction.syncStatus === "failed").length;
		const failedGuardedCount = stateBeforeRetry.guardedOfflineQueue.filter((entry) => entry.status === "failed").length;
		const totalFailedCount = failedBuyCount + failedSellCount + failedGuardedCount;

		const recoverableBuyCount = stateBeforeRetry.transactions.filter((transaction) => {
			if (transaction.syncStatus !== "failed") {
				return false;
			}

			const key = getOperationTraceKey("buy", transaction.id);
			return isRecoverableFailure(latestFailureByOperation.get(key));
		}).length;
		const recoverableSellCount = stateBeforeRetry.sellTransactions.filter((transaction) => {
			if (transaction.syncStatus !== "failed") {
				return false;
			}

			const key = getOperationTraceKey("sell", transaction.id);
			return isRecoverableFailure(latestFailureByOperation.get(key));
		}).length;
		const recoverableGuardedCount = stateBeforeRetry.guardedOfflineQueue.filter((entry) => {
			if (entry.status !== "failed") {
				return false;
			}

			const key = getOperationTraceKey("guarded", entry.id);
			return isRecoverableFailure(latestFailureByOperation.get(key));
		}).length;

		const retriedCount = recoverableBuyCount + recoverableSellCount + recoverableGuardedCount;
		const skippedNonRecoverableCount = Math.max(totalFailedCount - retriedCount, 0);

		if (retriedCount === 0) {
			return {
				success: false,
				message: totalFailedCount > 0
					? "Failed operations are currently non-recoverable. Resolve root cause before retrying."
					: "No failed queued operations to retry.",
				retriedCount: 0
			};
		}

		const retryStartedAt = new Date();
		const retryDispatchCycleId = createTraceId("retry-cycle");
		const retryTraceId = createTraceId("retry-trace");
		const retryStartedNotification = createCriticalSyncNotification({
			kind: "recovery-started",
			message: `Retrying ${retriedCount} recoverable sync operation${retriedCount === 1 ? "" : "s"}${skippedNonRecoverableCount > 0 ? ` while ${skippedNonRecoverableCount} non-recoverable item${skippedNonRecoverableCount === 1 ? " remains" : "s remain"} unchanged.` : "."}`,
			context: {
				retriedCount,
				skippedNonRecoverableCount,
				totalFailedCount
			},
			occurredAt: retryStartedAt.toISOString()
		});

		set((state) => {
			const retryTelemetryRecords: SyncTelemetryRecord[] = [];
			const nextTransactions = state.transactions.map((transaction) => {
				if (transaction.syncStatus !== "failed") {
					return transaction;
				}

				const key = getOperationTraceKey("buy", transaction.id);
				const latestFailure = latestFailureByOperation.get(key);

				if (!isRecoverableFailure(latestFailure)) {
					return transaction;
				}

				retryTelemetryRecords.push({
					id: createTraceId("telemetry"),
					traceId: retryTraceId,
					dispatchCycleId: retryDispatchCycleId,
					operationId: transaction.id,
					operationKind: "buy",
					status: "pending",
					errorCategory: latestFailure?.errorCategory,
					retryable: true,
					errorCode: latestFailure?.errorCode,
					errorMessage: latestFailure?.errorMessage,
					attempt: (latestFailure?.attempt ?? 0) + 1,
					occurredAt: retryStartedAt.toISOString(),
					queueDepth: retriedCount,
					remainingPending: 0
				});

				return { ...transaction, syncStatus: "pending" as const };
			});
			const nextSellTransactions = state.sellTransactions.map((transaction) => {
				if (transaction.syncStatus !== "failed") {
					return transaction;
				}

				const key = getOperationTraceKey("sell", transaction.id);
				const latestFailure = latestFailureByOperation.get(key);

				if (!isRecoverableFailure(latestFailure)) {
					return transaction;
				}

				retryTelemetryRecords.push({
					id: createTraceId("telemetry"),
					traceId: retryTraceId,
					dispatchCycleId: retryDispatchCycleId,
					operationId: transaction.id,
					operationKind: "sell",
					status: "pending",
					errorCategory: latestFailure?.errorCategory,
					retryable: true,
					errorCode: latestFailure?.errorCode,
					errorMessage: latestFailure?.errorMessage,
					attempt: (latestFailure?.attempt ?? 0) + 1,
					occurredAt: retryStartedAt.toISOString(),
					queueDepth: retriedCount,
					remainingPending: 0
				});

				return { ...transaction, syncStatus: "pending" as const };
			});
			const nextGuardedQueue = state.guardedOfflineQueue.map((entry) => {
				if (entry.status !== "failed") {
					return entry;
				}

				const key = getOperationTraceKey("guarded", entry.id);
				const latestFailure = latestFailureByOperation.get(key);

				if (!isRecoverableFailure(latestFailure)) {
					return entry;
				}

				retryTelemetryRecords.push({
					id: createTraceId("telemetry"),
					traceId: retryTraceId,
					dispatchCycleId: retryDispatchCycleId,
					operationId: entry.id,
					operationKind: "guarded",
					status: "pending",
					errorCategory: latestFailure?.errorCategory,
					retryable: true,
					errorCode: latestFailure?.errorCode,
					errorMessage: latestFailure?.errorMessage,
					attempt: (latestFailure?.attempt ?? 0) + 1,
					occurredAt: retryStartedAt.toISOString(),
					queueDepth: retriedCount,
					remainingPending: 0
				});

				return { ...entry, status: "pending" as const };
			});

			const nextPendingSyncCount = countPendingSyncItems(nextTransactions, nextSellTransactions, nextGuardedQueue);
			const normalizedRetryTelemetryRecords = retryTelemetryRecords.map((record) => ({
				...record,
				remainingPending: nextPendingSyncCount
			}));

			return {
				transactions: nextTransactions,
				sellTransactions: nextSellTransactions,
				guardedOfflineQueue: nextGuardedQueue,
				pendingSyncCount: nextPendingSyncCount,
				syncTelemetryRecords: [...normalizedRetryTelemetryRecords, ...state.syncTelemetryRecords].slice(0, 400),
				criticalSyncNotifications: appendCriticalSyncNotification({
					existing: state.criticalSyncNotifications,
					notification: retryStartedNotification
				}),
				activities: [
					{
						id: `activity-${retryStartedAt.getTime()}-dispatch-retry`,
						title: retriedCount === 1 ? "Retry started for failed queued write" : "Retry started for failed queued writes",
						detail: skippedNonRecoverableCount > 0
							? `Retrying ${retriedCount} recoverable failed operation${retriedCount === 1 ? "" : "s"}; ${skippedNonRecoverableCount} non-recoverable operation${skippedNonRecoverableCount === 1 ? " was" : "s were"} left unchanged to prevent status regression.`
							: `Retrying ${retriedCount} failed operation${retriedCount === 1 ? "" : "s"} while preserving already synced writes.`,
						timestamp: formatRelativeTimestamp(retryStartedAt)
					},
					...state.activities
				],
				refreshError: skippedNonRecoverableCount > 0
					? `${skippedNonRecoverableCount} failed operation${skippedNonRecoverableCount === 1 ? "" : "s"} are non-recoverable and require manual resolution before retry.`
					: null,
				isDataStale: true,
				lastUpdatedAt: retryStartedAt.toISOString()
			};
		});

		const retryState = get();
		await persistAccountSyncArtifacts({
			session: retryState.authSession,
			state: retryState
		});

		get().setOffline(false);

		return {
			success: true,
			message: retriedCount === 1 ? "Retry started for 1 failed operation." : `Retry started for ${retriedCount} failed operations.`,
			retriedCount
		};
	},
	setLocalActionPending: (isLocalActionPending) => set({ isLocalActionPending }),
	setOffline: (isOffline) => {
		const currentState = get();
		const queuedPendingCount = countPendingSyncItems(currentState.transactions, currentState.sellTransactions, currentState.guardedOfflineQueue);

		if (currentState.isOffline === isOffline && !(isOffline === false && queuedPendingCount > 0 && !currentState.isSyncDispatching)) {
			return;
		}

		if (isOffline) {
			set({ isOffline: true });
			return;
		}

		if (!hasAuthenticatedSession(currentState.authSession)) {
			set({
				isOffline: false,
				isSyncDispatching: false,
				sessionGuardMessage: "Reconnect sync blocked. Authenticate to dispatch queued operations.",
				refreshError: queuedPendingCount > 0
					? "Queued operations are account-scoped and require authentication before dispatch."
					: "Sync requires an authenticated session.",
				isDataStale: queuedPendingCount > 0,
				pendingSyncCount: queuedPendingCount
			});
			return;
		}

		if (
			!isOffline &&
			currentState.notificationPreferences.pendingPermissionChange?.status === "pending"
		) {
			const now = new Date().toISOString();
			const requestedPermission = currentState.notificationPreferences.pendingPermissionChange.requestedPermission;

			set((state) => {
				const resolvedNotificationState = applyPendingNotificationPermissionChange({
					notificationState: state.notificationPreferences,
					now
				});

				return {
					notificationPreferences: resolvedNotificationState,
					activities: [
						{
							id: `activity-${Date.now()}-notification-permission-applied`,
							title: "Queued notification permission applied",
							detail: `Applied queued permission change to ${requestedPermission} after reconnect.`,
							timestamp: formatRelativeTimestamp(new Date(now))
						},
						...state.activities
					],
					lastUpdatedAt: now
				};
			});

			void (async () => {
				const nextState = get();
				await persistAccountSyncArtifacts({
					session: nextState.authSession,
					state: nextState
				});
			})();
		}

		const stateForReconnect = get();
		const normalizedQueueState = normalizeSyncingEntriesForReconnect(stateForReconnect);

		if (normalizedQueueState.changed) {
			const normalizedPendingCount = countPendingSyncItems(
				normalizedQueueState.nextTransactions,
				normalizedQueueState.nextSellTransactions,
				normalizedQueueState.nextGuardedQueue
			);

			set({
				transactions: normalizedQueueState.nextTransactions,
				sellTransactions: normalizedQueueState.nextSellTransactions,
				guardedOfflineQueue: normalizedQueueState.nextGuardedQueue,
				pendingSyncCount: normalizedPendingCount
			});
		}

		const stateAfterNormalization = get();
		const normalizedPendingCount = countPendingSyncItems(
			stateAfterNormalization.transactions,
			stateAfterNormalization.sellTransactions,
			stateAfterNormalization.guardedOfflineQueue
		);

		if (normalizedPendingCount === 0) {
			set({ isOffline: false, isSyncDispatching: false, isDataStale: false, refreshError: null });
			return;
		}

		if (stateAfterNormalization.isSyncDispatching) {
			set({ isOffline: false });
			return;
		}

		const queue = buildDispatchQueue(stateAfterNormalization);

		if (queue.length === 0) {
			set({ isOffline: false, isSyncDispatching: false, isDataStale: false, refreshError: null, pendingSyncCount: 0 });
			return;
		}

		const now = new Date();

		set({
			isOffline: false,
			isSyncDispatching: true,
			pendingSyncCount: normalizedPendingCount,
			activities: [
				{
					id: `activity-${now.getTime()}-dispatch-start`,
					title: normalizedPendingCount === 1 ? "Queued write dispatch started" : "Queued writes dispatch started",
					detail: `Reconnect detected. Dispatching ${normalizedPendingCount} queued write${normalizedPendingCount === 1 ? "" : "s"} in deterministic order.`,
					timestamp: formatRelativeTimestamp(now)
				},
				...stateAfterNormalization.activities
			],
			isDataStale: true,
			refreshError: null,
			lastUpdatedAt: now.toISOString()
		});

		void (async () => {
			let successCount = 0;
			let failedCount = 0;
			let recoveredCount = 0;
			const failureCategoryCounts: Record<SyncFailureCategory, number> = {
				network: 0,
				auth: 0,
				validation: 0,
				conflict: 0,
				timeout: 0,
				unknown: 0
			};
			const dispatchTraceId = createTraceId("dispatch-trace");
			const dispatchCycleId = createTraceId("dispatch-cycle");
			const authSession = get().authSession;
			const attemptByOperation = new Map<string, number>();

			for (const telemetry of get().syncTelemetryRecords) {
				const key = getOperationTraceKey(telemetry.operationKind, telemetry.operationId);

				if (!attemptByOperation.has(key)) {
					attemptByOperation.set(key, telemetry.attempt);
				}
			}

			const publishProgress = async (
				operation: DispatchableQueueOperation,
				status: CanonicalSyncEventStatus,
				message: string,
				error?: { code: string; message: string; retryable: boolean },
				classifiedError?: ClassifiedSyncError
			) => {
				if (!hasAuthenticatedSession(authSession)) {
					return;
				}

				const operationKey = getOperationTraceKey(operation.kind, operation.id);
				const previousAttempt = attemptByOperation.get(operationKey) ?? 0;
				const attempt = status === "pending" ? previousAttempt + 1 : Math.max(previousAttempt, 1);

				if (status === "pending") {
					attemptByOperation.set(operationKey, attempt);
				}

				const event = buildDispatchProgressEvent({
					session: authSession,
					operation,
					status,
					message,
					error
				});

				set((state) => {
					const remainingPending = countPendingSyncItems(state.transactions, state.sellTransactions, state.guardedOfflineQueue);
					const telemetryRecord: SyncTelemetryRecord = {
						id: createTraceId("telemetry"),
						traceId: dispatchTraceId,
						dispatchCycleId,
						operationId: operation.id,
						operationKind: operation.kind,
						status,
						errorCategory: classifiedError?.category,
						retryable: classifiedError?.retryable ?? error?.retryable ?? true,
						errorCode: classifiedError?.code ?? error?.code,
						errorMessage: classifiedError?.message ?? error?.message,
						attempt,
						occurredAt: event.occurredAt,
						queueDepth: queue.length,
						remainingPending
					};

					return {
						syncProgressStates: [convertEventToProgressState(event), ...state.syncProgressStates].slice(0, 120),
						syncTelemetryRecords: [telemetryRecord, ...state.syncTelemetryRecords].slice(0, 400)
					};
				});

				await appendGoogleDriveSyncProgressLog({
					session: authSession,
					event
				});
			};

			for (const operation of queue) {
				await publishProgress(operation, "pending", `Queued ${operation.kind} operation for ${operation.symbol}.`);
			}

			for (const operation of queue) {
				if (get().isOffline) {
					break;
				}

				set((state) => {
					if (operation.kind === "buy") {
						return {
							transactions: state.transactions.map((transaction) =>
								transaction.id === operation.id && isTransactionQueued(transaction.syncStatus)
									? { ...transaction, syncStatus: "syncing" as const }
									: transaction
							)
						};
					}

					if (operation.kind === "sell") {
						return {
							sellTransactions: state.sellTransactions.map((transaction) =>
								transaction.id === operation.id && isTransactionQueued(transaction.syncStatus)
									? { ...transaction, syncStatus: "syncing" as const }
									: transaction
							)
						};
					}

					return {
						guardedOfflineQueue: state.guardedOfflineQueue.map((entry) =>
							entry.id === operation.id && isGuardedQueueQueued(entry.status)
								? { ...entry, status: "syncing" as const }
								: entry
						)
					};
				});

				await publishProgress(operation, "syncing", `Dispatching ${operation.kind} operation for ${operation.symbol}.`);

				await delay(140);

				if (get().isOffline) {
					set((state) => {
						if (operation.kind === "buy") {
							const nextTransactions = state.transactions.map((transaction) =>
								transaction.id === operation.id && transaction.syncStatus === "syncing"
									? { ...transaction, syncStatus: "pending" as const }
									: transaction
							);

							return {
								transactions: nextTransactions,
								pendingSyncCount: countPendingSyncItems(nextTransactions, state.sellTransactions, state.guardedOfflineQueue)
							};
						}

						if (operation.kind === "sell") {
							const nextSellTransactions = state.sellTransactions.map((transaction) =>
								transaction.id === operation.id && transaction.syncStatus === "syncing"
									? { ...transaction, syncStatus: "pending" as const }
									: transaction
							);

							return {
								sellTransactions: nextSellTransactions,
								pendingSyncCount: countPendingSyncItems(state.transactions, nextSellTransactions, state.guardedOfflineQueue)
							};
						}

						const nextGuardedQueue = state.guardedOfflineQueue.map((entry) =>
							entry.id === operation.id && entry.status === "syncing"
								? { ...entry, status: "pending" as const }
								: entry
						);

						return {
							guardedOfflineQueue: nextGuardedQueue,
							pendingSyncCount: countPendingSyncItems(state.transactions, state.sellTransactions, nextGuardedQueue)
						};
					});

					await publishProgress(operation, "pending", `Dispatch paused for ${operation.kind} ${operation.symbol}; queued for next reconnect cycle.`);
					break;
				}

				try {
					let synced = false;

					set((state) => {
						if (operation.kind === "buy") {
							const nextTransactions = state.transactions.map((transaction) => {
								if (transaction.id !== operation.id || !isTransactionQueued(transaction.syncStatus)) {
									return transaction;
								}

								synced = true;
								return { ...transaction, syncStatus: "success" as const };
							});

							return {
								transactions: nextTransactions,
								pendingSyncCount: countPendingSyncItems(nextTransactions, state.sellTransactions, state.guardedOfflineQueue)
							};
						}

						if (operation.kind === "sell") {
							const nextSellTransactions = state.sellTransactions.map((transaction) => {
								if (transaction.id !== operation.id || !isTransactionQueued(transaction.syncStatus)) {
									return transaction;
								}

								synced = true;
								return { ...transaction, syncStatus: "success" as const };
							});

							return {
								sellTransactions: nextSellTransactions,
								pendingSyncCount: countPendingSyncItems(state.transactions, nextSellTransactions, state.guardedOfflineQueue)
							};
						}

						const nextGuardedQueue = state.guardedOfflineQueue.map((entry) => {
							if (entry.id !== operation.id || !isGuardedQueueQueued(entry.status)) {
								return entry;
							}

							synced = true;
							return { ...entry, status: "success" as const };
						});

						return {
							guardedOfflineQueue: nextGuardedQueue,
							pendingSyncCount: countPendingSyncItems(state.transactions, state.sellTransactions, nextGuardedQueue)
						};
					});

					if (!synced) {
						throw new Error("Queue operation not found during dispatch.");
					}

					successCount += 1;
					const operationKey = getOperationTraceKey(operation.kind, operation.id);
					const attempt = attemptByOperation.get(operationKey) ?? 1;

					if (attempt > 1) {
						recoveredCount += 1;
					}

					await publishProgress(operation, "success", `Synced ${operation.kind} operation for ${operation.symbol}.`);
				} catch (error) {
					failedCount += 1;
					const classifiedError = classifySyncError(error);
					failureCategoryCounts[classifiedError.category] += 1;

					set((state) => {
						if (operation.kind === "buy") {
							const nextTransactions = state.transactions.map((transaction) =>
								transaction.id === operation.id && isTransactionQueued(transaction.syncStatus)
									? { ...transaction, syncStatus: "failed" as const }
									: transaction
							);

							return {
								transactions: nextTransactions,
								pendingSyncCount: countPendingSyncItems(nextTransactions, state.sellTransactions, state.guardedOfflineQueue)
							};
						}

						if (operation.kind === "sell") {
							const nextSellTransactions = state.sellTransactions.map((transaction) =>
								transaction.id === operation.id && isTransactionQueued(transaction.syncStatus)
									? { ...transaction, syncStatus: "failed" as const }
									: transaction
							);

							return {
								sellTransactions: nextSellTransactions,
								pendingSyncCount: countPendingSyncItems(state.transactions, nextSellTransactions, state.guardedOfflineQueue)
							};
						}

						const nextGuardedQueue = state.guardedOfflineQueue.map((entry) =>
							entry.id === operation.id && isGuardedQueueQueued(entry.status)
								? { ...entry, status: "failed" as const }
								: entry
						);

						return {
							guardedOfflineQueue: nextGuardedQueue,
							pendingSyncCount: countPendingSyncItems(state.transactions, state.sellTransactions, nextGuardedQueue)
						};
					});

					await publishProgress(
						operation,
						"failed",
						`Sync failed for ${operation.kind} operation on ${operation.symbol}. Category: ${classifiedError.category}.`,
						{
							code: classifiedError.code,
							message: classifiedError.message,
							retryable: classifiedError.retryable
						},
						classifiedError
					);
				}
			}

			const finishedAt = new Date();
			const stateAfterDispatch = get();
			const remainingPending = countPendingSyncItems(
				stateAfterDispatch.transactions,
				stateAfterDispatch.sellTransactions,
				stateAfterDispatch.guardedOfflineQueue
			);
			const repeatedFailureByOperation = stateAfterDispatch.syncTelemetryRecords
				.filter((record) => record.status === "failed")
				.reduce<Record<string, number>>((summary, record) => {
					const key = getOperationTraceKey(record.operationKind, record.operationId);
					summary[key] = (summary[key] ?? 0) + 1;
					return summary;
				}, {});
			const repeatedFailureCount = Object.values(repeatedFailureByOperation).filter((count) => count >= 2).length;
			const activeFailureCategories = Object.entries(failureCategoryCounts)
				.filter(([, count]) => count > 0)
				.map(([category, count]) => `${category}:${count}`)
				.join(", ");
			const failureNotification = failedCount > 0
				? createCriticalSyncNotification({
					kind: "sync-failure",
					message: `${failedCount} sync operation${failedCount === 1 ? "" : "s"} failed${activeFailureCategories ? ` (${activeFailureCategories})` : ""}. Use Retry failed operations from dashboard sync recovery controls.`,
					context: {
						failedCount,
						successCount,
						repeatedFailureCount,
						categories: activeFailureCategories || "none"
					},
					occurredAt: finishedAt.toISOString()
				})
				: null;
			const recoveryOutcomeNotification = recoveredCount > 0
				? createCriticalSyncNotification({
					kind: "recovery-outcome",
					message: `${recoveredCount} previously failed operation${recoveredCount === 1 ? " was" : "s were"} recovered after retry.` +
						(failedCount > 0 ? ` ${failedCount} operation${failedCount === 1 ? " remains" : "s remain"} failed.` : ""),
					context: {
						recoveredCount,
						remainingFailedCount: failedCount,
						successCount
					},
					occurredAt: finishedAt.toISOString()
				})
				: null;

			set((state) => ({
				isSyncDispatching: false,
				pendingSyncCount: remainingPending,
				isDataStale: remainingPending > 0,
				sessionGuardMessage: null,
				refreshError:
					failedCount > 0
						? `${failedCount} queued write${failedCount === 1 ? "" : "s"} failed to sync. Use Retry failed operations after verifying connectivity.`
						: null,
				activities: [
					{
						id: `activity-${finishedAt.getTime()}-dispatch-finish`,
						title: failedCount > 0 ? "Queued dispatch completed with failures" : "Queued dispatch completed",
						detail:
							failedCount > 0
								? `${successCount} write${successCount === 1 ? "" : "s"} synced, ${failedCount} failed${recoveredCount > 0 ? `, ${recoveredCount} recovered on retry` : ""}.${activeFailureCategories ? ` Categories ${activeFailureCategories}.` : ""}${repeatedFailureCount > 0 ? ` ${repeatedFailureCount} operation${repeatedFailureCount === 1 ? " has" : "s have"} repeated failures.` : ""}`
								: `${successCount} queued write${successCount === 1 ? "" : "s"} synced successfully in deterministic order${recoveredCount > 0 ? ` with ${recoveredCount} recovery outcome${recoveredCount === 1 ? "" : "s"}` : ""}.`,
						timestamp: formatRelativeTimestamp(finishedAt)
					},
					...state.activities
				],
				criticalSyncNotifications: [
					...(failureNotification ? [failureNotification] : []),
					...(recoveryOutcomeNotification ? [recoveryOutcomeNotification] : []),
					...state.criticalSyncNotifications
				].slice(0, 50),
				lastUpdatedAt: finishedAt.toISOString()
			}));

			const afterDispatchState = get();
			await persistAccountSyncArtifacts({
				session: afterDispatchState.authSession,
				state: afterDispatchState
			});

			await persistSecureSessionArtifacts({
				session: afterDispatchState.authSession,
				lastSyncOutcome: failedCount > 0 ? "failed" : "success",
				failedOperationCount: failedCount
			});
		})();
	},
		setDataStale: (isDataStale) => set({ isDataStale }),
		setSelectedAssetClass: (selectedAssetClass) => {
			set({ selectedAssetClass });

			void (async () => {
				const nextState = get();
				await persistAccountSyncArtifacts({
					session: nextState.authSession,
					state: nextState
				});
			})();
		}
	})
);

export async function bootstrapPortfolioStore() {
	const session = await loadAuthenticatedSession();

	if (!session) {
		usePortfolioStore.setState({ isLoading: false });
		return;
	}

	const accountSnapshot = await loadPersistedAccountSnapshot(session.accountId);

	usePortfolioStore.setState({
		...(accountSnapshot ?? createBaselineAccountSnapshot()),
		authSession: session,
		sessionGuardMessage: null,
		isLoading: false
	});
}

function getOperationTraceKey(operationKind: DispatchableQueueOperation["kind"], operationId: string) {
	return `${operationKind}:${operationId}`;
}

function classifySyncError(error: unknown): ClassifiedSyncError {
	const fallback: ClassifiedSyncError = {
		category: "unknown",
		code: "SYNC_DISPATCH_FAILED",
		message: "Unknown sync dispatch failure.",
		retryable: true
	};

	if (error == null) {
		return fallback;
	}

	const message = error instanceof Error ? error.message : String(error);
	const normalized = message.toLowerCase();

	if (normalized.includes("timeout")) {
		return { category: "timeout", code: "SYNC_TIMEOUT", message, retryable: true };
	}

	if (normalized.includes("network") || normalized.includes("offline") || normalized.includes("connect")) {
		return { category: "network", code: "SYNC_NETWORK_ERROR", message, retryable: true };
	}

	if (normalized.includes("auth") || normalized.includes("token") || normalized.includes("forbidden") || normalized.includes("unauthorized")) {
		return { category: "auth", code: "SYNC_AUTH_ERROR", message, retryable: false };
	}

	if (normalized.includes("validation") || normalized.includes("schema") || normalized.includes("invalid")) {
		return { category: "validation", code: "SYNC_VALIDATION_ERROR", message, retryable: false };
	}

	if (normalized.includes("conflict")) {
		return { category: "conflict", code: "SYNC_CONFLICT", message, retryable: true };
	}

	return fallback;
}

function isRecoverableFailure(record: SyncTelemetryRecord | undefined) {
	if (!record) {
		return false;
	}

	return record.status === "failed" && record.retryable;
}

function getLatestFailedTelemetryByOperation(records: SyncTelemetryRecord[]) {
	const latestByOperation = new Map<string, SyncTelemetryRecord>();

	for (const record of records) {
		if (record.status !== "failed") {
			continue;
		}

		const key = getOperationTraceKey(record.operationKind, record.operationId);

		if (!latestByOperation.has(key)) {
			latestByOperation.set(key, record);
		}
	}

	return latestByOperation;
}

const NET_WORTH_MILESTONE_THRESHOLDS = [25000, 50000, 100000, 250000, 500000];
const DRAWDOWN_ALERT_TRIGGER = -5;
const DRAWDOWN_ALERT_RESET = -3;

function createDefaultMilestoneAlertState(): MilestoneAlertState {
	return {
		triggeredSignals: {},
		lastEvaluatedAt: null
	};
}

function toMilestoneAlertSnapshot(state: {
	totalValue: number;
	dayChangePercent: number;
	combinedGainLossPercent: number;
}): MilestoneAlertSnapshot {
	return {
		totalValue: state.totalValue,
		dayChangePercent: state.dayChangePercent,
		combinedGainLossPercent: state.combinedGainLossPercent
	};
}

const milestoneAlertRules: Array<AlertRule<MilestoneAlertSnapshot, MilestoneAlertState, MilestoneAlertEvent>> = [
	{
		id: "net-worth-thresholds",
		evaluate: ({ previousSnapshot, nextSnapshot, state, occurredAt }) => {
			const nextTriggeredSignals = { ...state.triggeredSignals };
			const events: MilestoneAlertEvent[] = [];

			for (const threshold of NET_WORTH_MILESTONE_THRESHOLDS) {
				const signalKey = `net-worth:${threshold}`;

				if (nextTriggeredSignals[signalKey]) {
					continue;
				}

				if (previousSnapshot.totalValue < threshold && nextSnapshot.totalValue >= threshold) {
					nextTriggeredSignals[signalKey] = occurredAt;
					events.push({
						kind: "milestone-net-worth",
						message: `Portfolio crossed $${threshold.toLocaleString()} in total value. Current value is $${nextSnapshot.totalValue.toFixed(2)}.`,
						activityTitle: "Portfolio milestone reached",
						activityDetail: `Total value crossed $${threshold.toLocaleString()} and is now $${nextSnapshot.totalValue.toFixed(2)}.`,
						context: {
							threshold,
							totalValue: nextSnapshot.totalValue,
							combinedGainLossPercent: nextSnapshot.combinedGainLossPercent
						},
						occurredAt
					});
				}
			}

			return {
				events,
				state: {
					triggeredSignals: nextTriggeredSignals,
					lastEvaluatedAt: occurredAt
				}
			};
		}
	},
	{
		id: "drawdown-threshold",
		evaluate: ({ previousSnapshot, nextSnapshot, state, occurredAt }) => {
			const drawdownSignal = "drawdown:active";
			const isActive = Boolean(state.triggeredSignals[drawdownSignal]);

			if (nextSnapshot.dayChangePercent >= DRAWDOWN_ALERT_RESET && isActive) {
				const { [drawdownSignal]: _ignore, ...remainingSignals } = state.triggeredSignals;

				return {
					state: {
						triggeredSignals: remainingSignals,
						lastEvaluatedAt: occurredAt
					}
				};
			}

			const crossedIntoDrawdown =
				previousSnapshot.dayChangePercent > DRAWDOWN_ALERT_TRIGGER &&
				nextSnapshot.dayChangePercent <= DRAWDOWN_ALERT_TRIGGER;

			if (!crossedIntoDrawdown || isActive) {
				return {
					state: {
						...state,
						lastEvaluatedAt: occurredAt
					}
				};
			}

			return {
				events: [{
					kind: "milestone-drawdown",
					message: `Daily change dropped to ${nextSnapshot.dayChangePercent.toFixed(2)}%, crossing the ${DRAWDOWN_ALERT_TRIGGER}% drawdown threshold.`,
					activityTitle: "Drawdown milestone alert",
					activityDetail: `Daily change crossed below ${DRAWDOWN_ALERT_TRIGGER}% and is now ${nextSnapshot.dayChangePercent.toFixed(2)}%.`,
					context: {
						drawdownPercent: nextSnapshot.dayChangePercent,
						triggerThreshold: DRAWDOWN_ALERT_TRIGGER,
						resetThreshold: DRAWDOWN_ALERT_RESET
					},
					occurredAt
				}],
				state: {
					triggeredSignals: {
						...state.triggeredSignals,
						[drawdownSignal]: occurredAt
					},
					lastEvaluatedAt: occurredAt
				}
			};
		}
	}
];

function evaluateMilestoneAlertEvents({
	previousSnapshot,
	nextSnapshot,
	milestoneAlertState,
	occurredAt,
	activities,
	criticalSyncNotifications
}: {
	previousSnapshot: MilestoneAlertSnapshot;
	nextSnapshot: MilestoneAlertSnapshot;
	milestoneAlertState: MilestoneAlertState;
	occurredAt: string;
	activities: typeof portfolioFixtures.activities;
	criticalSyncNotifications: CriticalSyncNotification[];
}) {
	const evaluationResult = evaluateAlertRules({
		rules: milestoneAlertRules,
		previousSnapshot,
		nextSnapshot,
		state: milestoneAlertState,
		occurredAt
	});

	if (evaluationResult.events.length === 0) {
		return {
			activities,
			criticalSyncNotifications,
			milestoneAlertState: evaluationResult.state
		};
	}

	const timestamp = new Date(occurredAt);
	const newActivities = evaluationResult.events.map((event, index) => ({
		id: `activity-${timestamp.getTime()}-milestone-${index}`,
		title: event.activityTitle,
		detail: event.activityDetail,
		timestamp: formatRelativeTimestamp(timestamp)
	}));

	const nextCriticalNotifications = evaluationResult.events.reduce((existingNotifications, event) => {
		const notification = createCriticalSyncNotification({
			kind: event.kind,
			message: event.message,
			context: event.context,
			occurredAt: event.occurredAt
		});

		return appendCriticalSyncNotification({
			existing: existingNotifications,
			notification
		});
	}, criticalSyncNotifications);

	return {
		activities: [...newActivities, ...activities],
		criticalSyncNotifications: nextCriticalNotifications,
		milestoneAlertState: evaluationResult.state
	};
}

function createDefaultNotificationPreferenceState(): NotificationPreferenceState {
	return {
		permission: "unknown",
		preferenceEnabled: false,
		channels: {
			"price-alerts": true,
			"sync-digest": true
		},
		channelRegistrations: {
			"price-alerts": {
				channelId: "price-alerts",
				registered: false,
				status: "idle",
				registeredAt: null,
				errorMessage: null
			},
			"sync-digest": {
				channelId: "sync-digest",
				registered: false,
				status: "idle",
				registeredAt: null,
				errorMessage: null
			}
		},
		pendingPermissionChange: null,
		lastPermissionChangeAt: null,
		lastChannelSyncAt: null,
		statusMessage: "Notifications are disabled until permission is granted."
	};
}

function syncNotificationChannelsState({
	notificationState,
	now
}: {
	notificationState: NotificationPreferenceState;
	now: string;
}) {
	const channels: NotificationChannelKey[] = ["price-alerts", "sync-digest"];
	const canRegisterChannels = notificationState.permission === "granted" && notificationState.preferenceEnabled;

	const channelRegistrations = channels.reduce<Record<NotificationChannelKey, NotificationChannelRegistrationState>>((summary, channelId) => {
		const channelEnabled = notificationState.channels[channelId];
		const shouldRegister = canRegisterChannels && channelEnabled;

		summary[channelId] = {
			channelId,
			registered: shouldRegister,
			status: shouldRegister ? "registered" : "idle",
			registeredAt: shouldRegister ? now : null,
			errorMessage: null
		};

		return summary;
	}, {
		"price-alerts": notificationState.channelRegistrations["price-alerts"],
		"sync-digest": notificationState.channelRegistrations["sync-digest"]
	});

	const enabledChannelCount = channels.filter((channelId) => channelRegistrations[channelId].registered).length;

	const statusMessage = canRegisterChannels
		? enabledChannelCount > 0
			? `${enabledChannelCount} notification channel${enabledChannelCount === 1 ? " is" : "s are"} registered.`
			: "Permission is granted, but no channels are enabled."
		: notificationState.permission === "denied"
			? "Notification permission is denied. Enable in device settings to register channels."
			: "Notifications are disabled until permission is granted.";

	return {
		...notificationState,
		channelRegistrations,
		lastChannelSyncAt: now,
		statusMessage
	};
}

function applyPendingNotificationPermissionChange({
	notificationState,
	now
}: {
	notificationState: NotificationPreferenceState;
	now: string;
}) {
	if (!notificationState.pendingPermissionChange || notificationState.pendingPermissionChange.status !== "pending") {
		return notificationState;
	}

	const appliedPermission = notificationState.pendingPermissionChange.requestedPermission;
	const nextState = syncNotificationChannelsState({
		notificationState: {
			...notificationState,
			permission: appliedPermission,
			pendingPermissionChange: {
				...notificationState.pendingPermissionChange,
				status: "applied"
			},
			lastPermissionChangeAt: now
		},
		now
	});

	return {
		...nextState,
		pendingPermissionChange: null,
		statusMessage: `Pending notification permission change applied: ${appliedPermission}. ${nextState.statusMessage ?? ""}`.trim()
	};
}

function createCriticalSyncNotification({
	kind,
	message,
	context,
	occurredAt
}: {
	kind: CriticalSyncNotificationKind;
	message: string;
	context: Record<string, string | number | boolean | null>;
	occurredAt?: string;
}): CriticalSyncNotification {
	const timestamp = occurredAt ?? new Date().toISOString();

	const metadataByKind: Record<CriticalSyncNotificationKind, { title: string; deepLink: string }> = {
		"sync-failure": {
			title: "Critical sync failure",
			deepLink: "/(tabs)/dashboard?focus=sync-recovery"
		},
		"restore-complete": {
			title: "Restore completed",
			deepLink: "/(tabs)/dashboard?focus=restore-status"
		},
		"restore-failed": {
			title: "Restore failed",
			deepLink: "/(tabs)/dashboard?focus=restore-status"
		},
		"recovery-started": {
			title: "Recovery retry started",
			deepLink: "/(tabs)/dashboard?focus=sync-recovery"
		},
		"recovery-outcome": {
			title: "Recovery outcome update",
			deepLink: "/(tabs)/dashboard?focus=sync-recovery"
		},
		"milestone-net-worth": {
			title: "Portfolio value milestone",
			deepLink: "/(tabs)/dashboard?focus=portfolio-milestones"
		},
		"milestone-drawdown": {
			title: "Portfolio drawdown milestone",
			deepLink: "/(tabs)/dashboard?focus=portfolio-milestones"
		}
	};

	const metadata = metadataByKind[kind];

	return {
		id: createTraceId("critical-sync"),
		kind,
		title: metadata.title,
		message,
		occurredAt: timestamp,
		deepLink: metadata.deepLink,
		context,
		acknowledged: false
	};
}

function appendCriticalSyncNotification({
	existing,
	notification
}: {
	existing: CriticalSyncNotification[];
	notification: CriticalSyncNotification;
}) {
	return [notification, ...existing].slice(0, 50);
}