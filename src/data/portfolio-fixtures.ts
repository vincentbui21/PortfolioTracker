import type { QuantityUnit } from "@/src/data/asset-units";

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
  quantityUnit?: QuantityUnit;
  investedAmount: number;
  acquisitionFees: number;
  tradeDate: string;
  unitPrice: number;
  cashAnnualInterestRate?: number;
  cashTermMonths?: number;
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
  quantityUnit?: QuantityUnit;
  proceeds: number;
  tradeDate: string;
  unitPrice: number;
  costBasisDisposed: number;
  realizedGainLoss: number;
  cashEstimatedInterest?: number;
  cashEarlyWithdrawalApplied?: boolean;
  createdAt: string;
  syncStatus?: "synced" | "pending" | "syncing" | "success" | "failed";
};

export type AssetClassKey = "all" | "funds" | "gold" | "etfs" | "cash";

export type AssetClassSummary = {
  key: AssetClassKey;
  label: string;
  value: number;
  gainLoss: number;
  allocation: number;
};

export type PortfolioFixtures = {
  portfolioName: string;
  totalValue: number;
  overallGainLoss: number;
  overallGainLossPercent: number;
  dayChange: number;
  dayChangePercent: number;
  realizedGainLoss: number;
  realizedGainLossPercent: number;
  realizedGainLossBySymbol: Record<string, number>;
  selectedAssetClass: AssetClassKey;
  holdings: PortfolioHolding[];
  assetClassSummaries: AssetClassSummary[];
  activities: PortfolioActivity[];
  transactions: BuyTransaction[];
  sellTransactions: SellTransaction[];
  auditRecords: TransactionAuditRecord[];
};

export const portfolioFixtures: PortfolioFixtures = {
  portfolioName: "Investment Portfolio",
  totalValue: 0,
  overallGainLoss: 0,
  overallGainLossPercent: 0,
  dayChange: 0,
  dayChangePercent: 0,
  realizedGainLoss: 0,
  realizedGainLossPercent: 0,
  realizedGainLossBySymbol: {} as Record<string, number>,
  selectedAssetClass: "all" as AssetClassKey,
  holdings: [
    {
      symbol: "DCDS",
      name: "DCDS Mutual Fund",
      shares: 0,
      price: 0,
      costBasis: 0,
      allocation: 0
    },
    {
      symbol: "GOLD",
      name: "DOJI Gold",
      shares: 0,
      price: 0,
      costBasis: 0,
      allocation: 0
    },
    {
      symbol: "VN100",
      name: "VN100 ETF",
      shares: 0,
      price: 0,
      costBasis: 0,
      allocation: 0
    },
    {
      symbol: "CASH",
      name: "Bank Cash",
      shares: 0,
      price: 0,
      costBasis: 0,
      allocation: 0
    }
  ] satisfies PortfolioHolding[],
  assetClassSummaries: [
    {
      key: "all",
      label: "All assets",
      value: 0,
      gainLoss: 0,
      allocation: 0
    },
    {
      key: "funds",
      label: "Funds",
      value: 0,
      gainLoss: 0,
      allocation: 0
    },
    {
      key: "gold",
      label: "Gold",
      value: 0,
      gainLoss: 0,
      allocation: 0
    },
    {
      key: "etfs",
      label: "ETFs",
      value: 0,
      gainLoss: 0,
      allocation: 0
    },
    {
      key: "cash",
      label: "Cash",
      value: 0,
      gainLoss: 0,
      allocation: 0
    }
  ] satisfies AssetClassSummary[],
  activities: [] satisfies PortfolioActivity[],
  transactions: [] satisfies BuyTransaction[],
  sellTransactions: [] satisfies SellTransaction[],
  auditRecords: [] satisfies TransactionAuditRecord[]
};