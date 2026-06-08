declare const process: {
  exit: (code?: number) => void;
};

import {
  buildDisplayCurrencySelectorA11yLabel,
  buildDisplayCurrencySelectorHint,
  buildDisplayCurrencyStatusBadge,
  getDisplayCurrencyLabel
} from "./display-currency-selector";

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

(function runDashboardDisplayCurrencySelectorSpecs() {
  run("VND label is human-readable", () => {
    assertEqual(getDisplayCurrencyLabel("VND"), "VND (Vietnamese Dong)", "Expected VND label to match dashboard copy");
  });

  run("USD label is human-readable", () => {
    assertEqual(getDisplayCurrencyLabel("USD"), "USD (US Dollar)", "Expected USD label to match dashboard copy");
  });

  run("EUR label is human-readable", () => {
    assertEqual(getDisplayCurrencyLabel("EUR"), "EUR (Euro)", "Expected EUR label to match dashboard copy");
  });

  run("Selected state badge includes non-color cue", () => {
    assertEqual(
      buildDisplayCurrencyStatusBadge("USD", true),
      "Selected: USD",
      "Expected selected badge text to include selected state cue"
    );
  });

  run("Unselected state badge omits selected cue", () => {
    assertEqual(
      buildDisplayCurrencyStatusBadge("VND", false),
      "Choose VND",
      "Expected unselected badge text to remain actionable"
    );
  });

  run("Selector accessibility label includes selection state", () => {
    assertEqual(
      buildDisplayCurrencySelectorA11yLabel("USD", true),
      "Display currency USD (US Dollar), selected",
      "Expected a11y label to include selected state"
    );
  });

  run("Selector hint explains conversion boundary", () => {
    assertCondition(
      buildDisplayCurrencySelectorHint().includes("Story 8.2"),
      "Expected selector hint to explain Story 8.2 conversion boundary"
    );
  });

  if (failed > 0) {
    console.error(`\nDashboard display currency selector specs failed. Passed: ${passed}, Failed: ${failed}`);
    process.exit(1);
  }

  console.log(`Dashboard display currency selector specs passed (${passed} assertions).`);
})();
