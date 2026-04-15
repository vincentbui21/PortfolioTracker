export const CANONICAL_SYNC_EVENT_SCHEMA_VERSION = "1.0.0";
export const CANONICAL_SYNC_EVENT_MAJOR_VERSION = 1;

export type CanonicalSyncEventStatus = "pending" | "syncing" | "success" | "failed";

export type CanonicalSyncEventError = {
	code: string;
	message: string;
	retryable: boolean;
	details?: Record<string, unknown>;
};

export type CanonicalSyncEvent<TPayload extends Record<string, unknown> = Record<string, unknown>> = {
	eventId: string;
	portfolioId: string;
	deviceId: string;
	occurredAt: string;
	schemaVersion: string;
	idempotencyKey: string;
	eventType: string;
	status: CanonicalSyncEventStatus;
	payload: TPayload;
	error?: CanonicalSyncEventError | null;
};

export type CreateCanonicalSyncEventInput<TPayload extends Record<string, unknown> = Record<string, unknown>> = {
	eventId?: string;
	portfolioId: string;
	deviceId: string;
	occurredAt?: string;
	schemaVersion?: string;
	idempotencyKey?: string;
	eventType: string;
	status?: CanonicalSyncEventStatus;
	payload: TPayload;
	error?: CanonicalSyncEventError | null;
};

export type CanonicalSyncEventValidationResult = {
	valid: boolean;
	issues: string[];
};

export type CanonicalSyncEventConsumeResult = CanonicalSyncEventValidationResult & {
	accepted: boolean;
	duplicate: boolean;
};

const CANONICAL_SEGMENT_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CANONICAL_EVENT_TYPE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*){2}\.v1$/;

function createId(prefix: string) {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return `${prefix}-${crypto.randomUUID()}`;
	}

	return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function normalizeRequiredString(value: string, fieldName: string) {
	const normalized = value.trim();

	if (!normalized) {
		throw new Error(`${fieldName} is required.`);
	}

	return normalized;
}

function isValidIsoTimestamp(value: string) {
	return !Number.isNaN(Date.parse(value));
}

function isCanonicalEventType(eventType: string) {
	return CANONICAL_EVENT_TYPE_PATTERN.test(eventType);
}

function isCanonicalSegment(segment: string) {
	return CANONICAL_SEGMENT_PATTERN.test(segment);
}

function parseSchemaMajor(schemaVersion: string) {
	const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(schemaVersion);

	if (!match) {
		return null;
	}

	return Number(match[1]);
}

export function buildCanonicalSyncEventType(domain: string, entity: string, action: string) {
	const normalizedDomain = normalizeRequiredString(domain, "domain");
	const normalizedEntity = normalizeRequiredString(entity, "entity");
	const normalizedAction = normalizeRequiredString(action, "action");

	if (!isCanonicalSegment(normalizedDomain) || !isCanonicalSegment(normalizedEntity) || !isCanonicalSegment(normalizedAction)) {
		throw new Error("Canonical event type segments must use lowercase alphanumeric characters and hyphens.");
	}

	return `${normalizedDomain}.${normalizedEntity}.${normalizedAction}.v1`;
}

export function isSupportedSyncSchemaVersion(schemaVersion: string) {
	const major = parseSchemaMajor(schemaVersion);

	return major === CANONICAL_SYNC_EVENT_MAJOR_VERSION;
}

export function createCanonicalSyncEvent<TPayload extends Record<string, unknown> = Record<string, unknown>>(
	input: CreateCanonicalSyncEventInput<TPayload>
): CanonicalSyncEvent<TPayload> {
	const eventType = normalizeRequiredString(input.eventType, "eventType");

	if (!isCanonicalEventType(eventType)) {
		throw new Error("Event types must follow the domain.entity.action.v1 convention.");
	}

	return {
		eventId: normalizeRequiredString(input.eventId ?? createId("evt"), "eventId"),
		portfolioId: normalizeRequiredString(input.portfolioId, "portfolioId"),
		deviceId: normalizeRequiredString(input.deviceId, "deviceId"),
		occurredAt: normalizeRequiredString(input.occurredAt ?? new Date().toISOString(), "occurredAt"),
		schemaVersion: normalizeRequiredString(input.schemaVersion ?? CANONICAL_SYNC_EVENT_SCHEMA_VERSION, "schemaVersion"),
		idempotencyKey: normalizeRequiredString(input.idempotencyKey ?? createId("idem"), "idempotencyKey"),
		eventType,
		status: input.status ?? "pending",
		payload: input.payload,
		error: input.error ?? null
	};
}

