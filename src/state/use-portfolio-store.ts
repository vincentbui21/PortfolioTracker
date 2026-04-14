import { create } from "zustand";

import { portfolioFixtures, type BuyTransaction, type SellTransaction, type TransactionAuditRecord } from "@/src/data/portfolio-fixtures";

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

export type EditTransactionInput = {
	transactionId: string;
	quantity: number;
	investedAmount: number;
	tradeDate: string;
	acquisitionFees: number;
};

export type SellTransactionInput = {
	symbol: string;
	quantity: number;
	proceeds: number;
	tradeDate: string;
};

type TransactionActionResult = Promise<{ success: true } | { success: false; error: string }>;

type BuyTransactionRecord = BuyTransaction;
type SellTransactionRecord = SellTransaction;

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

function normalizeTransactionValues({
	quantity,
	investedAmount,
	acquisitionFees,
	tradeDate
}: {
	quantity: number;
	investedAmount: number;
	acquisitionFees: number;
	tradeDate: string;
}) {
	const normalizedQuantity = roundQuantity(quantity);
	const normalizedInvestedAmount = roundCurrency(investedAmount);
	const normalizedAcquisitionFees = roundCurrency(acquisitionFees);
	const normalizedTradeDate = tradeDate.trim();
	const unitPrice = roundCurrency(normalizedInvestedAmount / normalizedQuantity);

	return {
		quantity: normalizedQuantity,
		investedAmount: normalizedInvestedAmount,
		acquisitionFees: normalizedAcquisitionFees,
		tradeDate: normalizedTradeDate,
		unitPrice
	};
}

function normalizeSellTransactionValues({
	quantity,
	proceeds,
	tradeDate
}: {
	quantity: number;
	proceeds: number;
	tradeDate: string;
}) {
	const normalizedQuantity = roundQuantity(quantity);
	const normalizedProceeds = roundCurrency(proceeds);
	const normalizedTradeDate = tradeDate.trim();
	const unitPrice = roundCurrency(normalizedProceeds / normalizedQuantity);

	return {
		quantity: normalizedQuantity,
		proceeds: normalizedProceeds,
		tradeDate: normalizedTradeDate,
		unitPrice
	};
}

function getTransactionValidationError({
	symbol,
	quantity,
	investedAmount,
	acquisitionFees,
	tradeDate
}: {
	symbol: string;
	quantity: number;
	investedAmount: number;
	acquisitionFees: number;
	tradeDate: string;
}) {
	if (!symbol) {
		return "Select an asset symbol before saving.";
	}

	if (!Number.isFinite(quantity) || quantity <= 0) {
		return "Enter a valid quantity greater than zero.";
	}

	if (!Number.isFinite(investedAmount) || investedAmount <= 0) {
		return "Enter a valid invested amount greater than zero.";
	}

	if (!Number.isFinite(acquisitionFees) || acquisitionFees < 0) {
		return "Acquisition fees must be zero or greater.";
	}

	if (!/^\d{4}-\d{2}-\d{2}$/.test(tradeDate)) {
		return "Use trade date format YYYY-MM-DD.";
	}

	const tradeDateValue = new Date(`${tradeDate}T00:00:00.000Z`);

	if (Number.isNaN(tradeDateValue.getTime())) {
		return "Enter a valid trade date.";
	}

	return null;
}

function getSellTransactionValidationError({
	symbol,
	quantity,
	proceeds,
	tradeDate,
	availableQuantity
}: {
	symbol: string;
	quantity: number;
	proceeds: number;
	tradeDate: string;
	availableQuantity: number;
}) {
	const baseValidation = getTransactionValidationError({ symbol, quantity, investedAmount: proceeds, acquisitionFees: 0, tradeDate });

	if (baseValidation && baseValidation !== "Enter a valid invested amount greater than zero.") {
		return baseValidation;
	}

	if (!Number.isFinite(proceeds) || proceeds <= 0) {
		return "Enter a valid proceeds amount greater than zero.";
	}

	if (quantity > availableQuantity) {
		return `You can only sell up to ${availableQuantity.toFixed(4)} shares.`;
	}

	return null;
}

