import {
  convertToBaseQuantity,
  formatQuantityForDisplay,
  getDefaultQuantityUnit,
  getQuantityUnitOptions
} from "./asset-units";

function assertEqual(actual: unknown, expected: unknown, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}. Expected ${String(expected)}, received ${String(actual)}`);
  }
}

const goldUnits = getQuantityUnitOptions("GOLD");
assertEqual(goldUnits.length, 3, "gold should expose phân, chỉ, and lượng/cây options");
assertEqual(getDefaultQuantityUnit("GOLD"), "luong", "gold should default to lượng/cây");
assertEqual(convertToBaseQuantity("GOLD", 5, "phan"), 0.05, "5 phân should normalize to 0.05 lượng");
assertEqual(convertToBaseQuantity("GOLD", 2, "chi"), 0.2, "2 chỉ should normalize to 0.2 lượng");
assertEqual(convertToBaseQuantity("GOLD", 1, "luong"), 1, "1 lượng should stay as 1 lượng");
assertEqual(getDefaultQuantityUnit("DCDS"), "fund-certificate", "DCDS should use a single fund-certificate unit");
assertEqual(getDefaultQuantityUnit("VN100"), "etf-certificate", "VN100 should use a single ETF-certificate unit");
assertEqual(formatQuantityForDisplay("GOLD", 0.2, "chi"), "2.00 chỉ", "gold display should convert back into the selected unit with clean precision");
assertEqual(formatQuantityForDisplay("DCDS", 12.5), "12.50 CCQ", "DCDS display should include the unit label with two decimals");
assertEqual(formatQuantityForDisplay("VN100", 0), "0.00 CCQ ETF", "VN100 display should keep two decimals even at zero");

console.log("asset-units.spec: all assertions passed");
