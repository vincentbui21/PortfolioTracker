declare const process: {
  exit: (code?: number) => void;
};

import {
  convertVndToDisplayValue,
  formatDisplayCurrencySigned,
  formatDisplayCurrencyValue,
  getConversionTrustMessage,
  getDisplayCurrencySymbol,
  resolveConversionRateState
} from "./display-currency-conversion";

function assertEqual(actual: unknown, expected: unknown, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}. Expected ${String(expected)}, received ${String(actual)}`);
  }
}

function assertCondition(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

let passed = 0;
let failed = 0;

function run(label: string, fn: () => void) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    failed += 1;
    console.error(`FAIL: ${label} -`, error instanceof Error ? error.message : String(error));
  }
}

(function runDisplayCurrencyConversionSpecs() {
  run("Converts VND values to USD and EUR with deterministic rounding", () => {
    assertEqual(convertVndToDisplayValue(2_540_000, "USD"), 100, "Expected VND -> USD conversion to round to cents");
    assertEqual(convertVndToDisplayValue(2_760_000, "EUR"), 100, "Expected VND -> EUR conversion to round to cents");
  });

  run("Keeps VND values integer-rounded for native display", () => {
    assertEqual(convertVndToDisplayValue(1_234_567.89, "VND"), 1234568, "Expected VND display rounding");
  });

  run("Formats symbols and signed values by display currency", () => {
    assertEqual(getDisplayCurrencySymbol("USD"), "$", "Expected USD symbol");
    assertEqual(getDisplayCurrencySymbol("EUR"), "€", "Expected EUR symbol");
    assertEqual(getDisplayCurrencySymbol("VND"), "₫", "Expected VND symbol");
    assertEqual(formatDisplayCurrencyValue(100, "USD"), "$100.00", "Expected USD prefix formatting");
    assertEqual(formatDisplayCurrencySigned(-100, "EUR"), "-€100.00", "Expected signed EUR formatting");
  });

  run("Marks non-VND conversion unavailable when no refresh timestamp exists", () => {
    const state = resolveConversionRateState({
      selectedDisplayCurrency: "USD",
      lastUpdatedAt: null,
      refreshError: null,
      nowMs: Date.parse("2026-06-08T12:00:00.000Z")
    });

    assertEqual(state.health, "unavailable", "Expected conversion to be unavailable without refresh timestamp");
    assertEqual(state.effectiveCurrency, "VND", "Expected fallback to VND when rates are unavailable");
  });

  run("Marks non-VND conversion stale when last update exceeds threshold", () => {
    const state = resolveConversionRateState({
      selectedDisplayCurrency: "EUR",
      lastUpdatedAt: "2026-06-06T10:00:00.000Z",
      refreshError: null,
      nowMs: Date.parse("2026-06-08T12:00:00.000Z")
    });

    assertEqual(state.health, "stale", "Expected stale conversion state for outdated timestamp");
    assertEqual(state.effectiveCurrency, "VND", "Expected stale state to fallback to VND");
  });

  run("Marks conversion available and keeps selected currency with fresh timestamp", () => {
    const state = resolveConversionRateState({
      selectedDisplayCurrency: "USD",
      lastUpdatedAt: "2026-06-08T11:00:00.000Z",
      refreshError: null,
      nowMs: Date.parse("2026-06-08T12:00:00.000Z")
    });

    assertEqual(state.health, "available", "Expected available conversion with fresh data");
    assertEqual(state.effectiveCurrency, "USD", "Expected selected display currency when conversion is healthy");
  });

  run("Produces explicit trust/fallback messaging for conversion failures", () => {
    const message = getConversionTrustMessage({
      selectedDisplayCurrency: "USD",
      conversionHealth: "failed",
      conversionReason: "Conversion feed failed during the latest refresh.",
      effectiveCurrency: "VND",
      updatedAt: "2026-06-08T11:00:00.000Z"
    });

    assertCondition(Boolean(message), "Expected a conversion trust message when conversion is failed");
    assertCondition(
      (message ?? "").includes("Showing source values in VND"),
      "Expected fallback message to disclose VND source rendering"
    );
  });

  if (failed > 0) {
    console.error(`\nDisplay currency conversion specs failed. Passed: ${passed}, Failed: ${failed}`);
    process.exit(1);
  }

  console.log(`Display currency conversion specs passed (${passed} assertions).`);
})();