function applyTransactionLotToHoldings({
	holdings,
	transaction,
	direction
}: {
	holdings: typeof portfolioFixtures.holdings;
	transaction: typeof portfolioFixtures.transactions[number];
	direction: 1 | -1;
}) {
	const symbol = transaction.symbol;
	const existingHolding = holdings.find((holding) => holding.symbol === symbol);
	const lotShares = roundQuantity(transaction.quantity * direction);
	const lotCostBasis = roundCurrency((transaction.investedAmount + transaction.acquisitionFees) * direction);

	if (!existingHolding && direction < 0) {
		return holdings;
	}

	if (!existingHolding) {
		return [
			...holdings,
			{
				symbol,
				name: `${symbol} position`,
				shares: roundQuantity(Math.max(lotShares, 0)),
				price: transaction.unitPrice,
				costBasis: roundCurrency(Math.max(lotCostBasis, 0)),
				allocation: 0
			}
		];
	}

	const nextShares = roundQuantity(existingHolding.shares + lotShares);
	const nextCostBasis = roundCurrency(existingHolding.costBasis + lotCostBasis);

	const nextHoldings = holdings
		.map((holding) => {
			if (holding.symbol !== symbol) {
				return holding;
			}

			return {
				...holding,
				shares: nextShares,
				costBasis: nextCostBasis,
				price: holding.price > 0 ? holding.price : transaction.unitPrice
			};
		})
		.filter((holding) => !(holding.symbol === symbol && holding.shares <= 0));

	return nextHoldings;
}

function applyBuyTransactionToHoldings({
	holdings,
	transaction
}: {
	holdings: typeof portfolioFixtures.holdings;
	transaction: BuyTransactionRecord;
}) {
	const symbol = transaction.symbol;
	const existingHolding = holdings.find((holding) => holding.symbol === symbol);
	const lotShares = transaction.quantity;
	const lotCostBasis = roundCurrency(transaction.investedAmount + transaction.acquisitionFees);

	if (!existingHolding) {
		return [
			...holdings,
			{
				symbol,
				name: `${symbol} position`,
				shares: lotShares,
				price: transaction.unitPrice,
				costBasis: lotCostBasis,
				allocation: 0
			}
		];
	}

	const nextShares = roundQuantity(existingHolding.shares + lotShares);
	const nextCostBasis = roundCurrency(existingHolding.costBasis + lotCostBasis);

	return holdings.map((holding) => {
		if (holding.symbol !== symbol) {
			return holding;
		}

		return {
			...holding,
			shares: nextShares,
			costBasis: nextCostBasis,
			price: holding.price > 0 ? holding.price : transaction.unitPrice
		};
	});
}

function applySellTransactionToHoldings({
	holdings,
	transaction
}: {
	holdings: typeof portfolioFixtures.holdings;
	transaction: SellTransactionRecord;
}) {
	const symbol = transaction.symbol;
	const existingHolding = holdings.find((holding) => holding.symbol === symbol);

	if (!existingHolding) {
		return holdings;
	}

	const averageCostPerShare = existingHolding.shares > 0 ? existingHolding.costBasis / existingHolding.shares : 0;
	const costBasisDisposed = roundCurrency(averageCostPerShare * transaction.quantity);
	const nextShares = roundQuantity(Math.max(existingHolding.shares - transaction.quantity, 0));
	const nextCostBasis = roundCurrency(Math.max(existingHolding.costBasis - costBasisDisposed, 0));

	const holdingsAfterSell = holdings
		.map((holding) => {
			if (holding.symbol !== symbol) {
				return holding;
			}

			return {
				...holding,
				shares: nextShares,
				costBasis: nextCostBasis,
				price: holding.price
			};
		});

	const cashHoldingIndex = holdingsAfterSell.findIndex((holding) => holding.symbol === "CASH");

	if (cashHoldingIndex >= 0) {
		const cashHolding = holdingsAfterSell[cashHoldingIndex];
		holdingsAfterSell[cashHoldingIndex] = {
			...cashHolding,
			price: roundCurrency(cashHolding.price + transaction.proceeds),
			costBasis: roundCurrency(cashHolding.costBasis + transaction.proceeds)
		};
	}

	return holdingsAfterSell;
}

