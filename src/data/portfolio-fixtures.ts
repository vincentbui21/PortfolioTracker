export type PortfolioHolding = {
  symbol: string;
  name: string;
  shares: number;
  price: number;
  costBasis: number;
  allocation: number;
};

export type PortfolioActivity = {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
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
  realizedGainLoss: 3512.08,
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
  transactions: [
    {
      id: "tx-1",
      symbol: "VTI",
      quantity: 2,
      investedAmount: 494.12,
      acquisitionFees: 1.25,
      tradeDate: "2026-04-13",
      unitPrice: 247.06,
      createdAt: "2026-04-13T12:30:00.000Z"
    }
  ] satisfies BuyTransaction[]
};