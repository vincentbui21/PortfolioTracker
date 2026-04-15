"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getQuantityUnitOptions = getQuantityUnitOptions;
exports.getDefaultQuantityUnit = getDefaultQuantityUnit;
exports.normalizeQuantityUnitForSymbol = normalizeQuantityUnitForSymbol;
exports.getQuantityUnitLabel = getQuantityUnitLabel;
exports.convertToBaseQuantity = convertToBaseQuantity;
exports.convertFromBaseQuantity = convertFromBaseQuantity;
exports.formatQuantityForDisplay = formatQuantityForDisplay;
const GOLD_UNIT_OPTIONS = [
    {
        value: "phan",
        label: "Phân",
        shortLabel: "phân",
        multiplierToBase: 0.01
    },
    {
        value: "chi",
        label: "Chỉ",
        shortLabel: "chỉ",
        multiplierToBase: 0.1
    },
    {
        value: "luong",
        label: "Lượng / cây",
        shortLabel: "lượng/cây",
        multiplierToBase: 1
    }
];
const FUND_UNIT_OPTION = {
    value: "fund-certificate",
    label: "Chứng chỉ quỹ (CCQ)",
    shortLabel: "CCQ",
    multiplierToBase: 1
};
const ETF_UNIT_OPTION = {
    value: "etf-certificate",
    label: "Chứng chỉ ETF",
    shortLabel: "CCQ ETF",
    multiplierToBase: 1
};
function roundQuantity(value) {
    return Number(value.toFixed(4));
}
function getQuantityUnitOptions(symbol) {
    const normalizedSymbol = symbol.trim().toUpperCase();
    if (normalizedSymbol === "GOLD") {
        return GOLD_UNIT_OPTIONS;
    }
    if (normalizedSymbol === "VN100") {
        return [ETF_UNIT_OPTION];
    }
    return [FUND_UNIT_OPTION];
}
function getDefaultQuantityUnit(symbol) {
    const normalizedSymbol = symbol.trim().toUpperCase();
    if (normalizedSymbol === "GOLD") {
        return "luong";
    }
    if (normalizedSymbol === "VN100") {
        return "etf-certificate";
    }
    return "fund-certificate";
}
function normalizeQuantityUnitForSymbol(symbol, quantityUnit) {
    const options = getQuantityUnitOptions(symbol);
    const fallback = getDefaultQuantityUnit(symbol);
    if (!quantityUnit) {
        return fallback;
    }
    const matchingOption = options.find((option) => option.value === quantityUnit);
    return matchingOption?.value ?? fallback;
}
function getQuantityUnitLabel(symbol, quantityUnit) {
    const normalizedSymbol = symbol.trim().toUpperCase();
    if (normalizedSymbol === "CASH") {
        return "₫";
    }
    const normalizedUnit = normalizeQuantityUnitForSymbol(symbol, quantityUnit);
    return getQuantityUnitOptions(symbol).find((option) => option.value === normalizedUnit)?.shortLabel ?? getQuantityUnitOptions(symbol)[0]?.shortLabel ?? "units";
}
function convertToBaseQuantity(symbol, quantity, quantityUnit) {
    const normalizedUnit = normalizeQuantityUnitForSymbol(symbol, quantityUnit);
    const option = getQuantityUnitOptions(symbol).find((entry) => entry.value === normalizedUnit) ?? getQuantityUnitOptions(symbol)[0];
    return roundQuantity(quantity * option.multiplierToBase);
}
function convertFromBaseQuantity(symbol, quantity, quantityUnit) {
    const normalizedUnit = normalizeQuantityUnitForSymbol(symbol, quantityUnit);
    const option = getQuantityUnitOptions(symbol).find((entry) => entry.value === normalizedUnit) ?? getQuantityUnitOptions(symbol)[0];
    if (option.multiplierToBase === 0) {
        return roundQuantity(quantity);
    }
    return roundQuantity(quantity / option.multiplierToBase);
}
function formatQuantityForDisplay(symbol, quantity, quantityUnit) {
    const normalizedSymbol = symbol.trim().toUpperCase();
    if (normalizedSymbol === "CASH") {
        return `${Math.round(quantity).toLocaleString("vi-VN")} ₫`;
    }
    const displayQuantity = convertFromBaseQuantity(symbol, quantity, quantityUnit);
    return `${displayQuantity.toFixed(4)} ${getQuantityUnitLabel(symbol, quantityUnit)}`;
}