function getChangedFields(
	before: BuyTransactionRecord,
	after: BuyTransactionRecord
) {
	const changedFields: Array<"quantity" | "investedAmount" | "acquisitionFees" | "tradeDate" | "unitPrice"> = [];

	if (before.quantity !== after.quantity) {
		changedFields.push("quantity");
	}

	if (before.investedAmount !== after.investedAmount) {
		changedFields.push("investedAmount");
	}

	if (before.acquisitionFees !== after.acquisitionFees) {
		changedFields.push("acquisitionFees");
	}

	if (before.tradeDate !== after.tradeDate) {
		changedFields.push("tradeDate");
	}

	if (before.unitPrice !== after.unitPrice) {
		changedFields.push("unitPrice");
	}

	return changedFields;
}

function deriveRealizedTotalsFromSellTransactions(sellTransactions: SellTransactionRecord[]) {
	const realizedGainLossBySymbol: Record<string, number> = {};
	let realizedGainLoss = 0;
	let realizedCostBasis = 0;

	for (const transaction of sellTransactions) {
		realizedGainLoss += transaction.realizedGainLoss;
		realizedCostBasis += transaction.costBasisDisposed;
		realizedGainLossBySymbol[transaction.symbol] = roundCurrency((realizedGainLossBySymbol[transaction.symbol] ?? 0) + transaction.realizedGainLoss);
	}

	return {
		realizedGainLoss: roundCurrency(realizedGainLoss),
		realizedCostBasis: roundCurrency(realizedCostBasis),
		realizedGainLossPercent: realizedCostBasis > 0 ? roundCurrency((realizedGainLoss / realizedCostBasis) * 100) : 0,
		realizedGainLossBySymbol
	};
}

