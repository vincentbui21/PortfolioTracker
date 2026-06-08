declare const require: any;
declare const __dirname: string;
declare const process: {
  exit: (code?: number) => void;
};

import {
  buildSpendingAllocationBreakdown,
  calculateRemainingAllowance,
  calculateSpentForMonth,
  getSpendingEntriesForMonth,
  normalizeMonthlyAllowanceInput,
  resolveMonthlyAllowance,
  toBudgetMonthKey,
  type MonthlyAllowanceMap
} from "./spending-budget";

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

function loadBudgetStore() {
  const path = require("path");
  const Module = require("module");
  const moduleLoader = Module as {
    _load: (...args: any[]) => unknown;
    _resolveFilename: (...args: any[]) => string;
  };
  const globalScope = globalThis as typeof globalThis & { __budgetStoreSpecPatched?: boolean };

  if (!globalScope.__budgetStoreSpecPatched) {
    const originalLoad = moduleLoader._load;
    const originalResolveFilename = moduleLoader._resolveFilename;
    const compiledRoot = path.resolve(__dirname, "..");

    moduleLoader._resolveFilename = function resolveBudgetSpecAlias(request: string, parent: unknown, isMain: boolean, options: unknown) {
      if (request.startsWith("@/src/")) {
        return path.resolve(compiledRoot, request.slice("@/src/".length)) + ".js";
      }

      return originalResolveFilename.call(this, request, parent, isMain, options);
    };

    moduleLoader._load = function loadBudgetSpecModule(request: string, parent: unknown, isMain: boolean) {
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

    globalScope.__budgetStoreSpecPatched = true;
  }

  return require("./use-portfolio-store").usePortfolioStore;
}

let passed = 0, failed = 0;

function run(label: string, fn: () => void) {
  try {
    fn();
    passed++;
  } catch (e) {
    console.error(`FAIL: ${label} —`, e instanceof Error ? e.message : String(e));
    failed++;
  }
}

(async function runSpendingBudgetSpecs() {
  const emptyState: MonthlyAllowanceMap = {};

  run("ISO date values normalize to a YYYY-MM month key", () =>
    assertEqual(toBudgetMonthKey("2026-04-19"), "2026-04", "Expected ISO date values to normalize to a YYYY-MM month key"));
  run("Date objects preserve the local month near month boundaries", () =>
    assertEqual(toBudgetMonthKey(new Date("2026-05-01T00:30:00+07:00")), "2026-05", "Expected Date objects to preserve the local month near month boundaries"));
  run("Missing allowance state resolves to null", () =>
    assertEqual(resolveMonthlyAllowance(emptyState, "2026-04"), null, "Expected missing allowance state to resolve to null"));

  const normalized = normalizeMonthlyAllowanceInput("1500000");
  run("Valid positive allowance input normalizes to a whole-number value", () =>
    assertCondition(normalized.valid && normalized.value === 1500000, "Expected valid positive allowance input to normalize to a whole-number value"));

  const monthlyAllowances: MonthlyAllowanceMap = {
    "2026-04": 1500000
  };

  const remaining = calculateRemainingAllowance({
    monthlyAllowances,
    monthKey: "2026-04",
    spentAmount: 350000
  });

  run("Selected month allowance is preserved in remaining calculation", () =>
    assertEqual(remaining.allowance, 1500000, "Expected the selected month allowance to be preserved"));
  run("Remaining allowance subtracts the spent amount", () =>
    assertEqual(remaining.remaining, 1150000, "Expected remaining allowance to subtract the spent amount"));

  const invalid = normalizeMonthlyAllowanceInput("-100");
  run("Negative values are rejected by normalizeMonthlyAllowanceInput", () =>
    assertCondition(!invalid.valid, "Expected negative values to be rejected"));

  const usePortfolioStore = loadBudgetStore();
  usePortfolioStore.setState({
    authSession: null,
    sessionGuardMessage: null,
    refreshError: null,
    monthlyAllowances: {},
    selectedBudgetMonth: "2026-04",
    spendingEntries: [],
    activities: []
  });

  const firstSave = await usePortfolioStore.getState().saveMonthlyAllowance({ amount: 1500000 });
  run("Store saves a new monthly allowance successfully", () =>
    assertCondition(firstSave.success, "Expected the store to save a new monthly allowance successfully"));
  run("Store persists the new monthly allowance by month key", () =>
    assertEqual(usePortfolioStore.getState().monthlyAllowances["2026-04"], 1500000, "Expected the store to persist the new monthly allowance by month key"));

  const updatedSave = await usePortfolioStore.getState().saveMonthlyAllowance({ monthKey: "2026-04", amount: 1750000 });
  run("Store updates an existing monthly allowance successfully", () =>
    assertCondition(updatedSave.success, "Expected the store to update an existing monthly allowance successfully"));
  run("Existing monthly allowance updates in place", () =>
    assertEqual(usePortfolioStore.getState().monthlyAllowances["2026-04"], 1750000, "Expected the existing monthly allowance to update in place"));

  const noExpenseRemaining = calculateRemainingAllowance({
    monthlyAllowances: usePortfolioStore.getState().monthlyAllowances,
    monthKey: "2026-04",
    spentAmount: 0
  });
  run("Remaining balance equals full allowance when no expenses exist", () =>
    assertEqual(noExpenseRemaining.remaining, 1750000, "Expected remaining balance to equal the full allowance when no expenses exist"));

  const invalidSave = await usePortfolioStore.getState().saveMonthlyAllowance({ monthKey: "2026-04", amount: 0 });
  run("Invalid store submissions are blocked", () =>
    assertCondition(!invalidSave.success, "Expected invalid store submissions to be blocked"));
  run("Invalid values leave the saved allowance unchanged", () =>
    assertEqual(usePortfolioStore.getState().monthlyAllowances["2026-04"], 1750000, "Expected invalid values to leave the saved allowance unchanged"));

  const firstEntry = await usePortfolioStore.getState().addSpendingEntry({
    amount: 125000,
    date: "2026-04-20",
    note: "Coffee with team",
    tag: "Food"
  });
  run("Valid spending entry saves successfully", () =>
    assertCondition(firstEntry.success, "Expected a valid spending entry to save successfully"));
  run("Spending entry is added to the store", () =>
    assertEqual(usePortfolioStore.getState().spendingEntries.length, 1, "Expected the spending entry to be added to the store"));

  const invalidEntry = await usePortfolioStore.getState().addSpendingEntry({
    amount: 0,
    date: "",
    note: "",
    tag: ""
  });
  run("Invalid spending entries are rejected", () =>
    assertCondition(!invalidEntry.success, "Expected invalid spending entries to be rejected"));

  const savedEntryId = usePortfolioStore.getState().spendingEntries[0]?.id;
  run("Saved spending entry id exists", () =>
    assertCondition(Boolean(savedEntryId), "Expected a saved spending entry id to exist"));

  const updatedEntry = await usePortfolioStore.getState().updateSpendingEntry({
    id: savedEntryId,
    amount: 150000,
    date: "2026-04-21",
    note: "Dinner with family",
    tag: "Family"
  });
  run("Existing spending entry updates successfully", () =>
    assertCondition(updatedEntry.success, "Expected an existing spending entry to update successfully"));
  run("Updated spending entry preserves its identity", () =>
    assertEqual(usePortfolioStore.getState().spendingEntries[0]?.id, savedEntryId, "Expected an updated spending entry to preserve its identity"));
  run("Updated spending entry amount persists", () =>
    assertEqual(usePortfolioStore.getState().spendingEntries[0]?.amount, 150000, "Expected the updated spending entry amount to persist"));

  await usePortfolioStore.getState().addSpendingEntry({
    amount: 95000,
    date: "2026-05-02",
    note: "Movie night",
    tag: "Fun"
  });

  const aprilEntries = getSpendingEntriesForMonth(usePortfolioStore.getState().spendingEntries, "2026-04");
  run("Month filtering shows only the selected month entries", () =>
    assertEqual(aprilEntries.length, 1, "Expected month filtering to show only the selected month entries"));
  run("Selected month history returns the updated entry", () =>
    assertEqual(aprilEntries[0]?.note, "Dinner with family", "Expected the selected month history to return the updated entry"));

  const aprilSpent = calculateSpentForMonth(usePortfolioStore.getState().spendingEntries, "2026-04");
  run("Monthly spend totals reflect saved spending entries", () =>
    assertEqual(aprilSpent, 150000, "Expected monthly spend totals to reflect saved spending entries"));

  const allocationBreakdown = buildSpendingAllocationBreakdown([
    { id: "a", amount: 100000, date: "2026-04-01", note: "Lunch", tag: "food" },
    { id: "b", amount: 50000, date: "2026-04-02", note: "Dinner", tag: "FOOD" },
    { id: "c", amount: 50000, date: "2026-04-03", note: "Taxi", tag: "Transport" }
  ]);
  run("Allocation breakdown merges mixed-case tag values into one category", () =>
    assertEqual(allocationBreakdown[0]?.tag, "Food", "Expected mixed-case tag values to be merged into one category"));
  run("Allocation breakdown totals the merged category amount correctly", () =>
    assertEqual(allocationBreakdown[0]?.amount, 150000, "Expected the merged category total to be calculated correctly"));
  run("Allocation percentages stay stable and add up to 100", () =>
    assertEqual(allocationBreakdown.reduce((sum, item) => sum + item.percent, 0), 100, "Expected allocation percentages to add up to 100"));

  const emptyBreakdown = buildSpendingAllocationBreakdown([]);
  run("Allocation breakdown returns no chart data for empty months", () =>
    assertEqual(emptyBreakdown.length, 0, "Expected empty months to return no chart data"));

  const afterEntryRemaining = calculateRemainingAllowance({
    monthlyAllowances: usePortfolioStore.getState().monthlyAllowances,
    monthKey: "2026-04",
    spentAmount: aprilSpent
  });
  run("Remaining allowance decreases after a spending entry is added", () =>
    assertEqual(afterEntryRemaining.remaining, 1600000, "Expected remaining allowance to decrease after a spending entry is added"));

  const removedEntry = await usePortfolioStore.getState().removeSpendingEntry(savedEntryId);
  run("Existing spending entry is removed successfully", () =>
    assertCondition(removedEntry.success, "Expected an existing spending entry to be removed successfully"));
  run("Deleted spending entry is removed from the store", () =>
    assertEqual(usePortfolioStore.getState().spendingEntries.some((entry: { id: string }) => entry.id === savedEntryId), false, "Expected the deleted spending entry to be removed from the store"));

  console.log(`spending-budget.spec: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
})().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
