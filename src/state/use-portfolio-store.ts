import { create } from "zustand";

import { portfolioFixtures } from "@/src/data/portfolio-fixtures";

const REFRESH_FAILURE_RATE = 0.3;
const REFRESH_MIN_DELAY_MS = 900;
const REFRESH_MAX_DELAY_MS = 2200;

type RefreshResult = {
	holdings: typeof portfolioFixtures.holdings;
	totalValue: number;
	overallGainLoss: number;
	overallGainLossPercent: number;
	dayChange: number;
	dayChangePercent: number;
	assetClassSummaries: typeof portfolioFixtures.assetClassSummaries;
};

type PortfolioSnapshot = {
	holdings: typeof portfolioFixtures.holdings;
	totalValue: number;
	overallGainLoss: number;
	overallGainLossPercent: number;
	assetClassSummaries: typeof portfolioFixtures.assetClassSummaries;
};

export type BuyTransactionInput = {
	symbol: string;
	quantity: number;
	investedAmount: number;
	tradeDate: string;
	acquisitionFees: number;
};

function roundCurrency(value: number) {
	return Number(value.toFixed(2));
}

function roundQuantity(value: number) {
	return Number(value.toFixed(4));
}

function getAssetClassForSymbol(symbol: string) {
	if (symbol === "CASH") {
		return "cash" as const;
	}

	if (symbol === "VTI") {
		return "etfs" as const;
	}

	return "equities" as const;
}