export function retryCanonicalSyncEvent<TPayload extends Record<string, unknown>>(
	event: CanonicalSyncEvent<TPayload>,
	status: CanonicalSyncEventStatus = "pending"
): CanonicalSyncEvent<TPayload> {
	return {
		...event,
		occurredAt: new Date().toISOString(),
		status,
		error: null
	};
}

export function validateCanonicalSyncEvent<TPayload extends Record<string, unknown>>(
	event: Partial<CanonicalSyncEvent<TPayload>>
): CanonicalSyncEventValidationResult {
	const issues: string[] = [];
	const requiredStringFields: Array<keyof CanonicalSyncEvent> = [
		"eventId",
		"portfolioId",
		"deviceId",
		"occurredAt",
		"schemaVersion",
		"idempotencyKey",
		"eventType",
		"status"
	];

	for (const fieldName of requiredStringFields) {
		const value = event[fieldName];

		if (typeof value !== "string" || value.trim().length === 0) {
			issues.push(`${String(fieldName)} is required.`);
		}
	}

	if (event.eventType && typeof event.eventType === "string" && !isCanonicalEventType(event.eventType)) {
		issues.push("eventType must follow the domain.entity.action.v1 convention.");
	}

	if (event.schemaVersion && typeof event.schemaVersion === "string" && !isSupportedSyncSchemaVersion(event.schemaVersion)) {
		issues.push(`schemaVersion ${event.schemaVersion} is not supported by this consumer.`);
	}

	if (event.status && !["pending", "syncing", "success", "failed"].includes(event.status)) {
		issues.push("status must be one of pending, syncing, success, or failed.");
	}

	if (typeof event.occurredAt === "string" && event.occurredAt.trim().length > 0 && !isValidIsoTimestamp(event.occurredAt)) {
		issues.push("occurredAt must be an ISO-8601 timestamp.");
	}

	if (event.payload === null || typeof event.payload !== "object" || Array.isArray(event.payload)) {
		issues.push("payload must be an object.");
	}

	if (event.status !== "failed" && event.error != null) {
		issues.push("error is only allowed when status is failed.");
	}

	if (event.status === "failed" && event.error != null) {
		if (typeof event.error !== "object") {
			issues.push("error must be an object when present.");
		} else {
			if (typeof event.error.code !== "string" || event.error.code.trim().length === 0) {
				issues.push("error.code is required when status is failed.");
			}

			if (typeof event.error.message !== "string" || event.error.message.trim().length === 0) {
				issues.push("error.message is required when status is failed.");
			}

			if (typeof event.error.retryable !== "boolean") {
				issues.push("error.retryable is required when status is failed.");
			}
		}
	}

	return {
		valid: issues.length === 0,
		issues
	};
}

export function consumeCanonicalSyncEvent<TPayload extends Record<string, unknown>>(
	event: Partial<CanonicalSyncEvent<TPayload>>,
	seenIdempotencyKeys = new Set<string>()
): CanonicalSyncEventConsumeResult {
	const validation = validateCanonicalSyncEvent(event);

	if (!validation.valid) {
		return {
			accepted: false,
			duplicate: false,
			...validation
		};
	}

	if (seenIdempotencyKeys.has(event.idempotencyKey as string)) {
		return {
			accepted: true,
			duplicate: true,
			...validation
		};
	}

	seenIdempotencyKeys.add(event.idempotencyKey as string);

	return {
		accepted: true,
		duplicate: false,
		...validation
	};
}
