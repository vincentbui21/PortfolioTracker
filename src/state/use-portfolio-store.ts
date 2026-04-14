import { create } from "zustand";

import { portfolioFixtures } from "@/src/data/portfolio-fixtures";

type PortfolioStore = typeof portfolioFixtures & {
	isLoading: boolean;
	isLocalActionPending: boolean;
	selectedAssetClass: typeof portfolioFixtures.selectedAssetClass;
	setLoading: (isLoading: boolean) => void;
	setLocalActionPending: (isLocalActionPending: boolean) => void;
	setSelectedAssetClass: (selectedAssetClass: PortfolioStore["selectedAssetClass"]) => void;
};

export const usePortfolioStore = create<PortfolioStore>((set) => ({
	...portfolioFixtures,
	isLoading: true,
	isLocalActionPending: false,
	selectedAssetClass: portfolioFixtures.selectedAssetClass,
	setLoading: (isLoading) => set({ isLoading }),
	setLocalActionPending: (isLocalActionPending) => set({ isLocalActionPending }),
	setSelectedAssetClass: (selectedAssetClass) => set({ selectedAssetClass })
}));