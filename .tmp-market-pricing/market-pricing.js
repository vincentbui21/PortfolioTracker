"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseDojiGoldQuote = parseDojiGoldQuote;
exports.probeDcdsSources = probeDcdsSources;
exports.fetchMarketQuotes = fetchMarketQuotes;
exports.summarizeQuoteHealth = summarizeQuoteHealth;
const FMARKET_DCDS_API_URL = "https://oapi.fmarket.vn/mobile/res/product/get-nav-history";
const FMARKET_DCDS_PRODUCT_ID = 28;
const DRAGON_CAPITAL_DCDS_URL = "https://www.dragoncapital.com.vn/individual/vi/product/a0eJ2000001X9btIAC/dcds?_escaped_fragment_=";
const DRAGON_CAPITAL_DCDS_DIRECT_URL = "https://www.dragoncapital.com.vn/individual/vi/product/a0eJ2000001X9btIAC/dcds";
const DCDS_BING_SEARCH_URL = "https://www.bing.com/search?q=DCDS+NAV+Dragon+Capital";
const DCDS_SMONEY_URL = "https://smoney.com.vn/quy-dau-tu/DCDS";
const DCDS_VNFUNDS_URL = "https://vnfunds.vercel.app/hieu-suat-quy/dcds/";
const DCDS_LAST_KNOWN_NAV = 102530.31;
const DCDS_LAST_KNOWN_NAV_AS_OF = "2026-04-15T00:00:00Z";
const DOJI_GOLD_PRICE_URL = "https://giavang.doji.vn/";
const DOJI_GOLD_MIRROR_URL = "https://r.jina.ai/http://giavang.doji.vn/";
const DOJI_LAST_KNOWN_BUY_PRICE = 169800000;
const DOJI_LAST_KNOWN_AS_OF = "2026-04-15T17:37:00+07:00";
const DCDS_SOURCE_ATTEMPTS = [
    {
        label: "Dragon prerender",
        url: DRAGON_CAPITAL_DCDS_URL,
        headers: {
            Accept: "text/html"
        }
    },
    {
        label: "Dragon direct page",
        url: DRAGON_CAPITAL_DCDS_DIRECT_URL,
        headers: {
            Accept: "text/html"
        }
    },
    {
        label: "Dragon prerender bot header",
        url: DRAGON_CAPITAL_DCDS_URL,
        headers: {
            Accept: "text/html",
            "User-Agent": "Googlebot/2.1 (+http://www.google.com/bot.html)"
        }
    },
    {
        label: "Bing search snippet",
        url: DCDS_BING_SEARCH_URL,
        headers: {
            Accept: "text/html"
        }
    },
    {
        label: "Smoney page",
        url: DCDS_SMONEY_URL,
        headers: {
            Accept: "text/html"
        }
    },
    {
        label: "VNFunds page",
        url: DCDS_VNFUNDS_URL,
        headers: {
            Accept: "text/html"
        }
    },
    {
        label: "Jina mirror",
        url: `https://r.jina.ai/http://www.dragoncapital.com.vn/individual/vi/product/a0eJ2000001X9btIAC/dcds?_escaped_fragment_=`,
        headers: {
            Accept: "text/plain"
        }
    }
];
const STOOQ_SYMBOL_ALIASES = {
    VN100: ["vnm.us"],
    DCDS: ["dcds"]
};
const YAHOO_SYMBOL_ALIASES = {
    VN100: ["VNM"]
};
function normalizeSymbol(symbol) {
    return symbol.trim().toUpperCase();
}
function isWebPlatform() {
    return typeof document !== "undefined";
}
function toFixedCurrency(value) {
    return Number(value.toFixed(2));
}
function getQuoteCandidates(symbol) {
    const normalized = normalizeSymbol(symbol);
    const aliases = STOOQ_SYMBOL_ALIASES[normalized] ?? [normalized.toLowerCase()];
    return Array.from(new Set(aliases.map((alias) => alias.toLowerCase())));
}
function getYahooQuoteCandidates(symbol) {
    const normalized = normalizeSymbol(symbol);
    const aliases = YAHOO_SYMBOL_ALIASES[normalized] ?? [];
    return Array.from(new Set(aliases));
}
function isAbortError(error) {
    if (!error || typeof error !== "object") {
        return false;
    }
    const candidate = error;
    return candidate.name === "AbortError" || candidate.message === "Aborted";
}
function toDebugErrorMessage(error) {
    if (error instanceof Error) {
        return error.message;
    }
    if (typeof error === "string") {
        return error;
    }
    try {
        return JSON.stringify(error);
    }
    catch {
        return "Unknown error";
    }
}
function createUnavailableQuote(symbol, note) {
    return {
        symbol,
        price: null,
        status: "unavailable",
        asOf: null,
        source: null,
        note
    };
}
function createDelayedQuote(symbol, note) {
    return {
        symbol,
        price: null,
        status: "delayed",
        asOf: null,
        source: null,
        note
    };
}
function createWebPreviewQuote(symbol) {
    const note = symbol === "DCDS"
        ? "The web preview cannot reach the official Dragon Capital NAV page because the browser blocks cross-site requests. Open the app on mobile for live NAV."
        : symbol === "GOLD"
            ? "The web preview cannot reach the official Doji gold board because the browser blocks cross-site requests. Open the app on mobile for live Doji pricing."
            : "The web preview cannot reach third-party market feeds because the browser blocks cross-site requests. Open the app on mobile for live prices.";
    return {
        symbol,
        price: null,
        status: "unavailable",
        asOf: new Date().toISOString(),
        source: "Web preview limitation",
        note
    };
}
function parseVietnameseCurrencyValue(value) {
    const raw = value.replace(/[₫đ\s]/gi, "").trim();
    if (/^\d{1,3}(\.\d{3})+,\d+$/.test(raw)) {
        const parsed = Number(raw.replace(/\./g, "").replace(/,/g, "."));
        return Number.isFinite(parsed) ? toFixedCurrency(parsed) : null;
    }
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw)) {
        const parsed = Number(raw.replace(/,/g, ""));
        return Number.isFinite(parsed) ? toFixedCurrency(parsed) : null;
    }
    const parsed = Number(raw.replace(/,/g, "."));
    return Number.isFinite(parsed) ? toFixedCurrency(parsed) : null;
}
function parseVietnameseDateToIso(value) {
    const match = value.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})$/);
    if (!match) {
        return null;
    }
    const [, day, month, year] = match;
    return `${year}-${month}-${day}T00:00:00Z`;
}
function normalizeAsciiText(value) {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/&nbsp;/gi, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toUpperCase();
}
function parseDojiBoardTimestamp(payload) {
    const normalized = normalizeAsciiText(payload.replace(/<[^>]*>/g, " "));
    const match = normalized.match(/CAP\s*NHAP\s*LUC\s*:?\s*(\d{2}):(\d{2})\s*(\d{2})[\/\-](\d{2})[\/\-](\d{4})/i);
    if (!match) {
        return null;
    }
    const [, hour, minute, day, month, year] = match;
    return `${year}-${month}-${day}T${hour}:${minute}:00+07:00`;
}
function scaleDojiBoardPrice(rawValue) {
    const parsed = parseVietnameseCurrencyValue(rawValue);
    if (parsed === null) {
        return null;
    }
    return toFixedCurrency(parsed * 10000);
}
function parseDojiGoldQuote(payload) {
    const rowPattern = /<tr[^>]*>\s*<td[^>]*class=["']label["'][^>]*>(.*?)<\/td>\s*<td[^>]*>\s*([\d\.,]+)\s*<\/td>\s*<td[^>]*>\s*([\d\.,]+)\s*<\/td>/gis;
    const asOf = parseDojiBoardTimestamp(payload);
    let match;
    while ((match = rowPattern.exec(payload)) !== null) {
        const label = match[1]?.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() ?? "";
        const normalizedLabel = normalizeAsciiText(label);
        if (!normalizedLabel.includes("NHAN TRON 9999 HUNG THINH VUONG")) {
            continue;
        }
        const buyPrice = scaleDojiBoardPrice(match[2] ?? "");
        const sellPrice = scaleDojiBoardPrice(match[3] ?? "");
        if (buyPrice === null) {
            return {
                symbol: "GOLD",
                price: null,
                status: "unavailable",
                asOf,
                source: "DOJI official gold board",
                note: "The Doji Hưng Thịnh Vượng row was found but the buy-back price could not be parsed."
            };
        }
        return {
            symbol: "GOLD",
            price: buyPrice,
            status: "live",
            asOf,
            source: "DOJI official gold board",
            note: sellPrice === null
                ? "Using the official Doji Hưng Thịnh Vượng buy-back price for portfolio valuation."
                : `Using the official Doji Hưng Thịnh Vượng buy-back price for portfolio valuation. Buy-back ${buyPrice.toLocaleString("vi-VN")} ₫/lượng; sell ${sellPrice.toLocaleString("vi-VN")} ₫/lượng.`
        };
    }
    return {
        symbol: "GOLD",
        price: null,
        status: "unavailable",
        asOf,
        source: "DOJI official gold board",
        note: "The official Doji page did not include the Hưng Thịnh Vượng gold row in a parsable format."
    };
}
function buildIsoTimestamp(dateValue, timeValue) {
    if (!/^\d{8}$/.test(dateValue) || !/^\d{6}$/.test(timeValue)) {
        return null;
    }
    return `${dateValue.slice(0, 4)}-${dateValue.slice(4, 6)}-${dateValue.slice(6, 8)}T${timeValue.slice(0, 2)}:${timeValue.slice(2, 4)}:${timeValue.slice(4, 6)}Z`;
}
function formatCompactDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}${month}${day}`;
}
function buildDcdsApiDateRange() {
    const toDate = new Date();
    const fromDate = new Date(toDate);
    fromDate.setDate(fromDate.getDate() - 45);
    return {
        fromDate: formatCompactDate(fromDate),
        toDate: formatCompactDate(toDate)
    };
}
function parseFmarketDcdsQuote(payload) {
    const candidate = payload;
    const rows = Array.isArray(candidate?.data)
        ? candidate.data
            .filter((entry) => Number.isFinite(entry?.nav) && typeof entry?.navDate === "string")
            .sort((left, right) => new Date(left.navDate).getTime() - new Date(right.navDate).getTime())
        : [];
    const latest = rows.length > 0 ? rows[rows.length - 1] : undefined;
    if (!latest || !Number.isFinite(latest.nav)) {
        return {
            symbol: "DCDS",
            price: null,
            status: "unavailable",
            asOf: null,
            source: "FMarket NAV API",
            note: "DCDS NAV could not be found in the public API response."
        };
    }
    return {
        symbol: "DCDS",
        price: toFixedCurrency(latest.nav),
        status: "live",
        asOf: latest.navDate ? `${latest.navDate}T00:00:00Z` : null,
        source: "FMarket NAV API",
        note: "Using the latest public DCDS NAV from FMarket."
    };
}
function parseStooqQuote(symbol, candidate, payload) {
    const normalizedPayload = payload.trim();
    if (/Exceeded the daily hits limit/i.test(normalizedPayload)) {
        return createDelayedQuote(symbol, `Pricing provider limit reached for ${symbol}. Retrying with fallback source.`);
    }
    const matchedLine = normalizedPayload
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line.toUpperCase().startsWith(`${candidate.toUpperCase()},`) || /^[A-Z0-9.=/-]+,\d{8},\d{6},/i.test(line)) ?? "";
    const columns = matchedLine.split(",").map((value) => value.trim());
    if (columns.length < 7 || columns[0].toUpperCase() === "N/D") {
        return createUnavailableQuote(symbol, `No market quote returned for ${symbol}.`);
    }
    const [, dateValue, timeValue, , , , closeValue] = columns;
    const close = Number(closeValue);
    if (!Number.isFinite(close)) {
        return createUnavailableQuote(symbol, `Quote data unavailable for ${symbol}. Using the last known value.`);
    }
    return {
        symbol,
        price: toFixedCurrency(close),
        status: "live",
        asOf: buildIsoTimestamp(dateValue, timeValue),
        source: "Stooq",
        note: candidate.toUpperCase() !== symbol ? `Using ${candidate.toUpperCase()} as a live market proxy for ${symbol}.` : null
    };
}
function parseDcdsQuote(payload, sourceLabel = "Dragon Capital") {
    const normalizedText = payload.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
    const patterns = [
        /NAV\/?ccq.*?(\d{2}[\/\-]\d{2}[\/\-]\d{4}).*?([\d\.,]+)\s*(?:₫|VNĐ)/i,
        /Giá\s+NAV\s*\(ngày\s*(\d{2}[\/\-]\d{2}[\/\-]\d{4})\)\s*:?\s*([\d\.,]+)\s*(?:₫|VNĐ)/i,
        /NAV\s+hiện\s+tại[^\d]{0,20}([\d\.,]+)\s*(?:₫|VNĐ)?/i
    ];
    let publishedDate = null;
    let navValue = null;
    for (const pattern of patterns) {
        const match = normalizedText.match(pattern);
        if (match) {
            if (match.length >= 3) {
                publishedDate = match[1] ?? null;
                navValue = match[2] ?? null;
            }
            else if (match.length >= 2) {
                navValue = match[1] ?? null;
            }
            break;
        }
    }
    if (!navValue) {
        return {
            symbol: "DCDS",
            price: null,
            status: "unavailable",
            asOf: publishedDate ? parseVietnameseDateToIso(publishedDate) : null,
            source: sourceLabel,
            note: "DCDS NAV could not be found in the source response."
        };
    }
    const parsedValue = parseVietnameseCurrencyValue(navValue);
    if (parsedValue === null) {
        return {
            symbol: "DCDS",
            price: null,
            status: "unavailable",
            asOf: publishedDate ? parseVietnameseDateToIso(publishedDate) : null,
            source: sourceLabel,
            note: "DCDS NAV could not be parsed from the source response."
        };
    }
    return {
        symbol: "DCDS",
        price: parsedValue,
        status: "live",
        asOf: publishedDate ? parseVietnameseDateToIso(publishedDate) : null,
        source: sourceLabel,
        note: `Using the latest published DCDS NAV from ${sourceLabel}.`
    };
}
async function runFmarketDcdsAttempt(timeoutMs = 5000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const { fromDate, toDate } = buildDcdsApiDateRange();
        const response = await fetch(FMARKET_DCDS_API_URL, {
            method: "POST",
            signal: controller.signal,
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                isAllData: 0,
                fromDate,
                toDate,
                productId: FMARKET_DCDS_PRODUCT_ID
            })
        });
        if (!response.ok) {
            return {
                probe: {
                    label: "FMarket NAV API",
                    outcome: "http-error",
                    detail: `HTTP ${response.status}`,
                    nav: null,
                    asOf: null
                },
                quote: null
            };
        }
        const payload = (await response.json());
        const quote = parseFmarketDcdsQuote(payload);
        if (quote.price !== null) {
            return {
                probe: {
                    label: "FMarket NAV API",
                    outcome: "working",
                    detail: quote.note ?? "NAV found",
                    nav: `${quote.price.toLocaleString("vi-VN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₫`,
                    asOf: quote.asOf
                },
                quote
            };
        }
        return {
            probe: {
                label: "FMarket NAV API",
                outcome: "parse-failed",
                detail: quote.note ?? "NAV not found in API response",
                nav: null,
                asOf: quote.asOf
            },
            quote: null
        };
    }
    catch (error) {
        return {
            probe: {
                label: "FMarket NAV API",
                outcome: "network-failed",
                detail: isAbortError(error) ? "Request timed out" : toDebugErrorMessage(error),
                nav: null,
                asOf: null
            },
            quote: null
        };
    }
    finally {
        clearTimeout(timeoutId);
    }
}
async function runDcdsSourceAttempt(attempt, timeoutMs = 5000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(attempt.url, {
            method: "GET",
            signal: controller.signal,
            headers: attempt.headers
        });
        if (!response.ok) {
            return {
                probe: {
                    label: attempt.label,
                    outcome: "http-error",
                    detail: `HTTP ${response.status}`,
                    nav: null,
                    asOf: null
                },
                quote: null
            };
        }
        const payload = await response.text();
        const quote = parseDcdsQuote(payload, attempt.label);
        if (quote.price !== null) {
            return {
                probe: {
                    label: attempt.label,
                    outcome: "working",
                    detail: quote.note ?? "NAV found",
                    nav: `${quote.price.toLocaleString("vi-VN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₫`,
                    asOf: quote.asOf
                },
                quote
            };
        }
        return {
            probe: {
                label: attempt.label,
                outcome: "parse-failed",
                detail: quote.note ?? "NAV not found in response",
                nav: null,
                asOf: quote.asOf
            },
            quote: null
        };
    }
    catch (error) {
        return {
            probe: {
                label: attempt.label,
                outcome: "network-failed",
                detail: isAbortError(error) ? "Request timed out" : toDebugErrorMessage(error),
                nav: null,
                asOf: null
            },
            quote: null
        };
    }
    finally {
        clearTimeout(timeoutId);
    }
}
async function probeDcdsSources(timeoutMs = 5000) {
    const probes = [];
    const apiResult = await runFmarketDcdsAttempt(timeoutMs);
    probes.push(apiResult.probe);
    for (const attempt of DCDS_SOURCE_ATTEMPTS) {
        const result = await runDcdsSourceAttempt(attempt, timeoutMs);
        probes.push(result.probe);
    }
    return probes;
}
async function fetchDcdsQuote(timeoutMs = 5000) {
    const apiResult = await runFmarketDcdsAttempt(timeoutMs);
    if (apiResult.quote) {
        return apiResult.quote;
    }
    let lastFailureMessage = `${apiResult.probe.label}: ${apiResult.probe.detail}`;
    for (const attempt of DCDS_SOURCE_ATTEMPTS) {
        const result = await runDcdsSourceAttempt(attempt, timeoutMs);
        if (result.quote) {
            return result.quote;
        }
        lastFailureMessage = `${result.probe.label}: ${result.probe.detail}`;
    }
    return {
        symbol: "DCDS",
        price: DCDS_LAST_KNOWN_NAV,
        status: "delayed",
        asOf: DCDS_LAST_KNOWN_NAV_AS_OF,
        source: "FMarket NAV API",
        note: `${lastFailureMessage} Latest verified NAV: 102.530,31 ₫ on 15/04/2026.`
    };
}
async function fetchDojiGoldQuote(timeoutMs = 5000) {
    const attempts = [
        { label: "DOJI official gold board", url: DOJI_GOLD_PRICE_URL, accept: "text/html" },
        { label: "DOJI gold board mirror", url: DOJI_GOLD_MIRROR_URL, accept: "text/plain" }
    ];
    let lastFailureMessage = "The official Doji gold board did not return a parsable Hưng Thịnh Vượng quote.";
    for (const attempt of attempts) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const response = await fetch(attempt.url, {
                method: "GET",
                signal: controller.signal,
                headers: {
                    Accept: attempt.accept
                }
            });
            if (!response.ok) {
                lastFailureMessage = `${attempt.label}: HTTP ${response.status}`;
                continue;
            }
            const payload = await response.text();
            const quote = parseDojiGoldQuote(payload);
            if (quote.price !== null) {
                return quote;
            }
            lastFailureMessage = quote.note ?? `${attempt.label}: parse failed`;
        }
        catch (error) {
            lastFailureMessage = isAbortError(error)
                ? `${attempt.label}: request timed out`
                : `${attempt.label}: ${toDebugErrorMessage(error)}`;
        }
        finally {
            clearTimeout(timeoutId);
        }
    }
    return {
        symbol: "GOLD",
        price: DOJI_LAST_KNOWN_BUY_PRICE,
        status: "delayed",
        asOf: DOJI_LAST_KNOWN_AS_OF,
        source: "DOJI official gold board",
        note: `${lastFailureMessage} Using the latest verified Doji Hưng Thịnh Vượng buy-back price.`
    };
}
async function fetchSingleMarketQuote(symbol, timeoutMs = 5000) {
    if (isWebPlatform()) {
        return createWebPreviewQuote(symbol);
    }
    if (symbol === "DCDS") {
        return fetchDcdsQuote(timeoutMs);
    }
    if (symbol === "GOLD") {
        return fetchDojiGoldQuote(timeoutMs);
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
        let lastUnavailable = null;
        for (const candidate of getYahooQuoteCandidates(symbol)) {
            const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(candidate)}?interval=1d&range=5d`;
            const response = await fetch(url, {
                method: "GET",
                signal: controller.signal,
                headers: {
                    Accept: "application/json"
                }
            });
            if (!response.ok) {
                continue;
            }
            const payload = await response.text();
            const parsed = JSON.parse(payload);
            const meta = parsed.chart?.result?.[0]?.meta;
            const resolvedPrice = Number(meta?.regularMarketPrice ?? meta?.chartPreviousClose);
            if (Number.isFinite(resolvedPrice)) {
                return {
                    symbol,
                    price: toFixedCurrency(resolvedPrice),
                    status: "live",
                    asOf: Number.isFinite(meta?.regularMarketTime) ? new Date(meta?.regularMarketTime * 1000).toISOString() : null,
                    source: "Yahoo Finance",
                    note: candidate.toUpperCase() !== symbol ? `Using ${candidate.toUpperCase()} as a live market proxy for ${symbol}.` : null
                };
            }
        }
        for (const candidate of getQuoteCandidates(symbol)) {
            const urls = [
                `https://stooq.com/q/l/?s=${encodeURIComponent(candidate)}&i=d`,
                `https://r.jina.ai/http://stooq.com/q/l/?s=${encodeURIComponent(candidate)}&i=d`
            ];
            for (const url of urls) {
                const response = await fetch(url, {
                    method: "GET",
                    signal: controller.signal,
                    headers: {
                        Accept: "text/plain"
                    }
                });
                if (!response.ok) {
                    continue;
                }
                const payload = await response.text();
                const quote = parseStooqQuote(symbol, candidate, payload);
                if (quote.price !== null) {
                    return quote;
                }
                lastUnavailable = quote;
            }
        }
        return lastUnavailable ?? createUnavailableQuote(symbol, `Pricing request unavailable for ${symbol}. Using last known values.`);
    }
    catch (error) {
        const timedOut = isAbortError(error);
        const note = timedOut
            ? `Pricing request timed out for ${symbol}. Using last known values while the market feed catches up.`
            : `Pricing request unavailable for ${symbol}. Using last known values.`;
        return timedOut ? createDelayedQuote(symbol, note) : createUnavailableQuote(symbol, note);
    }
    finally {
        clearTimeout(timeoutId);
    }
}
async function fetchMarketQuotes(symbols, timeoutMs = 5000) {
    const uniqueSymbols = Array.from(new Set(symbols.map(normalizeSymbol).filter(Boolean)));
    if (uniqueSymbols.length === 0) {
        return {};
    }
    const resolvedQuotes = await Promise.all(uniqueSymbols.map(async (symbol) => [symbol, await fetchSingleMarketQuote(symbol, timeoutMs)]));
    return Object.fromEntries(resolvedQuotes);
}
function summarizeQuoteHealth(quotes) {
    const delayedSymbols = quotes.filter((quote) => quote.status === "delayed").map((quote) => quote.symbol);
    const unavailableSymbols = quotes.filter((quote) => quote.status === "unavailable").map((quote) => quote.symbol);
    if (unavailableSymbols.length > 0) {
        return {
            label: "Unavailable pricing",
            message: `Live pricing unavailable for ${unavailableSymbols.join(", ")}. Using last known values.`,
            status: "unavailable",
            symbols: unavailableSymbols
        };
    }
    if (delayedSymbols.length > 0) {
        return {
            label: "Delayed pricing",
            message: `Live pricing delayed for ${delayedSymbols.join(", ")}. Market values are shown with delayed labels.`,
            status: "delayed",
            symbols: delayedSymbols
        };
    }
    return {
        label: "Live pricing",
        message: "Live pricing updated for supported market assets.",
        status: "live",
        symbols: []
    };
}
