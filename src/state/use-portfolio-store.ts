import { create } from "zustand";

import { portfolioFixtures } from "@/src/data/portfolio-fixtures";

type PortfolioStore = typeof portfolioFixtures & {
	isLoading: boolean;
	isLocalActionPending: boolean;
	setLoading: (isLoading: boolean) => void;
	setLocalActionPending: (isLocalActionPending: boolean) => void;
};

export const usePortfolioStore = create<PortfolioStore>((set) => ({
	...portfolioFixtures,
	isLoading: true,
	isLocalActionPending: false,
	setLoading: (isLoading) => set({ isLoading }),
	setLocalActionPending: (isLocalActionPending) => set({ isLocalActionPending })
}));