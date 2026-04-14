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

export const portfolioFixtures = {
  portfolioName: "Personal Portfolio",
  totalValue: 42965.24,
  dayChange: 124.44,
  dayChangePercent: 0.29,
  realizedGainLoss: 3512.08,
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
  ] satisfies PortfolioActivity[]
};