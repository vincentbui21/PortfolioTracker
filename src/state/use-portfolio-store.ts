import { create } from "zustand";

import { portfolioFixtures } from "@/src/data/portfolio-fixtures";

type PortfolioStore = typeof portfolioFixtures;

export const usePortfolioStore = create<PortfolioStore>(() => portfolioFixtures);