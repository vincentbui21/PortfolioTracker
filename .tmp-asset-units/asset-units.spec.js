"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const asset_units_1 = require("./asset-units");
function assertEqual(actual, expected, message) {
    if (actual !== expected) {
        throw new Error(`${message}. Expected ${String(expected)}, received ${String(actual)}`);
    }
}
const goldUnits = (0, asset_units_1.getQuantityUnitOptions)("GOLD");
assertEqual(goldUnits.length, 3, "gold should expose phân, chỉ, and lượng/cây options");
assertEqual((0, asset_units_1.getDefaultQuantityUnit)("GOLD"), "luong", "gold should default to lượng/cây");
assertEqual((0, asset_units_1.convertToBaseQuantity)("GOLD", 5, "phan"), 0.05, "5 phân should normalize to 0.05 lượng");
assertEqual((0, asset_units_1.convertToBaseQuantity)("GOLD", 2, "chi"), 0.2, "2 chỉ should normalize to 0.2 lượng");
assertEqual((0, asset_units_1.convertToBaseQuantity)("GOLD", 1, "luong"), 1, "1 lượng should stay as 1 lượng");
assertEqual((0, asset_units_1.getDefaultQuantityUnit)("DCDS"), "fund-certificate", "DCDS should use a single fund-certificate unit");
assertEqual((0, asset_units_1.getDefaultQuantityUnit)("VN100"), "etf-certificate", "VN100 should use a single ETF-certificate unit");
assertEqual((0, asset_units_1.formatQuantityForDisplay)("GOLD", 0.2, "chi"), "2.0000 chỉ", "gold display should convert back into the selected unit");
assertEqual((0, asset_units_1.formatQuantityForDisplay)("DCDS", 12.5), "12.5000 CCQ", "DCDS display should include the unit label");
console.log("asset-units.spec: all assertions passed");