function formatRelativeTimestamp(date: Date) {
	return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function derivePortfolioSnapshot(holdings: typeof portfolioFixtures.holdings): PortfolioSnapshot {
	const totalValue = roundCurrency(holdings.reduce((sum, holding) => sum + holding.shares * holding.price, 0));
	const overallCostBasis = roundCurrency(holdings.reduce((sum, holding) => sum + holding.costBasis, 0));
	const overallGainLoss = roundCurrency(totalValue - overallCostBasis);
	const overallGainLossPercent = overallCostBasis > 0 ? roundCurrency((overallGainLoss / overallCostBasis) * 100) : 0;

	const holdingsWithAllocation = holdings.map((holding) => {
		const holdingValue = holding.shares * holding.price;

		return {
			...holding,
			allocation: totalValue > 0 ? roundCurrency((holdingValue / totalValue) * 100) : 0
		};
	});

	const equitiesValue = holdingsWithAllocation
		.filter((holding) => getAssetClassForSymbol(holding.symbol) === "equities")
		.reduce((sum, holding) => sum + holding.shares * holding.price, 0);
	const equitiesCost = holdingsWithAllocation
		.filter((holding) => getAssetClassForSymbol(holding.symbol) === "equities")
		.reduce((sum, holding) => sum + holding.costBasis, 0);

	const etfValue = holdingsWithAllocation
		.filter((holding) => getAssetClassForSymbol(holding.symbol) === "etfs")
		.reduce((sum, holding) => sum + holding.shares * holding.price, 0);
	const etfCost = holdingsWithAllocation
		.filter((holding) => getAssetClassForSymbol(holding.symbol) === "etfs")
		.reduce((sum, holding) => sum + holding.costBasis, 0);

	const cashValue = holdingsWithAllocation
		.filter((holding) => getAssetClassForSymbol(holding.symbol) === "cash")
		.reduce((sum, holding) => sum + holding.shares * holding.price, 0);

	return {
		holdings: holdingsWithAllocation,
		totalValue,
		overallGainLoss,
		overallGainLossPercent,
		assetClassSummaries: [
			{
				key: "all",
				label: "All assets",
				value: totalValue,
				gainLoss: overallGainLoss,
				allocation: 100
			},
			{
				key: "equities",
				label: "Equities",
				value: roundCurrency(equitiesValue),
				gainLoss: roundCurrency(equitiesValue - equitiesCost),
				allocation: totalValue > 0 ? roundCurrency((equitiesValue / totalValue) * 100) : 0
			},
			{
				key: "etfs",
				label: "ETFs",
				value: roundCurrency(etfValue),
				gainLoss: roundCurrency(etfValue - etfCost),
				allocation: totalValue > 0 ? roundCurrency((etfValue / totalValue) * 100) : 0
			},
			{
				key: "cash",
				label: "Cash",
				value: roundCurrency(cashValue),
				gainLoss: 0,
				allocation: totalValue > 0 ? roundCurrency((cashValue / totalValue) * 100) : 0
			}
		]
	};
}

function delay(ms: number) {
	return new Promise<void>((resolve) => {
		setTimeout(resolve, ms);
	});
}

function randomInRange(min: number, max: number) {
	return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function fetchLatestValuationsFromPricing(
	holdings: typeof portfolioFixtures.holdings,
	baselineTotalValue: number
): Promise<RefreshResult> {
	await delay(randomInRange(REFRESH_MIN_DELAY_MS, REFRESH_MAX_DELAY_MS));

	if (Math.random() < REFRESH_FAILURE_RATE) {
		throw new Error("Pricing service timeout");
	}

	const updatedHoldings = holdings.map((holding) => {
		if (holding.symbol === "CASH") {
			return holding;
		}

		const changePercent = (Math.random() - 0.5) * 0.04;
		const nextPrice = roundCurrency(holding.price * (1 + changePercent));

		return {
			...holding,
			price: nextPrice,
			allocation: 0
		};
	});
	const snapshot = derivePortfolioSnapshot(updatedHoldings);
	const totalValue = snapshot.totalValue;
	const dayChange = roundCurrency(totalValue - baselineTotalValue);
	const dayChangePercent = baselineTotalValue > 0 ? roundCurrency((dayChange / baselineTotalValue) * 100) : 0;

	return {
		holdings: snapshot.holdings,
		totalValue: snapshot.totalValue,
		overallGainLoss: snapshot.overallGainLoss,
		overallGainLossPercent: snapshot.overallGainLossPercent,
		dayChange,
		dayChangePercent,
		assetClassSummaries: snapshot.assetClassSummaries
	};
}

type PortfolioStore = typeof portfolioFixtures & {
	isLoading: boolean;
	isRefreshing: boolean;
	isLocalActionPending: boolean;
	isOffline: boolean;
	isDataStale: boolean;
	lastUpdatedAt: string | null;
	refreshError: string | null;
	selectedAssetClass: typeof portfolioFixtures.selectedAssetClass;
	setLoading: (isLoading: boolean) => void;
	refreshPortfolio: () => Promise<void>;
	addBuyTransaction: (input: BuyTransactionInput) => Promise<{ success: true } | { success: false; error: string }>;
	setLocalActionPending: (isLocalActionPending: boolean) => void;
	setOffline: (isOffline: boolean) => void;
	setDataStale: (isDataStale: boolean) => void;
	setSelectedAssetClass: (selectedAssetClass: PortfolioStore["selectedAssetClass"]) => void;
};

export const usePortfolioStore = create<PortfolioStore>((set, get) => ({
	...portfolioFixtures,
	isLoading: true,
	isRefreshing: false,
	isLocalActionPending: false,
	isOffline: false,
	isDataStale: false,
	lastUpdatedAt: new Date().toISOString(),
	refreshError: null,
	selectedAssetClass: portfolioFixtures.selectedAssetClass,
	setLoading: (isLoading) => set({ isLoading }),
	refreshPortfolio: async () => {
		if (get().isRefreshing) {
			return;
		}

		const previous = get();

		set({
			isRefreshing: true,
			refreshError: null
		});

		try {
			const refreshed = await fetchLatestValuationsFromPricing(previous.holdings, previous.totalValue);

			set({
				...refreshed,
				isRefreshing: false,
				isDataStale: false,
				isOffline: false,
				lastUpdatedAt: new Date().toISOString(),
				refreshError: null
			});
		} catch {
			set({
				isRefreshing: false,
				isDataStale: true,
				isOffline: false,
				refreshError: "Refresh did not complete. Showing your last known values. Try again in a moment."
			});
		}
	},
	addBuyTransaction: async (input) => {
		const symbol = input.symbol.trim().toUpperCase();
		const quantity = roundQuantity(input.quantity);
		const investedAmount = roundCurrency(input.investedAmount);
		const acquisitionFees = roundCurrency(input.acquisitionFees);
		const tradeDate = input.tradeDate.trim();

		if (!symbol) {
			return { success: false, error: "Select an asset symbol before saving." };
		}

		if (!Number.isFinite(quantity) || quantity <= 0) {
			return { success: false, error: "Enter a valid quantity greater than zero." };
		}

		if (!Number.isFinite(investedAmount) || investedAmount <= 0) {
			return { success: false, error: "Enter a valid invested amount greater than zero." };
		}

		if (!Number.isFinite(acquisitionFees) || acquisitionFees < 0) {
			return { success: false, error: "Acquisition fees must be zero or greater." };
		}

		if (!/^\d{4}-\d{2}-\d{2}$/.test(tradeDate)) {
			return { success: false, error: "Use trade date format YYYY-MM-DD." };
		}

		const tradeDateValue = new Date(`${tradeDate}T00:00:00.000Z`);

		if (Number.isNaN(tradeDateValue.getTime())) {
			return { success: false, error: "Enter a valid trade date." };
		}

		set({ isLocalActionPending: true });

		try {
			await delay(250);

			const currentState = get();
			const existingHolding = currentState.holdings.find((holding) => holding.symbol === symbol);
			const unitPrice = roundCurrency(investedAmount / quantity);
			const nextCostBasisForLot = roundCurrency(investedAmount + acquisitionFees);
			const holdingName = existingHolding?.name ?? `${symbol} position`;

			const updatedHoldings = existingHolding
				? currentState.holdings.map((holding) => {
						if (holding.symbol !== symbol) {
							return holding;
						}

						const nextShares = roundQuantity(holding.shares + quantity);
						const nextCostBasis = roundCurrency(holding.costBasis + nextCostBasisForLot);

						return {
							...holding,
							shares: nextShares,
							costBasis: nextCostBasis,
							price: holding.price > 0 ? holding.price : unitPrice
						};
					})
				: [
						...currentState.holdings,
						{
							symbol,
							name: holdingName,
							shares: quantity,
							price: unitPrice,
							costBasis: nextCostBasisForLot,
							allocation: 0
						}
					];

			const snapshot = derivePortfolioSnapshot(updatedHoldings);
			const now = new Date();
			const transaction = {
				id: `tx-${now.getTime()}`,
				symbol,
				quantity,
				investedAmount,
				acquisitionFees,
				tradeDate,
				unitPrice,
				createdAt: now.toISOString()
			};

			const nextDayChange = roundCurrency(snapshot.totalValue - currentState.totalValue);
			const nextDayChangePercent = currentState.totalValue > 0 ? roundCurrency((nextDayChange / currentState.totalValue) * 100) : 0;

			set({
				...snapshot,
				transactions: [transaction, ...currentState.transactions],
				activities: [
					{
						id: `activity-${now.getTime()}`,
						title: `Buy recorded for ${symbol}`,
						detail: `Bought ${quantity.toFixed(4)} shares for $${investedAmount.toFixed(2)} with $${acquisitionFees.toFixed(2)} in fees.`,
						timestamp: formatRelativeTimestamp(now)
					},
					...currentState.activities
				],
				dayChange: nextDayChange,
				dayChangePercent: nextDayChangePercent,
				isLocalActionPending: false,
				isDataStale: false,
				refreshError: null,
				lastUpdatedAt: now.toISOString()
			});

			return { success: true };
		} catch {
			set({ isLocalActionPending: false });

			return { success: false, error: "Unable to save transaction right now. Please retry." };
		}
	},
	setLocalActionPending: (isLocalActionPending) => set({ isLocalActionPending }),
	setOffline: (isOffline) => set({ isOffline }),
	setDataStale: (isDataStale) => set({ isDataStale }),
	setSelectedAssetClass: (selectedAssetClass) => set({ selectedAssetClass })
}));