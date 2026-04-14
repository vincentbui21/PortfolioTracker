export type MarketQuoteStatus = "live" | "delayed" | "unavailable";

export type MarketQuote = {
  symbol: string;
  price: number | null;
  status: MarketQuoteStatus;
  asOf: string | null;
  source: string | null;
  note: string | null;
};

function normalizeSymbol(symbol: string) {
  return symbol.trim().toUpperCase();
}

function toFixedCurrency(value: number) {
  return Number(value.toFixed(2));
}

function isAbortError(error: unknown) {
  return error instanceof DOMException ? error.name === "AbortError" : false;
}

function createUnavailableQuote(symbol: string, note: string): MarketQuote {
  return {
    symbol,
    price: null,
    status: "unavailable",
    asOf: null,
    source: null,
    note
  };
}

function createDelayedQuote(symbol: string, note: string): MarketQuote {
  return {
    symbol,
    price: null,
    status: "delayed",
    asOf: null,
    source: null,
    note
  };
}

function normalizeQuote(symbol: string, rawQuote: Record<string, unknown>): MarketQuote {
  const regularMarketPrice = typeof rawQuote.regularMarketPrice === "number" ? rawQuote.regularMarketPrice : null;
  const marketState = typeof rawQuote.marketState === "string" ? rawQuote.marketState.toUpperCase() : "";
  const source = typeof rawQuote.quoteSourceName === "string"
    ? rawQuote.quoteSourceName
    : typeof rawQuote.fullExchangeName === "string"
      ? rawQuote.fullExchangeName
      : null;
  const asOf = typeof rawQuote.regularMarketTime === "number"
    ? new Date(rawQuote.regularMarketTime * 1000).toISOString()
    : null;

  if (regularMarketPrice === null) {
    return createUnavailableQuote(symbol, "Quote data unavailable. Using last known value.");
  }

  if (marketState && marketState !== "REGULAR") {
    return {
      symbol,
      price: toFixedCurrency(regularMarketPrice),
      status: "delayed",
      asOf,
      source,
      note: `Market state ${marketState.toLowerCase()}. Pricing may be delayed.`
    };
  }

  return {
    symbol,
    price: toFixedCurrency(regularMarketPrice),
    status: "live",
    asOf,
    source,
    note: null
  };
}

export async function fetchMarketQuotes(symbols: string[], timeoutMs = 5000): Promise<Record<string, MarketQuote>> {
  const uniqueSymbols = Array.from(new Set(symbols.map(normalizeSymbol).filter(Boolean)));

  if (uniqueSymbols.length === 0) {
    return {};
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(uniqueSymbols.join(","))}`;
    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      headers: {
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(`Pricing request failed with ${response.status}`);
    }

    const payload = await response.json();
    const resultList = Array.isArray(payload?.quoteResponse?.result) ? payload.quoteResponse.result : [];
    const resultMap = new Map<string, Record<string, unknown>>();

    for (const item of resultList) {
      if (item && typeof item === "object" && typeof item.symbol === "string") {
        resultMap.set(normalizeSymbol(item.symbol), item as Record<string, unknown>);
      }
    }

    return uniqueSymbols.reduce<Record<string, MarketQuote>>((quotes, symbol) => {
      const rawQuote = resultMap.get(symbol);

      quotes[symbol] = rawQuote ? normalizeQuote(symbol, rawQuote) : createUnavailableQuote(symbol, "No market quote returned for this symbol.");
      return quotes;
    }, {});
  } catch (error) {
    const timedOut = isAbortError(error);
    const note = timedOut
      ? "Pricing request timed out. Using last known values while the market feed catches up."
      : "Pricing request unavailable. Using last known values.";

    return uniqueSymbols.reduce<Record<string, MarketQuote>>((quotes, symbol) => {
      quotes[symbol] = timedOut ? createDelayedQuote(symbol, note) : createUnavailableQuote(symbol, note);
      return quotes;
    }, {});
  } finally {
    clearTimeout(timeoutId);
  }
}

export function summarizeQuoteHealth(quotes: MarketQuote[]) {
  const delayedSymbols = quotes.filter((quote) => quote.status === "delayed").map((quote) => quote.symbol);
  const unavailableSymbols = quotes.filter((quote) => quote.status === "unavailable").map((quote) => quote.symbol);

  if (unavailableSymbols.length > 0) {
    return {
      label: "Unavailable pricing",
      message: `Live pricing unavailable for ${unavailableSymbols.join(", ")}. Using last known values.`,
      status: "unavailable" as const,
      symbols: unavailableSymbols
    };
  }

  if (delayedSymbols.length > 0) {
    return {
      label: "Delayed pricing",
      message: `Live pricing delayed for ${delayedSymbols.join(", ")}. Market values are shown with delayed labels.`,
      status: "delayed" as const,
      symbols: delayedSymbols
    };
  }

  return {
    label: "Live pricing",
    message: "Live pricing updated for supported market assets.",
    status: "live" as const,
    symbols: [] as string[]
  };
}
