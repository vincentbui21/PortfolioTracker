import type { DisplayCurrency } from "@/src/state/display-currency";

export function getDisplayCurrencyLabel(currency: DisplayCurrency) {
	if (currency === "USD") {
		return "USD (US Dollar)";
	}

	if (currency === "EUR") {
		return "EUR (Euro)";
	}

	return "VND (Vietnamese Dong)";
}

export function buildDisplayCurrencyStatusBadge(currency: DisplayCurrency, selected: boolean) {
	return selected ? `Selected: ${currency}` : `Choose ${currency}`;
}

export function buildDisplayCurrencySelectorA11yLabel(currency: DisplayCurrency, selected: boolean) {
	return `Display currency ${getDisplayCurrencyLabel(currency)}, ${selected ? "selected" : "not selected"}`;
}

export function buildDisplayCurrencySelectorHint() {
	return "Changes dashboard display preference only. Numeric conversion is introduced in Story 8.2.";
}
