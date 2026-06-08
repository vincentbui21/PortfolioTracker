import { type DisplayCurrency } from "@/src/state/display-currency";

type ConversionHealth = "native" | "available" | "unavailable" | "stale" | "failed";

type ConversionRateMap = Partial<Record<DisplayCurrency, number>>;

const DEFAULT_VND_PER_USD = 25400;
const DEFAULT_VND_PER_EUR = 27600;
const STALE_THRESHOLD_MS = 24 * 60 * 60 * 1000;

const defaultConversionRates: ConversionRateMap = {
  VND: 1,
  USD: 1 / DEFAULT_VND_PER_USD,
  EUR: 1 / DEFAULT_VND_PER_EUR
};

type ResolveConversionRateStateArgs = {
  selectedDisplayCurrency: DisplayCurrency;
  lastUpdatedAt: string | null;
  refreshError: string | null;
  nowMs?: number;
};

type ConversionRateState = {
  health: ConversionHealth;
  effectiveCurrency: DisplayCurrency;
  rates: ConversionRateMap;
  updatedAt: string | null;
  reason: string | null;
};

export function resolveConversionRateState({
  selectedDisplayCurrency,
  lastUpdatedAt,
  refreshError,
  nowMs = Date.now()
}: ResolveConversionRateStateArgs): ConversionRateState {
  if (selectedDisplayCurrency === "VND") {
    return {
      health: "native",
      effectiveCurrency: "VND",
      rates: defaultConversionRates,
      updatedAt: lastUpdatedAt,
      reason: null
    };
  }

  if (refreshError) {
    return {
      health: "failed",
      effectiveCurrency: "VND",
      rates: defaultConversionRates,
      updatedAt: lastUpdatedAt,
      reason: "Conversion feed failed during the latest refresh."
    };
  }

  if (!lastUpdatedAt) {
    return {
      health: "unavailable",
      effectiveCurrency: "VND",
      rates: defaultConversionRates,
      updatedAt: null,
      reason: "Conversion rate is unavailable until a successful refresh completes."
    };
  }

  const updatedAtMs = new Date(lastUpdatedAt).getTime();

  if (!Number.isFinite(updatedAtMs)) {
    return {
      health: "unavailable",
      effectiveCurrency: "VND",
      rates: defaultConversionRates,
      updatedAt: null,
      reason: "Conversion rate timestamp is invalid."
    };
  }

  if (nowMs - updatedAtMs > STALE_THRESHOLD_MS) {
    return {
      health: "stale",
      effectiveCurrency: "VND",
      rates: defaultConversionRates,
      updatedAt: lastUpdatedAt,
      reason: "Conversion rate is stale and cannot be trusted yet."
    };
  }

  return {
    health: "available",
    effectiveCurrency: selectedDisplayCurrency,
    rates: defaultConversionRates,
    updatedAt: lastUpdatedAt,
    reason: null
  };
}

export function convertVndToDisplayValue(value: number, currency: DisplayCurrency, rates: ConversionRateMap = defaultConversionRates) {
  const rate = rates[currency];

  if (currency === "VND") {
    return roundDisplayValue(value, "VND");
  }

  if (!rate || rate <= 0) {
    return roundDisplayValue(value, "VND");
  }

  return roundDisplayValue(value * rate, currency);
}

export function formatDisplayCurrencyNumber(
  value: number,
  currency: DisplayCurrency,
  options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }
) {
  const locale = currency === "VND" ? "vi-VN" : "en-US";
  const fallbackDigits = currency === "VND" ? 0 : 2;

  return value.toLocaleString(locale, {
    minimumFractionDigits: options?.minimumFractionDigits ?? fallbackDigits,
    maximumFractionDigits: options?.maximumFractionDigits ?? fallbackDigits
  });
}

export function getDisplayCurrencySymbol(currency: DisplayCurrency) {
  if (currency === "USD") {
    return "$";
  }

  if (currency === "EUR") {
    return "€";
  }

  return "₫";
}

export function formatDisplayCurrencyValue(
  value: number,
  currency: DisplayCurrency,
  options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }
) {
  const formatted = formatDisplayCurrencyNumber(value, currency, options);

  if (currency === "VND") {
    return `${formatted} ${getDisplayCurrencySymbol(currency)}`;
  }

  return `${getDisplayCurrencySymbol(currency)}${formatted}`;
}

export function formatDisplayCurrencySigned(value: number, currency: DisplayCurrency) {
  const sign = value >= 0 ? "+" : "-";

  return `${sign}${formatDisplayCurrencyValue(Math.abs(value), currency)}`;
}

export function formatConversionRateLine({
  currency,
  rates,
  updatedAt
}: {
  currency: DisplayCurrency;
  rates: ConversionRateMap;
  updatedAt: string | null;
}) {
  if (currency === "VND") {
    return null;
  }

  if (!updatedAt) {
    return null;
  }

  const conversionDate = new Date(updatedAt);
  const targetRate = rates[currency];

  if (!targetRate || targetRate <= 0 || !Number.isFinite(conversionDate.getTime())) {
    return null;
  }

  const day = conversionDate.toLocaleDateString("en-GB", { day: "2-digit" });
  const month = conversionDate.toLocaleDateString("en-GB", { month: "short" });
  const time = conversionDate.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
  const quotedVndRate = Math.round(1 / targetRate).toLocaleString("vi-VN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });

  return `${day}-${month} ${time} - 1 ${currency} = ${quotedVndRate}VND`;
}

export function getConversionTrustMessage({
  selectedDisplayCurrency,
  conversionHealth,
  conversionReason,
  effectiveCurrency,
  updatedAt
}: {
  selectedDisplayCurrency: DisplayCurrency;
  conversionHealth: ConversionHealth;
  conversionReason: string | null;
  effectiveCurrency: DisplayCurrency;
  updatedAt: string | null;
}) {
  if (selectedDisplayCurrency === "VND") {
    return null;
  }

  if (conversionHealth === "available") {
    return `Display conversion active: showing ${selectedDisplayCurrency} from VND source values${updatedAt ? ` (rate time ${formatConversionTimestamp(updatedAt)}).` : "."}`;
  }

  const reason = conversionReason ?? "Conversion rate unavailable.";
  return `${reason} Showing source values in ${effectiveCurrency}.`;
}

function formatConversionTimestamp(value: string) {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "unavailable";
  }

  return `${date.toLocaleDateString("vi-VN")} ${date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit"
  })}`;
}

function roundDisplayValue(value: number, currency: DisplayCurrency) {
  if (currency === "VND") {
    return Math.round(value);
  }

  return Math.round(value * 100) / 100;
}