function recomputeFromTransactions({
	startingHoldings,
	transactions,
	sellTransactions
}: {
	startingHoldings: typeof portfolioFixtures.holdings;
	transactions: BuyTransactionRecord[];
	sellTransactions: SellTransactionRecord[];
}) {
	let holdings = startingHoldings.map((holding) => ({ ...holding }));

	for (const transaction of transactions) {
		holdings = applyBuyTransactionToHoldings({ holdings, transaction });
	}

	for (const transaction of sellTransactions) {
		holdings = applySellTransactionToHoldings({ holdings, transaction });
	}

	return derivePortfolioSnapshot(holdings);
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
	realizedGainLoss: number;
	realizedGainLossPercent: number;
	realizedGainLossBySymbol: Record<string, number>;
	selectedAssetClass: typeof portfolioFixtures.selectedAssetClass;
	setLoading: (isLoading: boolean) => void;
	refreshPortfolio: () => Promise<void>;
	addBuyTransaction: (input: BuyTransactionInput) => TransactionActionResult;
	addSellTransaction: (input: SellTransactionInput) => TransactionActionResult;
	editTransaction: (input: EditTransactionInput) => TransactionActionResult;
	deleteTransaction: (transactionId: string) => TransactionActionResult;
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
	realizedGainLoss: portfolioFixtures.realizedGainLoss,
	realizedGainLossPercent: portfolioFixtures.realizedGainLossPercent,
	realizedGainLossBySymbol: portfolioFixtures.realizedGainLossBySymbol,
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
		const normalized = normalizeTransactionValues({
			quantity: input.quantity,
			investedAmount: input.investedAmount,
			acquisitionFees: input.acquisitionFees,
			tradeDate: input.tradeDate
		});

		const validationError = getTransactionValidationError({
			symbol,
			quantity: normalized.quantity,
			investedAmount: normalized.investedAmount,
			acquisitionFees: normalized.acquisitionFees,
			tradeDate: normalized.tradeDate
		});

		if (validationError) {
			return { success: false, error: validationError };
		}

		set({ isLocalActionPending: true });

		try {
			await delay(250);

			const currentState = get();
			const nextTransactions = [
				...currentState.transactions,
				{
					id: `tx-${Date.now()}`,
					symbol,
					quantity: normalized.quantity,
					investedAmount: normalized.investedAmount,
					acquisitionFees: normalized.acquisitionFees,
					tradeDate: normalized.tradeDate,
					unitPrice: normalized.unitPrice,
					createdAt: new Date().toISOString()
				}
			];
			const portfolioSnapshot = recomputeFromTransactions({
				startingHoldings: portfolioFixtures.holdings,
				transactions: nextTransactions,
				sellTransactions: currentState.sellTransactions
			});
			const realizedTotals = deriveRealizedTotalsFromSellTransactions(currentState.sellTransactions);
			const now = new Date();

			const nextDayChange = roundCurrency(portfolioSnapshot.totalValue - currentState.totalValue);
			const nextDayChangePercent = currentState.totalValue > 0 ? roundCurrency((nextDayChange / currentState.totalValue) * 100) : 0;

			set({
				...portfolioSnapshot,
				transactions: nextTransactions,
				sellTransactions: currentState.sellTransactions,
				realizedGainLoss: realizedTotals.realizedGainLoss,
				realizedGainLossPercent: realizedTotals.realizedGainLossPercent,
				realizedGainLossBySymbol: realizedTotals.realizedGainLossBySymbol,
				activities: [
					{
						id: `activity-${now.getTime()}`,
						title: `Buy recorded for ${symbol}`,
						detail: `Bought ${normalized.quantity.toFixed(4)} shares for $${normalized.investedAmount.toFixed(2)} with $${normalized.acquisitionFees.toFixed(2)} in fees.`,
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
	addSellTransaction: async (input) => {
		const symbol = input.symbol.trim().toUpperCase();
		const normalized = normalizeSellTransactionValues({
			quantity: input.quantity,
			proceeds: input.proceeds,
			tradeDate: input.tradeDate
		});
		const currentState = get();
		const holding = currentState.holdings.find((item) => item.symbol === symbol);
		const validationError = getSellTransactionValidationError({
			symbol,
			quantity: normalized.quantity,
			proceeds: normalized.proceeds,
			tradeDate: normalized.tradeDate,
			availableQuantity: holding?.shares ?? 0
		});

		if (validationError) {
			return { success: false, error: validationError };
		}

		set({ isLocalActionPending: true });

		try {
			await delay(220);

			const stateBeforeSell = get();
			const sellingHolding = stateBeforeSell.holdings.find((item) => item.symbol === symbol);

			if (!sellingHolding) {
				set({ isLocalActionPending: false });
				return { success: false, error: "Holding no longer exists for this symbol." };
			}

			const averageCostPerShare = sellingHolding.shares > 0 ? sellingHolding.costBasis / sellingHolding.shares : 0;
			const costBasisDisposed = roundCurrency(averageCostPerShare * normalized.quantity);
			const realizedGainLoss = roundCurrency(normalized.proceeds - costBasisDisposed);
			const sellTransaction: SellTransactionRecord = {
				id: `sell-${Date.now()}`,
				symbol,
				quantity: normalized.quantity,
				proceeds: normalized.proceeds,
				tradeDate: normalized.tradeDate,
				unitPrice: normalized.unitPrice,
				costBasisDisposed,
				realizedGainLoss,
				createdAt: new Date().toISOString()
			};
			const nextSellTransactions = [sellTransaction, ...stateBeforeSell.sellTransactions];
			const portfolioSnapshot = recomputeFromTransactions({
				startingHoldings: portfolioFixtures.holdings,
				transactions: stateBeforeSell.transactions,
				sellTransactions: nextSellTransactions
			});
			const realizedTotals = deriveRealizedTotalsFromSellTransactions(nextSellTransactions);
			const now = new Date();
			const nextDayChange = roundCurrency(portfolioSnapshot.totalValue - stateBeforeSell.totalValue);
			const nextDayChangePercent = stateBeforeSell.totalValue > 0 ? roundCurrency((nextDayChange / stateBeforeSell.totalValue) * 100) : 0;

			set({
				...portfolioSnapshot,
				transactions: stateBeforeSell.transactions,
				sellTransactions: nextSellTransactions,
				realizedGainLoss: realizedTotals.realizedGainLoss,
				realizedGainLossPercent: realizedTotals.realizedGainLossPercent,
				realizedGainLossBySymbol: realizedTotals.realizedGainLossBySymbol,
				activities: [
					{
						id: `activity-${now.getTime()}`,
						title: `Sell recorded for ${symbol}`,
						detail: `Sold ${normalized.quantity.toFixed(4)} shares for $${normalized.proceeds.toFixed(2)} and realized $${realizedGainLoss.toFixed(2)}.`,
						timestamp: formatRelativeTimestamp(now)
					},
					...stateBeforeSell.activities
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
			return { success: false, error: "Unable to save sell transaction right now. Please retry." };
		}
	},
	editTransaction: async (input) => {
		const transactionId = input.transactionId.trim();

		if (!transactionId) {
			return { success: false, error: "Select a transaction to edit." };
		}

		set({ isLocalActionPending: true });

		try {
			await delay(200);

			const currentState = get();
			const existingTransaction = currentState.transactions.find((transaction) => transaction.id === transactionId);

			if (!existingTransaction) {
				set({ isLocalActionPending: false });
				return { success: false, error: "Transaction no longer exists." };
			}

			const normalized = normalizeTransactionValues({
				quantity: input.quantity,
				investedAmount: input.investedAmount,
				acquisitionFees: input.acquisitionFees,
				tradeDate: input.tradeDate
			});

			const validationError = getTransactionValidationError({
				symbol: existingTransaction.symbol,
				quantity: normalized.quantity,
				investedAmount: normalized.investedAmount,
				acquisitionFees: normalized.acquisitionFees,
				tradeDate: normalized.tradeDate
			});

			if (validationError) {
				set({ isLocalActionPending: false });
				return { success: false, error: validationError };
			}

			const updatedTransaction = {
				...existingTransaction,
				quantity: normalized.quantity,
				investedAmount: normalized.investedAmount,
				acquisitionFees: normalized.acquisitionFees,
				tradeDate: normalized.tradeDate,
				unitPrice: normalized.unitPrice
			};
			const nextTransactions = currentState.transactions.map((transaction) =>
				transaction.id === transactionId ? updatedTransaction : transaction
			);
			const portfolioSnapshot = recomputeFromTransactions({
				startingHoldings: portfolioFixtures.holdings,
				transactions: nextTransactions,
				sellTransactions: currentState.sellTransactions
			});
			const realizedTotals = deriveRealizedTotalsFromSellTransactions(currentState.sellTransactions);
			const changedFields = getChangedFields(existingTransaction, updatedTransaction);

			if (changedFields.length === 0) {
				set({ isLocalActionPending: false });
				return { success: false, error: "No changes detected for this transaction." };
			}

			const now = new Date();
			const nextDayChange = roundCurrency(portfolioSnapshot.totalValue - currentState.totalValue);
			const nextDayChangePercent = currentState.totalValue > 0 ? roundCurrency((nextDayChange / currentState.totalValue) * 100) : 0;

			set({
				...portfolioSnapshot,
				transactions: nextTransactions,
				sellTransactions: currentState.sellTransactions,
				realizedGainLoss: realizedTotals.realizedGainLoss,
				realizedGainLossPercent: realizedTotals.realizedGainLossPercent,
				realizedGainLossBySymbol: realizedTotals.realizedGainLossBySymbol,
				auditRecords: [
					{
						id: `audit-${now.getTime()}-${transactionId}`,
						action: "edit",
						transactionId,
						symbol: updatedTransaction.symbol,
						changedFields,
						before: {
							quantity: existingTransaction.quantity,
							investedAmount: existingTransaction.investedAmount,
							acquisitionFees: existingTransaction.acquisitionFees,
							tradeDate: existingTransaction.tradeDate,
							unitPrice: existingTransaction.unitPrice
						},
						after: {
							quantity: updatedTransaction.quantity,
							investedAmount: updatedTransaction.investedAmount,
							acquisitionFees: updatedTransaction.acquisitionFees,
							tradeDate: updatedTransaction.tradeDate,
							unitPrice: updatedTransaction.unitPrice
						},
						timestamp: now.toISOString()
					},
					...currentState.auditRecords
				],
				activities: [
					{
						id: `activity-${now.getTime()}-${transactionId}`,
						title: `Transaction edited for ${updatedTransaction.symbol}`,
						detail: `Updated fields: ${changedFields.join(", ")}.`,
						timestamp: formatRelativeTimestamp(now)
					},
					...currentState.activities
				],
				dayChange: nextDayChange,
				dayChangePercent: nextDayChangePercent,
				isLocalActionPending: false,
				lastUpdatedAt: now.toISOString(),
				isDataStale: false,
				refreshError: null
			});

			return { success: true };
		} catch {
			set({ isLocalActionPending: false });
			return { success: false, error: "Unable to edit transaction right now. Please retry." };
		}
	},
	deleteTransaction: async (transactionId) => {
		const normalizedTransactionId = transactionId.trim();

		if (!normalizedTransactionId) {
			return { success: false, error: "Select a transaction to delete." };
		}

		set({ isLocalActionPending: true });

		try {
			await delay(180);

			const currentState = get();
			const transaction = currentState.transactions.find((item) => item.id === normalizedTransactionId);

			if (!transaction) {
				set({ isLocalActionPending: false });
				return { success: false, error: "Transaction no longer exists." };
			}

			const nextHoldings = applyTransactionLotToHoldings({
				holdings: currentState.holdings,
				transaction,
				direction: -1
			});
			const nextTransactions = currentState.transactions.filter((item) => item.id !== normalizedTransactionId);
			const portfolioSnapshot = recomputeFromTransactions({
				startingHoldings: portfolioFixtures.holdings,
				transactions: nextTransactions,
				sellTransactions: currentState.sellTransactions
			});
			const realizedTotals = deriveRealizedTotalsFromSellTransactions(currentState.sellTransactions);
			const now = new Date();
			const nextDayChange = roundCurrency(portfolioSnapshot.totalValue - currentState.totalValue);
			const nextDayChangePercent = currentState.totalValue > 0 ? roundCurrency((nextDayChange / currentState.totalValue) * 100) : 0;

			set({
				...portfolioSnapshot,
				transactions: nextTransactions,
				sellTransactions: currentState.sellTransactions,
				realizedGainLoss: realizedTotals.realizedGainLoss,
				realizedGainLossPercent: realizedTotals.realizedGainLossPercent,
				realizedGainLossBySymbol: realizedTotals.realizedGainLossBySymbol,
				auditRecords: [
					{
						id: `audit-${now.getTime()}-${normalizedTransactionId}`,
						action: "delete",
						transactionId: normalizedTransactionId,
						symbol: transaction.symbol,
						changedFields: ["quantity", "investedAmount", "acquisitionFees", "tradeDate", "unitPrice"],
						before: {
							quantity: transaction.quantity,
							investedAmount: transaction.investedAmount,
							acquisitionFees: transaction.acquisitionFees,
							tradeDate: transaction.tradeDate,
							unitPrice: transaction.unitPrice
						},
						after: null,
						timestamp: now.toISOString()
					},
					...currentState.auditRecords
				],
				activities: [
					{
						id: `activity-${now.getTime()}-${normalizedTransactionId}`,
						title: `Transaction deleted for ${transaction.symbol}`,
						detail: `Removed ${transaction.quantity.toFixed(4)} shares from recorded buys.`,
						timestamp: formatRelativeTimestamp(now)
					},
					...currentState.activities
				],
				dayChange: nextDayChange,
				dayChangePercent: nextDayChangePercent,
				isLocalActionPending: false,
				lastUpdatedAt: now.toISOString(),
				isDataStale: false,
				refreshError: null
			});

			return { success: true };
		} catch {
			set({ isLocalActionPending: false });
			return { success: false, error: "Unable to delete transaction right now. Please retry." };
		}
	},
	setLocalActionPending: (isLocalActionPending) => set({ isLocalActionPending }),
	setOffline: (isOffline) => set({ isOffline }),
	setDataStale: (isDataStale) => set({ isDataStale }),
	setSelectedAssetClass: (selectedAssetClass) => set({ selectedAssetClass })
}));