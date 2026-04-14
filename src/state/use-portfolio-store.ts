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

function roundCurrency(value: number) {
	return Number(value.toFixed(2));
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

	const totalValue = roundCurrency(
		updatedHoldings.reduce((sum, holding) => sum + holding.shares * holding.price, 0)
	);
	const overallCostBasis = updatedHoldings.reduce((sum, holding) => sum + holding.costBasis, 0);
	const overallGainLoss = roundCurrency(totalValue - overallCostBasis);
	const overallGainLossPercent = overallCostBasis > 0 ? roundCurrency((overallGainLoss / overallCostBasis) * 100) : 0;
	const dayChange = roundCurrency(totalValue - baselineTotalValue);
	const dayChangePercent = baselineTotalValue > 0 ? roundCurrency((dayChange / baselineTotalValue) * 100) : 0;

	const holdingsWithAllocation = updatedHoldings.map((holding) => {
		const holdingValue = holding.shares * holding.price;

		return {
			...holding,
			allocation: totalValue > 0 ? roundCurrency((holdingValue / totalValue) * 100) : 0
		};
	});

	const equitiesValue = holdingsWithAllocation
		.filter((holding) => holding.symbol === "AAPL" || holding.symbol === "MSFT")
		.reduce((sum, holding) => sum + holding.shares * holding.price, 0);
	const equitiesCost = holdingsWithAllocation
		.filter((holding) => holding.symbol === "AAPL" || holding.symbol === "MSFT")
		.reduce((sum, holding) => sum + holding.costBasis, 0);

	const etfValue = holdingsWithAllocation
		.filter((holding) => holding.symbol === "VTI")
		.reduce((sum, holding) => sum + holding.shares * holding.price, 0);
	const etfCost = holdingsWithAllocation
		.filter((holding) => holding.symbol === "VTI")
		.reduce((sum, holding) => sum + holding.costBasis, 0);

	const cashValue = holdingsWithAllocation
		.filter((holding) => holding.symbol === "CASH")
		.reduce((sum, holding) => sum + holding.shares * holding.price, 0);

	const assetClassSummaries: typeof portfolioFixtures.assetClassSummaries = [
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
	];

	return {
		holdings: holdingsWithAllocation,
		totalValue,
		overallGainLoss,
		overallGainLossPercent,
		dayChange,
		dayChangePercent,
		assetClassSummaries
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
	setLocalActionPending: (isLocalActionPending) => set({ isLocalActionPending }),
	setOffline: (isOffline) => set({ isOffline }),
	setDataStale: (isDataStale) => set({ isDataStale }),
	setSelectedAssetClass: (selectedAssetClass) => set({ selectedAssetClass })
}));