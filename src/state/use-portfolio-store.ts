import { create } from "zustand";

import { portfolioFixtures } from "@/src/data/portfolio-fixtures";

type PortfolioStore = typeof portfolioFixtures & {
	isLoading: boolean;
	isLocalActionPending: boolean;
	isOffline: boolean;
	isDataStale: boolean;
	selectedAssetClass: typeof portfolioFixtures.selectedAssetClass;
	setLoading: (isLoading: boolean) => void;
	setLocalActionPending: (isLocalActionPending: boolean) => void;
	setOffline: (isOffline: boolean) => void;
	setDataStale: (isDataStale: boolean) => void;
	setSelectedAssetClass: (selectedAssetClass: PortfolioStore["selectedAssetClass"]) => void;
};

export const usePortfolioStore = create<PortfolioStore>((set) => ({
	...portfolioFixtures,
	isLoading: true,
	isLocalActionPending: false,
	isOffline: false,
	isDataStale: false,
	selectedAssetClass: portfolioFixtures.selectedAssetClass,
	setLoading: (isLoading) => set({ isLoading }),
	setLocalActionPending: (isLocalActionPending) => set({ isLocalActionPending }),
	setOffline: (isOffline) => set({ isOffline }),
	setDataStale: (isDataStale) => set({ isDataStale }),
	setSelectedAssetClass: (selectedAssetClass) => set({ selectedAssetClass })
}));