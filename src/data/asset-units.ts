export type QuantityUnit = "phan" | "chi" | "luong" | "fund-certificate" | "etf-certificate";

export type QuantityUnitOption = {
  value: QuantityUnit;
  label: string;
  shortLabel: string;
  multiplierToBase: number;
};

const GOLD_UNIT_OPTIONS: QuantityUnitOption[] = [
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

const FUND_UNIT_OPTION: QuantityUnitOption = {
  value: "fund-certificate",
  label: "Chứng chỉ quỹ (CCQ)",
  shortLabel: "CCQ",
  multiplierToBase: 1
};

const ETF_UNIT_OPTION: QuantityUnitOption = {
  value: "etf-certificate",
  label: "Chứng chỉ ETF",
  shortLabel: "CCQ ETF",
  multiplierToBase: 1
};

function roundQuantity(value: number) {
  return Number(value.toFixed(4));
}

function getDisplayPrecision(symbol: string) {
  const normalizedSymbol = symbol.trim().toUpperCase();

  if (normalizedSymbol === "CASH") {
    return 0;
  }

  return 2;
}

export function getQuantityUnitOptions(symbol: string): QuantityUnitOption[] {
  const normalizedSymbol = symbol.trim().toUpperCase();

  if (normalizedSymbol === "GOLD") {
    return GOLD_UNIT_OPTIONS;
  }

  if (normalizedSymbol === "VN100") {
    return [ETF_UNIT_OPTION];
  }

  return [FUND_UNIT_OPTION];
}

export function getDefaultQuantityUnit(symbol: string): QuantityUnit {
  const normalizedSymbol = symbol.trim().toUpperCase();

  if (normalizedSymbol === "GOLD") {
    return "luong";
  }

  if (normalizedSymbol === "VN100") {
    return "etf-certificate";
  }

  return "fund-certificate";
}

export function normalizeQuantityUnitForSymbol(symbol: string, quantityUnit?: QuantityUnit | string | null): QuantityUnit {
  const options = getQuantityUnitOptions(symbol);
  const fallback = getDefaultQuantityUnit(symbol);

  if (!quantityUnit) {
    return fallback;
  }

  const matchingOption = options.find((option) => option.value === quantityUnit);
  return matchingOption?.value ?? fallback;
}

export function getQuantityUnitLabel(symbol: string, quantityUnit?: QuantityUnit | string | null) {
  const normalizedSymbol = symbol.trim().toUpperCase();

  if (normalizedSymbol === "CASH") {
    return "₫";
  }

  const normalizedUnit = normalizeQuantityUnitForSymbol(symbol, quantityUnit);
  return getQuantityUnitOptions(symbol).find((option) => option.value === normalizedUnit)?.shortLabel ?? getQuantityUnitOptions(symbol)[0]?.shortLabel ?? "units";
}

export function convertToBaseQuantity(symbol: string, quantity: number, quantityUnit?: QuantityUnit | string | null) {
  const normalizedUnit = normalizeQuantityUnitForSymbol(symbol, quantityUnit);
  const option = getQuantityUnitOptions(symbol).find((entry) => entry.value === normalizedUnit) ?? getQuantityUnitOptions(symbol)[0];

  return roundQuantity(quantity * option.multiplierToBase);
}

export function convertFromBaseQuantity(symbol: string, quantity: number, quantityUnit?: QuantityUnit | string | null) {
  const normalizedUnit = normalizeQuantityUnitForSymbol(symbol, quantityUnit);
  const option = getQuantityUnitOptions(symbol).find((entry) => entry.value === normalizedUnit) ?? getQuantityUnitOptions(symbol)[0];

  if (option.multiplierToBase === 0) {
    return roundQuantity(quantity);
  }

  return roundQuantity(quantity / option.multiplierToBase);
}

export function formatQuantityForDisplay(symbol: string, quantity: number, quantityUnit?: QuantityUnit | string | null) {
  const normalizedSymbol = symbol.trim().toUpperCase();

  if (normalizedSymbol === "CASH") {
    return `${Math.round(quantity).toLocaleString("vi-VN")} ₫`;
  }

  const displayQuantity = convertFromBaseQuantity(symbol, quantity, quantityUnit);
  return `${displayQuantity.toFixed(getDisplayPrecision(symbol))} ${getQuantityUnitLabel(symbol, quantityUnit)}`;
}
