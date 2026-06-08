declare const require: any;
declare const __dirname: string;
declare const process: {
  exit: (code?: number) => void;
};

import {
  DEFAULT_DISPLAY_CURRENCY,
  DISPLAY_CURRENCY_OPTIONS,
  normalizeDisplayCurrency
} from "./display-currency";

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

function loadPortfolioStore() {
  const path = require("path");
  const Module = require("module");
  const moduleLoader = Module as {
    _load: (...args: any[]) => unknown;
    _resolveFilename: (...args: any[]) => string;
  };
  const globalScope = globalThis as typeof globalThis & { __displayCurrencySpecPatched?: boolean };

  if (!globalScope.__displayCurrencySpecPatched) {
    const originalLoad = moduleLoader._load;
    const originalResolveFilename = moduleLoader._resolveFilename;
    const compiledRoot = path.resolve(__dirname, "..");

    moduleLoader._resolveFilename = function resolveAlias(request: string, parent: unknown, isMain: boolean, options: unknown) {
      if (request.startsWith("@/src/")) {
        return path.resolve(compiledRoot, request.slice("@/src/".length)) + ".js";
      }

      return originalResolveFilename.call(this, request, parent, isMain, options);
    };

    moduleLoader._load = function loadModule(request: string, parent: unknown, isMain: boolean) {
      if (request === "react-native") {
        return {
          Platform: {
            OS: "web"
          }
        };
      }

      if (request === "@react-native-async-storage/async-storage") {
        const storage = new Map<string, string>();
        return {
          __esModule: true,
          default: {
            async getItem(key: string) {
              return storage.get(key) ?? null;
            },
            async setItem(key: string, value: string) {
              storage.set(key, value);
            },
            async removeItem(key: string) {
              storage.delete(key);
            }
          }
        };
      }

      if (request === "expo-secure-store") {
        return {
          async getItemAsync() {
            return null;
          },
          async setItemAsync() {
            return undefined;
          },
          async deleteItemAsync() {
            return undefined;
          }
        };
      }

      return originalLoad.call(this, request, parent, isMain);
    };

    globalScope.__displayCurrencySpecPatched = true;
  }

  return require("./use-portfolio-store").usePortfolioStore;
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

(function runDisplayCurrencySpecs() {
  run("Default display currency is VND", () => {
    assertEqual(DEFAULT_DISPLAY_CURRENCY, "VND", "Expected the default display currency to be VND");
  });

  run("Display currency options include VND, USD, and EUR", () => {
    assertCondition(
      DISPLAY_CURRENCY_OPTIONS.includes("VND") && DISPLAY_CURRENCY_OPTIONS.includes("USD") && DISPLAY_CURRENCY_OPTIONS.includes("EUR"),
      "Expected display currency options to include VND, USD, and EUR"
    );
  });

  run("Unknown persisted value normalizes to default", () => {
    assertEqual(normalizeDisplayCurrency("JPY"), "VND", "Expected invalid persisted values to normalize to VND");
  });

  const usePortfolioStore = loadPortfolioStore();

  run("Store exposes selectedDisplayCurrency with default", () => {
    assertEqual(
      usePortfolioStore.getState().selectedDisplayCurrency,
      "VND",
      "Expected store to default selectedDisplayCurrency to VND"
    );
  });

  run("Store switches display currency immediately", () => {
    usePortfolioStore.getState().setSelectedDisplayCurrency("USD");
    assertEqual(
      usePortfolioStore.getState().selectedDisplayCurrency,
      "USD",
      "Expected selectedDisplayCurrency to update to USD"
    );
  });

  if (failed > 0) {
    console.error(`\nDisplay currency specs failed. Passed: ${passed}, Failed: ${failed}`);
    process.exit(1);
  }

  console.log(`Display currency specs passed (${passed} assertions).`);
})();
