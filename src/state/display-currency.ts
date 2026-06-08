export const DISPLAY_CURRENCY_OPTIONS = ["VND", "USD", "EUR"] as const;

export type DisplayCurrency = (typeof DISPLAY_CURRENCY_OPTIONS)[number];

export const DEFAULT_DISPLAY_CURRENCY: DisplayCurrency = "VND";

export function normalizeDisplayCurrency(value: unknown): DisplayCurrency {
	if (typeof value !== "string") {
		return DEFAULT_DISPLAY_CURRENCY;
	}

	return DISPLAY_CURRENCY_OPTIONS.includes(value as DisplayCurrency)
		? (value as DisplayCurrency)
		: DEFAULT_DISPLAY_CURRENCY;
}