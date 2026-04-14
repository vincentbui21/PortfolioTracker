export type PortfolioHolding = {
  symbol: string;
  name: string;
  shares: number;
  price: number;
  costBasis: number;
  allocation: number;
  pricingStatus?: "live" | "delayed" | "unavailable" | "cached";
  pricingUpdatedAt?: string | null;
  pricingSource?: string | null;
  pricingNote?: string | null;
};

export type PortfolioActivity = {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
};

export type TransactionAuditOperation = "buy" | "sell" | "edit" | "delete";

export type TransactionPositionSnapshot = {
  shares: number;
  costBasis: number;
  price: number;
  marketValue: number;
  allocation: number;
};

export type TransactionAuditDelta = {
  shares: number;
  investedAmount: number;
  acquisitionFees: number;
  proceeds: number;
  costBasis: number;
  marketValue: number;
  portfolioValue: number;
  realizedGainLoss: number;
};

export type BuyTransaction = {
  id: string;
  symbol: string;
  quantity: number;
  investedAmount: number;
  acquisitionFees: number;
  tradeDate: string;
  unitPrice: number;
  createdAt: string;
  syncStatus?: "synced" | "pending" | "syncing" | "success" | "failed";
};

export type TransactionAuditRecord = {
  id: string;
  operation: TransactionAuditOperation;
  action: TransactionAuditOperation;
  transactionId: string;
  symbol: string;
  summary: string;
  changedFields: Array<"quantity" | "investedAmount" | "acquisitionFees" | "tradeDate" | "unitPrice">;
  before: {
    quantity: number;
    investedAmount: number;
    acquisitionFees: number;
    tradeDate: string;
    unitPrice: number;
  } | null;
  after: {
    quantity: number;
    investedAmount: number;
    acquisitionFees: number;
    tradeDate: string;
    unitPrice: number;
  } | null;
  beforePosition: TransactionPositionSnapshot | null;
  afterPosition: TransactionPositionSnapshot | null;
  deltas: TransactionAuditDelta;
  timestamp: string;
};

export type SellTransaction = {
  id: string;
  symbol: string;
  quantity: number;
  proceeds: number;
  tradeDate: string;
  unitPrice: number;
  costBasisDisposed: number;
  realizedGainLoss: number;
  createdAt: string;
  syncStatus?: "synced" | "pending" | "syncing" | "success" | "failed";
};

export type AssetClassKey = "all" | "equities" | "etfs" | "cash";

export type AssetClassSummary = {
  key: AssetClassKey;
  label: string;
  value: number;
  gainLoss: number;
  allocation: number;
};

export const portfolioFixtures = {
  portfolioName: "Personal Portfolio",
  totalValue: 42965.24,
  overallGainLoss: 7421.62,
  overallGainLossPercent: 17.28,
  dayChange: 124.44,
  dayChangePercent: 0.29,
  realizedGainLoss: 0,
  realizedGainLossPercent: 0,
  realizedGainLossBySymbol: {} as Record<string, number>,
  selectedAssetClass: "all" as AssetClassKey,
  holdings: [
    {
      symbol: "VTI",
      name: "Vanguard Total Market",
      shares: 42,
      price: 258.12,
      costBasis: 10120.5,
      allocation: 35.1
    },
    {
      symbol: "AAPL",
      name: "Apple",
      shares: 24,
      price: 193.12,
      costBasis: 3900,
      allocation: 20.5
    },
    {
      symbol: "MSFT",
      name: "Microsoft",
      shares: 18,
      price: 412.44,
      costBasis: 6510.15,
      allocation: 17.3
    },
    {
      symbol: "CASH",
      name: "Cash reserve",
      shares: 1,
      price: 12000,
      costBasis: 12000,
      allocation: 27.1
    }
  ] satisfies PortfolioHolding[],
  assetClassSummaries: [
    {
      key: "all",
      label: "All assets",
      value: 42965.24,
      gainLoss: 7421.62,
      allocation: 100
    },
    {
      key: "equities",
      label: "Equities",
      value: 23360.44,
      gainLoss: 4182.09,
      allocation: 54.4
    },
    {
      key: "etfs",
      label: "ETFs",
      value: 10840.56,
      gainLoss: 2211.14,
      allocation: 25.2
    },
    {
      key: "cash",
      label: "Cash",
      value: 12000,
      gainLoss: 0,
      allocation: 27.1
    }
  ] satisfies AssetClassSummary[],
  activities: [
    {
      id: "1",
      title: "Sync restored after reconnect",
      detail: "Portfolio values refreshed from the local cache and the latest market snapshot was merged.",
      timestamp: "2h ago"
    },
    {
      id: "2",
      title: "Buy order recorded for VTI",
      detail: "New accumulation event queued into the transaction ledger with fee tracking enabled.",
      timestamp: "Yesterday"
    },
    {
      id: "3",
      title: "Allocation chart updated",
      detail: "Core holdings crossed the 70 percent threshold and the projection state recalculated.",
      timestamp: "Mon"
    }
  ] satisfies PortfolioActivity[],
  transactions: [] satisfies BuyTransaction[],
  sellTransactions: [] satisfies SellTransaction[],
  auditRecords: [] satisfies TransactionAuditRecord[]
};