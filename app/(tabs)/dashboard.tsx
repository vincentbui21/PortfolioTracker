import { useIsFocused } from "@react-navigation/native";
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "expo-router";

import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { FeedbackModal } from "@/src/components/feedback-modal";
import { DashboardSkeleton } from "@/src/components/loading-states";
import { MoneyText } from "@/src/components/money-text";
import { QuantityUnitSelector } from "@/src/components/quantity-unit-selector";
import { TrustStrip } from "@/src/components/trust-strip";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";
import { ActivityIndicator, Animated, Easing, Modal, PanResponder, Platform, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput, TextStyle, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { breakpoints } from "@/src/theme/design-tokens";
import { useReducedMotion } from "@/src/hooks/use-reduced-motion";
import {
  convertFromBaseQuantity,
  getDefaultQuantityUnit,
  getQuantityUnitLabel,
  type QuantityUnit
} from "@/src/data/asset-units";
import { EARLY_WITHDRAWAL_ANNUAL_RATE_PERCENT, deriveCashPosition, estimateCashWithdrawal, type CashMaturityLine } from "@/src/data/cash-interest";
import { DISPLAY_CURRENCY_OPTIONS } from "@/src/state/display-currency";
import {
  buildDisplayCurrencySelectorA11yLabel,
  buildDisplayCurrencySelectorHint
} from "@/src/features/dashboard/display-currency-selector";
import {
  convertVndToDisplayValue,
  formatConversionRateLine,
  formatDisplayCurrencySigned,
  formatDisplayCurrencyValue,
  getDisplayCurrencySymbol,
  resolveConversionRateState
} from "@/src/features/dashboard/display-currency-conversion";

type GuardedConfirmationState = {
  action: "edit" | "delete";
  transactionId?: string;
  riskMessage: string;
  guidance: string;
};

type RefreshDialogState = {
  title: string;
  message: string;
  guidance: string;
};

export default function DashboardScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const holdings = usePortfolioStore((state) => state.holdings);
  const portfolioName = usePortfolioStore((state) => state.portfolioName);
  const authSession = usePortfolioStore((state) => state.authSession);
  const totalValue = usePortfolioStore((state) => state.totalValue);
  const combinedGainLoss = usePortfolioStore((state) => state.combinedGainLoss);
  const combinedGainLossPercent = usePortfolioStore((state) => state.combinedGainLossPercent);
  const holdingsCount = usePortfolioStore((state) => state.holdings.filter((holding) => holding.shares > 0 || holding.costBasis > 0).length);
  const isLoading = usePortfolioStore((state) => state.isLoading);
  const isRefreshing = usePortfolioStore((state) => state.isRefreshing);
  const isLocalActionPending = usePortfolioStore((state) => state.isLocalActionPending);
  const isOffline = usePortfolioStore((state) => state.isOffline);
  const isSyncDispatching = usePortfolioStore((state) => state.isSyncDispatching);
  const isDataStale = usePortfolioStore((state) => state.isDataStale);
  const pendingSyncCount = usePortfolioStore((state) => state.pendingSyncCount);
  const refreshError = usePortfolioStore((state) => state.refreshError);
  const pricingStatusMessage = usePortfolioStore((state) => state.pricingStatusMessage);
  const lastUpdatedAt = usePortfolioStore((state) => state.lastUpdatedAt);
  const refreshPortfolio = usePortfolioStore((state) => state.refreshPortfolio);
  const addBuyTransaction = usePortfolioStore((state) => state.addBuyTransaction);
  const addSellTransaction = usePortfolioStore((state) => state.addSellTransaction);
  const editTransaction = usePortfolioStore((state) => state.editTransaction);
  const deleteTransaction = usePortfolioStore((state) => state.deleteTransaction);
  const setCashMaturityDecision = usePortfolioStore((state) => state.setCashMaturityDecision);
  const cashMaturityDecisions = usePortfolioStore((state) => state.cashMaturityDecisions);
  const retryFailedQueueDispatch = usePortfolioStore((state) => state.retryFailedQueueDispatch);
  const backupAccountSyncArtifacts = usePortfolioStore((state) => state.backupAccountSyncArtifacts);
  const transactions = usePortfolioStore((state) => state.transactions);
  const sellTransactions = usePortfolioStore((state) => state.sellTransactions);
  const guardedOfflineQueue = usePortfolioStore((state) => state.guardedOfflineQueue);
  const selectedAssetClass = usePortfolioStore((state) => state.selectedAssetClass);
  const selectedDisplayCurrency = usePortfolioStore((state) => state.selectedDisplayCurrency);
  const setSelectedAssetClass = usePortfolioStore((state) => state.setSelectedAssetClass);
  const setSelectedDisplayCurrency = usePortfolioStore((state) => state.setSelectedDisplayCurrency);
  const assetClassSummaries = usePortfolioStore((state) => state.assetClassSummaries);
  const isReducedMotionEnabled = useReducedMotion();
  const isTablet = width >= breakpoints.tablet;
  const isExpanded = width >= breakpoints.expanded;
  const selectedAssetClassSummary = assetClassSummaries.find((summary) => summary.key === selectedAssetClass) ?? assetClassSummaries[0];
  const [assetTabsViewportWidth, setAssetTabsViewportWidth] = useState(0);
  const [assetTabFrames, setAssetTabFrames] = useState<Record<string, { x: number; width: number }>>({});
  const assetTabsScrollRef = useRef<ScrollView | null>(null);
  const assetTabsScrollXRef = useRef(0);
  const selectedAssetSummaryIndex = Math.max(assetClassSummaries.findIndex((summary) => summary.key === selectedAssetClass), 0);
  const allocationSegments = useMemo(() => createAllocationSegments(assetClassSummaries, selectedAssetClass), [assetClassSummaries, selectedAssetClass]);
  const assetContextMotion = useSettleMotion(`asset-summary-${holdingsCount}`, isReducedMotionEnabled, {
    durationMs: 180,
    fromValue: 0.96
  });
  const chartRevealMotion = useSettleMotion(`allocation-${allocationSegments.length}-${holdingsCount}`, isReducedMotionEnabled);
  const transactionListMotionTrigger = useMemo(
    () => transactions.map((transaction) => `${transaction.id}:${transaction.syncStatus ?? "synced"}`).join("|"),
    [transactions]
  );
  const sellTransactionListMotionTrigger = useMemo(
    () => sellTransactions.map((transaction) => `${transaction.id}:${transaction.syncStatus ?? "synced"}`).join("|"),
    [sellTransactions]
  );
  const queuedGuardedEntries = useMemo(
    () => guardedOfflineQueue
      .filter((entry) => entry.status !== "success")
      .sort((left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()),
    [guardedOfflineQueue]
  );
  const failedQueueSummary = useMemo(() => {
    const failedBuys = transactions.filter((transaction) => transaction.syncStatus === "failed");
    const failedSells = sellTransactions.filter((transaction) => transaction.syncStatus === "failed");
    const failedGuarded = guardedOfflineQueue.filter((entry) => entry.status === "failed");

    return {
      failedBuys,
      failedSells,
      failedGuarded,
      totalFailedCount: failedBuys.length + failedSells.length + failedGuarded.length
    };
  }, [transactions, sellTransactions, guardedOfflineQueue]);
  const freshnessLabel = lastUpdatedAt ? formatRefreshTime(lastUpdatedAt) : "No refresh completed yet";
  const portfolioPerformanceTone = combinedGainLoss >= 0 ? "gain" : "loss";
  const portfolioPerformanceArrow = combinedGainLoss >= 0 ? "↑" : "↓";
  const visiblePricingStatusMessage = pricingStatusMessage
    && !isRefreshBlockedMessage(pricingStatusMessage)
    && pricingStatusMessage !== "Live pricing updated for supported market assets."
    ? pricingStatusMessage
    : null;
  const visibleRefreshError = refreshError && !isRefreshBlockedMessage(refreshError) ? refreshError : null;
  const assetValueTimeLabels = useMemo(() => (
    assetClassSummaries.reduce<Record<string, string>>((accumulator, summary) => {
      const relevantHoldings = summary.key === "all"
        ? holdings
        : holdings.filter((holding) => getAssetBreakdownKey(holding.symbol) === summary.key);
      const latestTimestamp = relevantHoldings
        .map((holding) => holding.pricingUpdatedAt)
        .filter((timestamp): timestamp is string => Boolean(timestamp))
        .sort((left, right) => new Date(right).getTime() - new Date(left).getTime())[0] ?? lastUpdatedAt;

      accumulator[summary.key] = `${summary.key === "all" ? "Portfolio" : summary.label} value time: ${formatAssetValueTime(latestTimestamp)}`;
      return accumulator;
    }, {})
  ), [assetClassSummaries, holdings, lastUpdatedAt]);
  const investedByAssetType = useMemo(() => {
    const labelByKey = assetClassSummaries.reduce<Record<"funds" | "gold" | "etfs" | "cash", string>>(
      (accumulator, summary) => {
        if (summary.key !== "all") {
          accumulator[summary.key] = summary.label;
        }

        return accumulator;
      },
      {
        funds: "Funds",
        gold: "Gold",
        etfs: "ETFs",
        cash: "Cash"
      }
    );
    const totals = holdings.reduce(
      (accumulator, holding) => {
        const currentValue = holding.symbol === "CASH"
          ? Math.max(holding.shares * holding.price, holding.costBasis)
          : holding.shares * holding.price;

        accumulator[getAssetBreakdownKey(holding.symbol)] += currentValue;
        return accumulator;
      },
      {
        funds: 0,
        gold: 0,
        etfs: 0,
        cash: 0
      }
    );

    return [
      {
        key: "funds" as const,
        label: labelByKey.funds,
        amount: totals.funds,
        color: "#67D4FF"
      },
      {
        key: "gold" as const,
        label: labelByKey.gold,
        amount: totals.gold,
        color: "#F2D46B"
      },
      {
        key: "etfs" as const,
        label: labelByKey.etfs,
        amount: totals.etfs,
        color: "#F6C46C"
      },
      {
        key: "cash" as const,
        label: labelByKey.cash,
        amount: totals.cash,
        color: "#EF9226"
      }
    ];
  }, [assetClassSummaries, holdings]);
  const conversionRateState = useMemo(() => resolveConversionRateState({
    selectedDisplayCurrency,
    lastUpdatedAt,
    refreshError: visibleRefreshError
  }), [lastUpdatedAt, selectedDisplayCurrency, visibleRefreshError]);
  const dashboardDisplayCurrency = conversionRateState.effectiveCurrency;
  const dashboardHeroTotal = useMemo(() => (
    convertVndToDisplayValue(totalValue, dashboardDisplayCurrency, conversionRateState.rates)
  ), [conversionRateState.rates, dashboardDisplayCurrency, totalValue]);
  const dashboardCombinedGainLoss = useMemo(() => (
    convertVndToDisplayValue(combinedGainLoss, dashboardDisplayCurrency, conversionRateState.rates)
  ), [combinedGainLoss, conversionRateState.rates, dashboardDisplayCurrency]);
  const convertedInvestedByAssetType = useMemo(() => (
    investedByAssetType.map((assetType) => ({
      ...assetType,
      displayAmount: convertVndToDisplayValue(assetType.amount, dashboardDisplayCurrency, conversionRateState.rates)
    }))
  ), [conversionRateState.rates, dashboardDisplayCurrency, investedByAssetType]);
  const refreshStatusMessage = getRefreshStatusMessage({
    isRefreshing,
    isDataStale,
    refreshError: visibleRefreshError,
    isReducedMotionEnabled
  });
  const syncWarningMessage = isOffline
    ? pendingSyncCount > 0
      ? `${pendingSyncCount} queued transaction${pendingSyncCount === 1 ? "" : "s"} will sync after reconnect.`
      : "You are offline. New buy and sell transactions will be saved locally until reconnect."
    : isSyncDispatching
      ? `${pendingSyncCount} queued operation${pendingSyncCount === 1 ? "" : "s"} are dispatching in deterministic order.`
      : pendingSyncCount > 0
        ? `${pendingSyncCount} queued operation${pendingSyncCount === 1 ? "" : "s"} are waiting to sync after reconnect.`
      : null;
  const syncWarningBadgeText = isSyncDispatching ? "Syncing queue" : "Pending sync";
  const buySymbols = holdings.map((holding) => holding.symbol);
  const defaultBuySymbol = buySymbols[0] ?? "";
  const [isTransactionFormVisible, setIsTransactionFormVisible] = useState(false);
  const [buySymbol, setBuySymbol] = useState(defaultBuySymbol);
  const [buyQuantityUnit, setBuyQuantityUnit] = useState<QuantityUnit>(getDefaultQuantityUnit(defaultBuySymbol || "DCDS"));
  const [buyQuantity, setBuyQuantity] = useState("");
  const [buyInvestedAmount, setBuyInvestedAmount] = useState("");
  const [buyTradeDate, setBuyTradeDate] = useState(getTodayDateIso());
  const [buyAcquisitionFees, setBuyAcquisitionFees] = useState("0");
  const [buyCashInterestRate, setBuyCashInterestRate] = useState("");
  const [buyCashTermMonths, setBuyCashTermMonths] = useState("");
  const [buyFeedback, setBuyFeedback] = useState<string | null>(null);
  const [editingTransactionId, setEditingTransactionId] = useState<string | null>(null);
  const sellSymbols = holdings.map((holding) => holding.symbol);
  const defaultSellSymbol = holdings.find((holding) => holding.shares > 0 || holding.costBasis > 0)?.symbol ?? sellSymbols[0] ?? "";
  const [isSellFormVisible, setIsSellFormVisible] = useState(false);
  const [sellSymbol, setSellSymbol] = useState(defaultSellSymbol);
  const [sellQuantityUnit, setSellQuantityUnit] = useState<QuantityUnit>(getDefaultQuantityUnit(defaultSellSymbol || "DCDS"));
  const [sellQuantity, setSellQuantity] = useState("");
  const [sellProceeds, setSellProceeds] = useState("");
  const [sellTradeDate, setSellTradeDate] = useState(getTodayDateIso());
  const [sellFeedback, setSellFeedback] = useState<string | null>(null);
  const [recoveryFeedback, setRecoveryFeedback] = useState<string | null>(null);
  const [guardedConfirmation, setGuardedConfirmation] = useState<GuardedConfirmationState | null>(null);
  const [refreshBlockDialog, setRefreshBlockDialog] = useState<RefreshDialogState | null>(null);
  const [completionDialog, setCompletionDialog] = useState<RefreshDialogState | null>(null);
  const [selectedCashDecisionLine, setSelectedCashDecisionLine] = useState<CashMaturityLine | null>(null);
  const [pendingActionLabel, setPendingActionLabel] = useState<string | null>(null);
  const isBuyCashSelected = buySymbol === "CASH";
  const isSellCashSelected = sellSymbol === "CASH";
  const cashPositionSummary = useMemo(() => deriveCashPosition({
    transactions,
    sellTransactions,
    decisions: cashMaturityDecisions,
    asOfDate: getTodayDateIso()
  }), [cashMaturityDecisions, sellTransactions, transactions]);
  const cashBuyEstimate = useMemo(() => {
    if (!isBuyCashSelected) {
      return null;
    }

    const principal = parseCurrencyInput(buyInvestedAmount);
    const annualInterestRate = Number(buyCashInterestRate);
    const termMonths = Number(buyCashTermMonths);

    if (!principal || !annualInterestRate || !termMonths) {
      return null;
    }

    return estimateCashDepositProjection({ principal, annualInterestRate, termMonths });
  }, [buyCashInterestRate, buyCashTermMonths, buyInvestedAmount, isBuyCashSelected]);
  const cashSellPreview = useMemo(() => {
    if (!isSellCashSelected) {
      return null;
    }

    const withdrawalAmount = parseCurrencyInput(sellQuantity);

    if (!withdrawalAmount || !sellTradeDate) {
      return null;
    }

    return estimateCashWithdrawal({
      transactions,
      sellTransactions,
      withdrawalAmount,
      withdrawalDate: sellTradeDate
    });
  }, [isSellCashSelected, sellQuantity, sellTradeDate, sellTransactions, transactions]);
  const actionableCashLines = useMemo(() => cashPositionSummary.maturitySchedule.filter((line) => (
    line.status === "matured" || getDaysUntilDate(line.maturityDate) <= 7
  )), [cashPositionSummary]);
  const nextCashActionLine = actionableCashLines[0] ?? null;
  const selectedAssetDisplayValue = useMemo(() => convertVndToDisplayValue(
    selectedAssetClassSummary.key === "cash" ? cashPositionSummary.currentValue : selectedAssetClassSummary.value,
    dashboardDisplayCurrency,
    conversionRateState.rates
  ), [cashPositionSummary.currentValue, conversionRateState.rates, dashboardDisplayCurrency, selectedAssetClassSummary.key, selectedAssetClassSummary.value]);
  const selectedAssetDisplayGainLoss = useMemo(() => convertVndToDisplayValue(
    selectedAssetClassSummary.gainLoss,
    dashboardDisplayCurrency,
    conversionRateState.rates
  ), [conversionRateState.rates, dashboardDisplayCurrency, selectedAssetClassSummary.gainLoss]);
  const selectedAssetEstimatedProfit = useMemo(() => convertVndToDisplayValue(
    cashPositionSummary.estimatedProfit,
    dashboardDisplayCurrency,
    conversionRateState.rates
  ), [cashPositionSummary.estimatedProfit, conversionRateState.rates, dashboardDisplayCurrency]);
  const nextCashActionLineDisplayProfit = useMemo(() => (
    nextCashActionLine
      ? convertVndToDisplayValue(nextCashActionLine.estimatedProfit, dashboardDisplayCurrency, conversionRateState.rates)
      : null
  ), [conversionRateState.rates, dashboardDisplayCurrency, nextCashActionLine]);
  const hasAuthenticatedSession = Boolean(authSession?.accountId);
  const isActionFeedbackVisible = isLocalActionPending || Boolean(pendingActionLabel);
  const actionFeedbackLabel = pendingActionLabel ?? "Working on your request...";
  const currencySelectorHint = buildDisplayCurrencySelectorHint();
  const [isDisplayCurrencyModalVisible, setIsDisplayCurrencyModalVisible] = useState(false);
  const [pendingDisplayCurrency, setPendingDisplayCurrency] = useState(selectedDisplayCurrency);
  const pendingCurrencyRateState = useMemo(() => resolveConversionRateState({
    selectedDisplayCurrency: pendingDisplayCurrency,
    lastUpdatedAt,
    refreshError: visibleRefreshError
  }), [lastUpdatedAt, pendingDisplayCurrency, visibleRefreshError]);
  const pendingCurrencyRateLine = useMemo(() => formatConversionRateLine({
    currency: pendingDisplayCurrency,
    rates: pendingCurrencyRateState.rates,
    updatedAt: pendingCurrencyRateState.updatedAt
  }), [pendingCurrencyRateState.rates, pendingCurrencyRateState.updatedAt, pendingDisplayCurrency]);
  const canSavePendingDisplayCurrency = pendingCurrencyRateState.health === "native" || pendingCurrencyRateState.health === "available";
  const isCloudBackupConfigured = Boolean(
    (process.env.EXPO_PUBLIC_BACKUP_API_URL ?? "").trim() &&
    (process.env.EXPO_PUBLIC_BACKUP_SECRET ?? "").trim()
  );

  function selectAssetClassByIndex(nextIndex: number) {
    const boundedIndex = Math.min(Math.max(nextIndex, 0), assetClassSummaries.length - 1);
    const nextSummary = assetClassSummaries[boundedIndex];

    if (nextSummary && nextSummary.key !== selectedAssetClass) {
      setSelectedAssetClass(nextSummary.key);
    }
  }

  function handleSelectAssetClass(nextKey: typeof selectedAssetClass) {
    if (nextKey !== selectedAssetClass) {
      setSelectedAssetClass(nextKey);
    }
  }

  useEffect(() => {
    const selectedFrame = assetTabFrames[selectedAssetClass];

    if (!selectedFrame || !assetTabsScrollRef.current || assetTabsViewportWidth <= 0) {
      return;
    }

    const currentScrollX = assetTabsScrollXRef.current;
    const visibilityPadding = spacing.xs;
    const visibleStart = currentScrollX + visibilityPadding;
    const visibleEnd = currentScrollX + assetTabsViewportWidth - visibilityPadding;
    let nextOffset: number | null = null;

    if (selectedFrame.x < visibleStart) {
      nextOffset = Math.max(0, selectedFrame.x - visibilityPadding);
    } else if (selectedFrame.x + selectedFrame.width > visibleEnd) {
      nextOffset = Math.max(0, selectedFrame.x + selectedFrame.width - assetTabsViewportWidth + visibilityPadding);
    }

    if (nextOffset !== null && Math.abs(nextOffset - currentScrollX) > 2) {
      assetTabsScrollRef.current.scrollTo({
        x: nextOffset,
        animated: false
      });
    }
  }, [assetTabFrames, assetTabsViewportWidth, selectedAssetClass]);

  const assetSwipeResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gestureState) => (
      Math.abs(gestureState.dx) > 12 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy)
    ),
    onPanResponderRelease: (_, gestureState) => {
      const swipeThreshold = 48;

      if (gestureState.dx <= -swipeThreshold) {
        selectAssetClassByIndex(selectedAssetSummaryIndex + 1);
        return;
      }

      if (gestureState.dx >= swipeThreshold) {
        selectAssetClassByIndex(selectedAssetSummaryIndex - 1);
      }
    },
    onPanResponderTerminationRequest: () => true
  }), [assetClassSummaries, selectedAssetClass, selectedAssetSummaryIndex]);

  useEffect(() => {
    if (buySymbols.length > 0 && !buySymbols.includes(buySymbol)) {
      setBuySymbol(buySymbols[0]);
    }
  }, [buySymbols, buySymbol]);

  useEffect(() => {
    if (buySymbol && !editingTransactionId) {
      setBuyQuantityUnit(getDefaultQuantityUnit(buySymbol));
    }
  }, [buySymbol, editingTransactionId]);

  useEffect(() => {
    if (sellSymbols.length > 0 && !sellSymbols.includes(sellSymbol)) {
      setSellSymbol(sellSymbols[0]);
    }
  }, [sellSymbols, sellSymbol]);

  useEffect(() => {
    if (sellSymbol) {
      setSellQuantityUnit(getDefaultQuantityUnit(sellSymbol));
    }
  }, [sellSymbol]);

  useEffect(() => {
    if (!refreshError || !isRefreshBlockedMessage(refreshError)) {
      return;
    }

    setRefreshBlockDialog({
      title: hasAuthenticatedSession ? "Refresh unavailable offline" : "Refresh requires sign-in",
      message: refreshError,
      guidance: hasAuthenticatedSession
        ? "Reconnect to the internet, then tap Refresh again."
        : "Open Settings to sign in, then return and retry the refresh."
    });
  }, [hasAuthenticatedSession, refreshError]);

  function resetTransactionForm() {
    setBuyQuantity("");
    setBuyQuantityUnit(getDefaultQuantityUnit(buySymbol || defaultBuySymbol || "DCDS"));
    setBuyInvestedAmount("");
    setBuyAcquisitionFees("0");
    setBuyCashInterestRate("");
    setBuyCashTermMonths("");
    setBuyTradeDate(getTodayDateIso());
    setEditingTransactionId(null);
  }

  function resetSellForm() {
    setSellQuantity("");
    setSellQuantityUnit(getDefaultQuantityUnit(sellSymbol || defaultSellSymbol || "DCDS"));
    setSellProceeds("");
    setSellTradeDate(getTodayDateIso());
  }

  function startEditingTransaction(transactionId: string) {
    const transaction = transactions.find((item) => item.id === transactionId);

    if (!transaction) {
      setBuyFeedback("Transaction no longer exists.");
      return;
    }

    setIsTransactionFormVisible(true);
    setEditingTransactionId(transaction.id);
    setBuySymbol(transaction.symbol);
    setBuyQuantityUnit(getDefaultQuantityUnit(transaction.symbol));
    setBuyQuantity(
      transaction.symbol === "CASH"
        ? formatCurrencyInput(transaction.investedAmount)
        : convertFromBaseQuantity(transaction.symbol, transaction.quantity, transaction.quantityUnit).toFixed(4)
    );
    setBuyQuantityUnit(transaction.quantityUnit ?? getDefaultQuantityUnit(transaction.symbol));
    setBuyInvestedAmount(formatCurrencyInput(transaction.investedAmount));
    setBuyTradeDate(transaction.tradeDate);
    setBuyAcquisitionFees(formatCurrencyInput(transaction.acquisitionFees));
    setBuyCashInterestRate(transaction.symbol === "CASH" && transaction.cashAnnualInterestRate ? String(transaction.cashAnnualInterestRate) : "");
    setBuyCashTermMonths(transaction.symbol === "CASH" && transaction.cashTermMonths ? String(transaction.cashTermMonths) : "");
    setBuyFeedback("Editing existing transaction. Save to apply changes.");
  }

  function handleRefreshAction() {
    if (isOffline) {
      setRefreshBlockDialog({
        title: "Refresh unavailable offline",
        message: "Live pricing refresh is currently blocked while your device is offline.",
        guidance: "Reconnect to the internet, then tap Refresh again."
      });
      return;
    }

    void refreshPortfolio();
  }

  async function handleDeleteTransaction(transactionId: string, offlineGuardAcknowledged = false) {
    const result = await deleteTransaction(transactionId, { offlineGuardAcknowledged });

    if (!result.success && result.guardrail?.class === "guarded" && result.guardrail.requiresConfirmation) {
      setGuardedConfirmation({
        action: "delete",
        transactionId,
        riskMessage: result.error,
        guidance: result.guardrail.retryGuidance ?? "Confirm to continue offline or reconnect first."
      });
      return;
    }

    if (!result.success) {
      setBuyFeedback(result.error);
      return;
    }

    if (editingTransactionId === transactionId) {
      resetTransactionForm();
    }

    setBuyFeedback(result.message);
  }

  function showCompletionConfirmation(title: string, message: string, guidance: string) {
    setCompletionDialog({ title, message, guidance });
  }

  async function getGoogleSheetsSyncGuidance(actionLabel: string, pendingSync: boolean) {
    if (pendingSync || isOffline) {
      return `${actionLabel} is queued to sync to your Google Sheet when your device reconnects.`;
    }

    if (!hasAuthenticatedSession || !isCloudBackupConfigured) {
      return `${actionLabel} is saved and queued to sync to your Google Sheet as soon as cloud backup is available.`;
    }

    const syncResult = await backupAccountSyncArtifacts();

    return syncResult.success
      ? `${actionLabel} has been synced to your Google Sheet.`
      : `${actionLabel} is saved and queued to sync to your Google Sheet on the next backup retry.`;
  }

  async function handleCashMaturityAction(action: "reinvest" | "withdraw", line?: CashMaturityLine | null) {
    const targetLine = line ?? selectedCashDecisionLine ?? nextCashActionLine;

    if (!targetLine) {
      return;
    }

    const result = await setCashMaturityDecision({
      lotId: targetLine.lotId,
      maturityDate: targetLine.maturityDate,
      action
    });

    if (!result.success) {
      setSellFeedback(result.message);
      return;
    }

    setSelectedCashDecisionLine(null);
    showCompletionConfirmation(
      action === "reinvest" ? "Reinvestment confirmed" : "Withdrawal confirmed",
      `${formatCurrencyNumber(targetLine.estimatedProfit)} ₫ due on ${formatDisplayDate(targetLine.maturityDate)}. ${result.message}`,
      action === "reinvest" ? "Only this selected deposit will roll into the next term at maturity." : "Only this selected deposit will be taken out of bank cash at maturity."
    );
  }

  async function handleSaveSellTransaction() {
    const isCashWithdrawal = sellSymbol === "CASH";
    const quantity = isCashWithdrawal ? parseCurrencyInput(sellQuantity) : Number(sellQuantity);
    const proceeds = isCashWithdrawal ? cashSellPreview?.payout ?? 0 : parseCurrencyInput(sellProceeds);

    if (!sellSymbol) {
      setSellFeedback("Choose an asset before saving.");
      return;
    }

    if (isCashWithdrawal) {
      if (!sellQuantity || !sellTradeDate) {
        setSellFeedback("Complete withdrawal amount and date.");
        return;
      }

      if (!cashSellPreview?.isFullyCovered) {
        setSellFeedback(`You can only withdraw up to ${formatCurrencyNumber(cashSellPreview?.principalAvailable ?? 0)} ₫ of bank principal.`);
        return;
      }
    } else if (!sellQuantity || !sellProceeds || !sellTradeDate) {
      setSellFeedback("Complete quantity, proceeds, and date.");
      return;
    }

    setPendingActionLabel(isCashWithdrawal ? "Saving cash withdrawal..." : "Saving sell transaction...");

    try {
      const result = await addSellTransaction({
        symbol: sellSymbol,
        quantity,
        quantityUnit: sellQuantityUnit,
        proceeds,
        tradeDate: sellTradeDate
      });

      if (!result.success) {
        setSellFeedback(result.error);
        return;
      }

      setSellFeedback(result.message);
      const syncGuidance = await getGoogleSheetsSyncGuidance(
        isCashWithdrawal ? "This cash withdrawal" : "This sell transaction",
        Boolean(result.pendingSync)
      );
      showCompletionConfirmation(
        isCashWithdrawal ? "Withdrawal saved" : "Sell saved",
        result.message,
        syncGuidance
      );
      resetSellForm();
      setIsSellFormVisible(false);
    } finally {
      setPendingActionLabel(null);
    }
  }

  async function handleSaveBuyTransaction() {
    const isCashDeposit = buySymbol === "CASH";
    const investedAmount = parseCurrencyInput(buyInvestedAmount);
    const quantity = isCashDeposit ? investedAmount : Number(buyQuantity);
    const acquisitionFees = isCashDeposit ? 0 : parseCurrencyInput(buyAcquisitionFees);
    const cashAnnualInterestRate = Number(buyCashInterestRate);
    const cashTermMonths = Number(buyCashTermMonths);

    if (!buySymbol) {
      setBuyFeedback("Choose an asset before saving.");
      return;
    }

    if (isCashDeposit) {
      if (!buyInvestedAmount || !buyTradeDate || !buyCashInterestRate || !buyCashTermMonths) {
        setBuyFeedback("Complete deposit amount, annual interest, term, and date.");
        return;
      }
    } else if (!buyQuantity || !buyInvestedAmount || !buyTradeDate || !buyAcquisitionFees) {
      setBuyFeedback("Complete quantity, invested amount, date, and acquisition fees.");
      return;
    }

    setPendingActionLabel(
      editingTransactionId
        ? "Saving transaction changes..."
        : isCashDeposit
          ? "Saving cash deposit..."
          : "Saving buy transaction..."
    );

    try {
      const result = editingTransactionId
        ? await editTransaction({
            transactionId: editingTransactionId,
            quantity,
            quantityUnit: buyQuantityUnit,
            investedAmount,
            tradeDate: buyTradeDate,
            acquisitionFees,
            cashAnnualInterestRate: isCashDeposit ? cashAnnualInterestRate : undefined,
            cashTermMonths: isCashDeposit ? cashTermMonths : undefined,
            offlineGuardAcknowledged: false
          })
        : await addBuyTransaction({
            symbol: buySymbol,
            quantity,
            quantityUnit: buyQuantityUnit,
            investedAmount,
            tradeDate: buyTradeDate,
            acquisitionFees,
            cashAnnualInterestRate: isCashDeposit ? cashAnnualInterestRate : undefined,
            cashTermMonths: isCashDeposit ? cashTermMonths : undefined
          });

      if (!result.success && result.guardrail?.class === "guarded" && result.guardrail.requiresConfirmation && editingTransactionId) {
        setGuardedConfirmation({
          action: "edit",
          transactionId: editingTransactionId,
          riskMessage: result.error,
          guidance: result.guardrail.retryGuidance ?? "Confirm to continue offline or reconnect first."
        });
        return;
      }

      if (!result.success) {
        setBuyFeedback(result.error);
        return;
      }

      setBuyFeedback(result.message);
      const syncGuidance = await getGoogleSheetsSyncGuidance(
        editingTransactionId ? "This transaction update" : (isCashDeposit ? "This cash deposit" : "This buy transaction"),
        Boolean(result.pendingSync)
      );
      showCompletionConfirmation(
        editingTransactionId ? "Transaction updated" : "Buy saved",
        result.message,
        syncGuidance
      );
      resetTransactionForm();
      setIsTransactionFormVisible(false);
    } finally {
      setPendingActionLabel(null);
    }
  }

  async function handleConfirmGuardedAction() {
    if (!guardedConfirmation) {
      return;
    }

    if (!guardedConfirmation.transactionId) {
      setGuardedConfirmation(null);
      setBuyFeedback("No transaction selected for guarded confirmation.");
      return;
    }

    if (guardedConfirmation.action === "delete") {
      await handleDeleteTransaction(guardedConfirmation.transactionId, true);
      setGuardedConfirmation(null);
      return;
    }

    const isCashDeposit = buySymbol === "CASH";
    const investedAmount = parseCurrencyInput(buyInvestedAmount);
    const quantity = isCashDeposit ? investedAmount : Number(buyQuantity);
    const acquisitionFees = isCashDeposit ? 0 : parseCurrencyInput(buyAcquisitionFees);
    const result = await editTransaction({
      transactionId: guardedConfirmation.transactionId,
      quantity,
      quantityUnit: buyQuantityUnit,
      investedAmount,
      tradeDate: buyTradeDate,
      acquisitionFees,
      cashAnnualInterestRate: isCashDeposit ? Number(buyCashInterestRate) : undefined,
      cashTermMonths: isCashDeposit ? Number(buyCashTermMonths) : undefined,
      offlineGuardAcknowledged: true
    });

    setGuardedConfirmation(null);

    if (!result.success) {
      setBuyFeedback(result.error);
      return;
    }

    setBuyFeedback(result.message);
    const syncGuidance = await getGoogleSheetsSyncGuidance("This transaction update", Boolean(result.pendingSync));
    showCompletionConfirmation("Transaction updated", result.message, syncGuidance);
    resetTransactionForm();
    setIsTransactionFormVisible(false);
  }

  async function handleRetryFailedOperations() {
    setRecoveryFeedback(null);
    const result = await retryFailedQueueDispatch();
    setRecoveryFeedback(result.message);
  }

  if (isLoading) {
    return (
      <Screen eyebrow="Portfolio overview" title={portfolioName} subtitle="Baseline tabs scaffold with a ready state layer and Android build config." showHeader={false}>
        <View style={styles.pageHeader}>
          <Text style={styles.pageEyebrow}>Portfolio overview</Text>
          <Text style={styles.pageTitle}>{portfolioName}</Text>
          <Text style={styles.pageSubtitle}>Baseline tabs scaffold with a ready state layer and Android build config.</Text>
        </View>
        <DashboardSkeleton />
      </Screen>
    );
  }

  return (
    <Screen
      eyebrow="Portfolio overview"
      title={portfolioName}
      subtitle="Baseline tabs scaffold with a ready state layer and Android build config."
      showHeader={false}
    >
      <View style={styles.rootGrid}>
        <View style={[styles.primaryColumn, isExpanded && styles.primaryColumnExpanded]}>
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <AnimatedSection trigger={`trust-${holdingsCount}`} isReducedMotionEnabled={isReducedMotionEnabled}>
              <TrustStrip />
            </AnimatedSection>
            {nextCashActionLine ? (
              <AnimatedSection
                trigger={`cash-notice-${actionableCashLines.length}-${nextCashActionLine.maturityDate}`}
                delayMs={40}
                isReducedMotionEnabled={isReducedMotionEnabled}
              >
                <GlassCard style={styles.cashMaturityNoticeCard} accessible accessibilityRole="alert" accessibilityLabel={`Cash deposit maturity reminder for ${formatDisplayDate(nextCashActionLine.maturityDate)}.`}>
                  <Text style={styles.cashMaturityNoticeTitle}>Cash maturity reminder</Text>
                  <Text style={styles.cashMaturityNoticeBody}>
                    {actionableCashLines.length > 1
                      ? `${actionableCashLines.length} cash deposits are mature or will mature within the next 7 days. Tap each profit box below to choose reinvest or take money out separately.`
                      : nextCashActionLine.status === "matured"
                        ? `A bank deposit matured on ${formatDisplayDate(nextCashActionLine.maturityDate)}. Tap its profit box below to choose reinvest or take money out.`
                        : `A bank deposit will mature on ${formatDisplayDate(nextCashActionLine.maturityDate)} within the next 7 days. Tap its profit box below to choose reinvest or take money out.`}
                  </Text>
                </GlassCard>
              </AnimatedSection>
            ) : null}
            <AnimatedSection trigger={`header-${portfolioName}-${holdingsCount}`} delayMs={60} isReducedMotionEnabled={isReducedMotionEnabled}>
              <View style={styles.pageHeader}>
                <Text style={styles.pageEyebrow}>Portfolio overview</Text>
                <Text style={styles.pageTitle}>{portfolioName}</Text>
                <Text style={styles.pageSubtitle}>Baseline tabs scaffold with a ready state layer and Android build config.</Text>
              </View>
            </AnimatedSection>

            <AnimatedSection
              trigger={`hero-${Math.round(dashboardHeroTotal)}-${Math.round(dashboardCombinedGainLoss)}`}
              delayMs={110}
              durationMs={640}
              isReducedMotionEnabled={isReducedMotionEnabled}
            >
              <GlassCard
                style={styles.heroCard}
                accessible
                accessibilityRole="summary"
                accessibilityLabel={`Total asset value ${formatDisplayCurrencyValue(dashboardHeroTotal, dashboardDisplayCurrency, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}. Portfolio ${combinedGainLoss >= 0 ? "profit" : "loss"} ${formatDisplayCurrencyValue(Math.abs(dashboardCombinedGainLoss), dashboardDisplayCurrency)} with ${Math.abs(combinedGainLossPercent).toFixed(2)} percent change.`}
                accessibilityHint="Primary valuation card with the latest portfolio total and daily change."
              >
              <View style={styles.heroHeaderRow}>
                <Text style={styles.heroLabel}>Total asset</Text>
                <Pressable
                  onPress={() => {
                    setPendingDisplayCurrency(selectedDisplayCurrency);
                    setIsDisplayCurrencyModalVisible(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={buildDisplayCurrencySelectorA11yLabel(selectedDisplayCurrency, true)}
                  accessibilityHint={currencySelectorHint}
                  style={({ pressed }) => [
                    styles.currencyTrigger,
                    pressed && !isReducedMotionEnabled ? styles.currencySelectorOptionPressed : undefined
                  ]}
                  hitSlop={8}
                >
                  <Text style={styles.currencyTriggerText}>{getDisplayCurrencySymbol(selectedDisplayCurrency)}</Text>
                </Pressable>
              </View>
              <CountUpMoneyText value={dashboardHeroTotal} currency={dashboardDisplayCurrency} variant="large" isReducedMotionEnabled={isReducedMotionEnabled} style={styles.heroValue} />

              <View style={styles.heroPerformanceRow}>
                <MoneyText tone={portfolioPerformanceTone} variant="medium" style={styles.heroPerformanceValue}>
                  {formatDisplayCurrencySigned(dashboardCombinedGainLoss, dashboardDisplayCurrency)}
                </MoneyText>
                <View
                  style={[
                    styles.heroPerformanceBadge,
                    combinedGainLoss >= 0 ? styles.heroPerformanceBadgeGain : styles.heroPerformanceBadgeLoss
                  ]}
                >
                  <Text style={[styles.heroPerformanceArrow, combinedGainLoss >= 0 ? styles.heroPerformanceArrowGain : styles.heroPerformanceArrowLoss]}>
                    {portfolioPerformanceArrow}
                  </Text>
                  <MoneyText tone={portfolioPerformanceTone} variant="small">
                    {formatPercentSigned(combinedGainLossPercent)}
                  </MoneyText>
                </View>
              </View>

              <View style={styles.heroDivider} />

              <View style={styles.investedList}>
                {convertedInvestedByAssetType.map((assetType) => (
                  <View key={assetType.key} style={styles.investedRow}>
                    <View style={styles.investedLabelWrap}>
                      <View style={[styles.investedDot, { backgroundColor: assetType.color }]} />
                      <Text style={styles.investedLabel}>{assetType.label}</Text>
                    </View>
                    <MoneyText variant="medium" style={styles.investedAmount}>
                      {formatDisplayCurrencyValue(assetType.displayAmount, dashboardDisplayCurrency)}
                    </MoneyText>
                  </View>
                ))}
              </View>

              {refreshStatusMessage ? (
                <Text
                  style={styles.transitionStatus}
                  accessibilityRole="text"
                  accessibilityLiveRegion="polite"
                >
                  {refreshStatusMessage}
                </Text>
              ) : null}

              {visiblePricingStatusMessage ? (
                <Text
                  style={styles.pricingStatus}
                  accessibilityRole="text"
                  accessibilityLiveRegion="polite"
                >
                  {visiblePricingStatusMessage}
                </Text>
              ) : null}

              <View style={styles.refreshRow}>
                <Text
                  style={styles.refreshMeta}
                  accessibilityRole="text"
                  accessibilityLabel={`Portfolio freshness ${freshnessLabel}.`}
                >
                  {isDataStale ? "Cached values active" : "Fresh values active"} • {freshnessLabel}
                </Text>

                <Pressable
                  onPress={handleRefreshAction}
                  style={({ pressed }) => [
                    styles.refreshAction,
                    pressed && !isReducedMotionEnabled ? styles.refreshActionPressed : undefined,
                    isRefreshing ? styles.refreshActionDisabled : undefined
                  ]}
                  disabled={isRefreshing}
                  accessibilityRole="button"
                  accessibilityLabel="Refresh portfolio"
                  accessibilityHint={Platform.OS === "web" ? undefined : "Fetches latest prices. If refresh is unavailable, a dialog explains the next step."}
                  hitSlop={8}
                >
                  {isRefreshing && !isReducedMotionEnabled ? <ActivityIndicator size="small" color={colors.primaryActionText} /> : <Text style={styles.refreshActionGlyph}>↻</Text>}
                  <Text style={styles.refreshActionText}>{isRefreshing ? "Refreshing..." : "Refresh"}</Text>
                </Pressable>
              </View>

              {visibleRefreshError ? (
                <Text
                  style={styles.retryHint}
                  accessibilityRole="text"
                  accessibilityLiveRegion="polite"
                >
                  {visibleRefreshError}
                </Text>
              ) : null}
            </GlassCard>
            </AnimatedSection>

            <FeedbackModal
              visible={Boolean(refreshBlockDialog)}
              title={refreshBlockDialog?.title ?? "Refresh guidance"}
              message={refreshBlockDialog?.message}
              guidance={refreshBlockDialog?.guidance}
              actionLabel="Got it"
              onClose={() => setRefreshBlockDialog(null)}
            />

            <FeedbackModal
              visible={Boolean(completionDialog)}
              title={completionDialog?.title ?? "Transaction saved"}
              message={completionDialog?.message}
              guidance={completionDialog?.guidance}
              actionLabel="Done"
              onClose={() => setCompletionDialog(null)}
            />

            <Modal
              animationType="fade"
              transparent
              visible={isDisplayCurrencyModalVisible}
              onRequestClose={() => setIsDisplayCurrencyModalVisible(false)}
            >
              <View style={styles.refreshDialogOverlay}>
                <GlassCard style={styles.guardrailModalCard} accessible accessibilityRole="alert" accessibilityLabel="Choose display currency">
                  <Text style={styles.guardrailTitle}>Choose display currency</Text>
                  <Text
                    style={[
                      styles.currencyValidationMessage,
                      canSavePendingDisplayCurrency ? styles.currencyValidationMessageSuccess : styles.currencyValidationMessageError
                    ]}
                    accessibilityRole="text"
                    accessibilityLiveRegion="polite"
                  >
                    {canSavePendingDisplayCurrency
                      ? pendingCurrencyRateState.health === "native"
                        ? "VND selected. Native source currency."
                        : pendingCurrencyRateLine ?? `Conversion rate available for ${pendingDisplayCurrency}.`
                      : `${pendingCurrencyRateState.reason ?? "Conversion API check failed."} Choose another option.`}
                  </Text>
                  <View style={styles.currencyModalOptionsRow} accessibilityRole="radiogroup" accessibilityLabel="Currency options">
                    {DISPLAY_CURRENCY_OPTIONS.map((currencyOption) => {
                      const isSelected = pendingDisplayCurrency === currencyOption;

                      return (
                        <Pressable
                          key={currencyOption}
                          onPress={() => setPendingDisplayCurrency(currencyOption)}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: isSelected }}
                          accessibilityLabel={buildDisplayCurrencySelectorA11yLabel(currencyOption, isSelected)}
                          style={({ pressed }) => [
                            styles.currencySelectorOption,
                            isSelected ? styles.currencySelectorOptionSelected : styles.currencySelectorOptionUnselected,
                            pressed && !isReducedMotionEnabled ? styles.currencySelectorOptionPressed : undefined
                          ]}
                        >
                          <Text style={isSelected ? styles.currencySelectorOptionTextSelected : styles.currencySelectorOptionText}>
                            {getDisplayCurrencySymbol(currencyOption)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={styles.guardrailActions}>
                    <Pressable
                      onPress={() => setIsDisplayCurrencyModalVisible(false)}
                      style={({ pressed }) => [styles.guardrailCancelAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                      accessibilityRole="button"
                      accessibilityLabel="Cancel display currency selection"
                    >
                      <Text style={styles.guardrailCancelText}>Cancel</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        if (!canSavePendingDisplayCurrency) {
                          return;
                        }

                        setSelectedDisplayCurrency(pendingDisplayCurrency);
                        setIsDisplayCurrencyModalVisible(false);
                      }}
                      disabled={!canSavePendingDisplayCurrency}
                      style={({ pressed }) => [
                        styles.guardrailConfirmAction,
                        !canSavePendingDisplayCurrency ? styles.guardrailConfirmActionDisabled : undefined,
                        pressed && canSavePendingDisplayCurrency && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: !canSavePendingDisplayCurrency }}
                      accessibilityLabel="Save display currency"
                    >
                      <Text style={styles.guardrailConfirmText}>Save</Text>
                    </Pressable>
                  </View>
                </GlassCard>
              </View>
            </Modal>
            <Modal
              animationType="fade"
              transparent
              visible={Boolean(selectedCashDecisionLine)}
              onRequestClose={() => setSelectedCashDecisionLine(null)}
            >
              <View style={styles.refreshDialogOverlay}>
                <GlassCard style={styles.guardrailModalCard} accessible accessibilityRole="alert" accessibilityLabel="Choose cash maturity action">
                  <Text style={styles.guardrailTitle}>Choose cash action</Text>
                  {selectedCashDecisionLine ? (
                    <>
                      <Text style={styles.guardrailBody}>Deposit amount: {formatCurrencyNumber(selectedCashDecisionLine.principal)} ₫</Text>
                      <Text style={styles.guardrailBody}>Estimated return: {formatCurrencyNumber(selectedCashDecisionLine.estimatedProfit)} ₫</Text>
                      <Text style={styles.guardrailBody}>Interest rate: {selectedCashDecisionLine.annualInterestRate}%/year</Text>
                      <Text style={styles.guardrailBody}>Time interval: {selectedCashDecisionLine.termMonths} month{selectedCashDecisionLine.termMonths === 1 ? "" : "s"}</Text>
                      <Text style={styles.guardrailBody}>From - to: {formatDisplayDate(getCycleStartDate(selectedCashDecisionLine.maturityDate, selectedCashDecisionLine.termMonths))} - {formatDisplayDate(selectedCashDecisionLine.maturityDate)}</Text>
                      <View style={styles.cashActionRow}>
                        <Pressable
                          onPress={() => {
                            void handleCashMaturityAction("reinvest", selectedCashDecisionLine);
                          }}
                          style={({ pressed }) => [
                            styles.cashDecisionButton,
                            selectedCashDecisionLine.decidedAction === "reinvest" ? styles.cashDecisionButtonSelected : undefined,
                            pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel="Reinvest this deposit"
                        >
                          <Text style={selectedCashDecisionLine.decidedAction === "reinvest" ? styles.cashDecisionButtonTextSelected : styles.cashDecisionButtonText}>Reinvest it</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            void handleCashMaturityAction("withdraw", selectedCashDecisionLine);
                          }}
                          style={({ pressed }) => [
                            styles.cashDecisionButton,
                            selectedCashDecisionLine.decidedAction === "withdraw" ? styles.cashDecisionButtonSelected : undefined,
                            pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel="Take money out for this deposit"
                        >
                          <Text style={selectedCashDecisionLine.decidedAction === "withdraw" ? styles.cashDecisionButtonTextSelected : styles.cashDecisionButtonText}>Take money out</Text>
                        </Pressable>
                      </View>
                      <View style={styles.guardrailActions}>
                        <Pressable
                          onPress={() => setSelectedCashDecisionLine(null)}
                          style={({ pressed }) => [styles.guardrailCancelAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                          accessibilityRole="button"
                          accessibilityLabel="Close cash action dialog"
                        >
                          <Text style={styles.guardrailCancelText}>Close</Text>
                        </Pressable>
                      </View>
                    </>
                  ) : null}
                </GlassCard>
              </View>
            </Modal>

            <AnimatedSection
              trigger={`asset-tabs-${holdingsCount}`}
              delayMs={150}
              isReducedMotionEnabled={isReducedMotionEnabled}
            >
              <GlassCard
                accessible
                accessibilityRole="tablist"
                accessibilityLabel="Asset class tabs"
                accessibilityHint="Switch between portfolio asset-class summaries without losing the selected state."
                style={styles.assetTabsCard}
              >
              <ScrollView
                ref={assetTabsScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.assetTabsScroll}
                contentContainerStyle={styles.assetTabsRow}
                onLayout={({ nativeEvent }) => {
                  const nextWidth = Math.floor(nativeEvent.layout.width);
                  if (Math.abs(nextWidth - assetTabsViewportWidth) > 1) {
                    setAssetTabsViewportWidth(nextWidth);
                  }
                }}
                onScroll={(event) => {
                  assetTabsScrollXRef.current = event.nativeEvent.contentOffset.x;
                }}
                scrollEventThrottle={16}
              >
                {assetClassSummaries.map((summary) => (
                  <AssetTab
                    key={summary.key}
                    label={summary.label}
                    selected={summary.key === selectedAssetClass}
                    onPress={() => handleSelectAssetClass(summary.key)}
                    onLayout={(x, widthValue) => {
                      setAssetTabFrames((current) => {
                        const existing = current[summary.key];
                        if (existing && existing.x === x && existing.width === widthValue) {
                          return current;
                        }

                        return {
                          ...current,
                          [summary.key]: { x, width: widthValue }
                        };
                      });
                    }}
                    disablePressMotion={isReducedMotionEnabled}
                  />
                ))}
              </ScrollView>

              <Animated.View style={getContextTransitionStyle(assetContextMotion)}>
                <View
                  {...assetSwipeResponder.panHandlers}
                  style={styles.assetSummarySwipeArea}
                  accessibilityRole="adjustable"
                  accessibilityLabel="Swipeable asset summary"
                  accessibilityHint="Swipe left or right to change the asset view, or use the tabs above."
                >
                  <View
                    style={styles.assetSelectedBlock}
                    accessible
                    accessibilityRole="summary"
                    accessibilityLabel={selectedAssetClassSummary.key === "cash"
                      ? `${selectedAssetClassSummary.label} value ${formatDisplayCurrencyValue(selectedAssetDisplayValue, dashboardDisplayCurrency)}. Profit or loss ${selectedAssetClassSummary.gainLoss >= 0 ? "gain" : "loss"} ${formatDisplayCurrencyValue(Math.abs(selectedAssetDisplayGainLoss), dashboardDisplayCurrency)}, ${formatPercentSigned(getAssetSummaryGainLossPercent(selectedAssetClassSummary))}. Estimated upcoming profit ${formatDisplayCurrencyValue(selectedAssetEstimatedProfit, dashboardDisplayCurrency)}.`
                      : `${selectedAssetClassSummary.label} value ${formatDisplayCurrencyValue(selectedAssetDisplayValue, dashboardDisplayCurrency)}. Profit or loss ${selectedAssetClassSummary.gainLoss >= 0 ? "gain" : "loss"} ${formatDisplayCurrencyValue(Math.abs(selectedAssetDisplayGainLoss), dashboardDisplayCurrency)}, ${formatPercentSigned(getAssetSummaryGainLossPercent(selectedAssetClassSummary))}.`}
                    accessibilityHint={Platform.OS === "web" ? undefined : "Selected asset-class summary for value and profit context."}
                  >
                    <View>
                      <Text style={styles.assetSelectedLabel}>{selectedAssetClassSummary.label}</Text>
                      <Text style={styles.assetSelectedHint}>Allocation context {selectedAssetClassSummary.allocation.toFixed(1)}%</Text>
                    </View>

                    <View style={styles.assetSelectedMetrics}>
                      <View style={styles.assetMetric}>
                        <Text style={styles.assetMetricLabel}>Asset value</Text>
                        <MoneyText
                          variant="large"
                          style={styles.assetMetricValue}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.68}
                        >
                          {formatDisplayCurrencyValue(selectedAssetDisplayValue, dashboardDisplayCurrency)}
                        </MoneyText>
                        <Text style={styles.assetMetricTimestamp}>{assetValueTimeLabels[selectedAssetClassSummary.key] ?? `${selectedAssetClassSummary.label} value time: ${formatAssetValueTime(lastUpdatedAt)}`}</Text>
                      </View>

                      <View style={styles.assetMetric}>
                        <Text style={styles.assetMetricLabel}>Asset P/L</Text>
                        <View style={styles.assetMetricTrendRow}>
                          <Text style={selectedAssetClassSummary.gainLoss >= 0 ? styles.assetMetricTrendUp : styles.assetMetricTrendDown}>
                            {selectedAssetClassSummary.gainLoss >= 0 ? "↑" : "↓"}
                          </Text>
                          <MoneyText
                            variant="medium"
                            tone={selectedAssetClassSummary.gainLoss >= 0 ? "gain" : "loss"}
                            style={styles.assetMetricValueCompact}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.8}
                          >
                            {formatDisplayCurrencyValue(Math.abs(selectedAssetDisplayGainLoss), dashboardDisplayCurrency)}
                          </MoneyText>
                          <View
                            style={[
                              styles.assetMetricPercentBadge,
                              selectedAssetClassSummary.gainLoss >= 0 ? styles.assetMetricPercentBadgeGain : styles.assetMetricPercentBadgeLoss
                            ]}
                          >
                            <MoneyText tone={selectedAssetClassSummary.gainLoss >= 0 ? "gain" : "loss"} variant="small" style={styles.assetMetricPercentText}>
                              {formatPercentSigned(getAssetSummaryGainLossPercent(selectedAssetClassSummary))}
                            </MoneyText>
                          </View>
                        </View>

                        {selectedAssetClassSummary.key === "cash" ? (
                          <View style={styles.cashSummaryInline}>
                            <Text style={styles.cashSummaryLabel}>Estimated profit</Text>
                            {nextCashActionLine ? (
                              <Pressable
                                onPress={() => setSelectedCashDecisionLine(nextCashActionLine)}
                                style={({ pressed }) => [
                                  styles.cashSummaryInlineAction,
                                  pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined
                                ]}
                                accessibilityRole="button"
                                accessibilityLabel={`Cash estimated profit ${formatDisplayCurrencyValue(nextCashActionLineDisplayProfit ?? 0, dashboardDisplayCurrency)} on ${formatDisplayDate(nextCashActionLine.maturityDate)}`}
                              >
                                <Text style={styles.cashSummaryInlineValue}>
                                  {formatDisplayCurrencyValue(nextCashActionLineDisplayProfit ?? 0, dashboardDisplayCurrency)} · {formatDisplayDate(nextCashActionLine.maturityDate)}
                                </Text>
                              </Pressable>
                            ) : (
                              <Text style={styles.cashSummaryInlineValue}>No active cash deposits.</Text>
                            )}
                          </View>
                        ) : null}
                      </View>
                    </View>
                  </View>
                </View>
              </Animated.View>

              {isReducedMotionEnabled ? <Text style={styles.motionFallbackNote}>Reduced-motion mode: asset-tab context switches use instant updates and explicit labels.</Text> : null}
            </GlassCard>
            </AnimatedSection>

            <AnimatedSection trigger={`summary-${holdingsCount}`} delayMs={200} isReducedMotionEnabled={isReducedMotionEnabled}>
              <View style={[styles.summaryRow, isTablet && styles.summaryRowTablet]}>
                <SummaryCard label="Holdings" value={`${holdingsCount}`} numeric accessibilityHint="Count of tracked holdings in the portfolio." />
                <SummaryCard label="Tracked risk" value="Moderate" accessibilityHint="Current portfolio risk posture."
                />
              </View>
            </AnimatedSection>


            {syncWarningMessage ? (
              <GlassCard
                style={styles.syncWarningCard}
                accessible
                accessibilityRole="text"
                accessibilityLiveRegion="polite"
                accessibilityLabel={syncWarningMessage}
                accessibilityHint="Indicates local transaction writes are queued and will sync after reconnect."
              >
                <View style={styles.syncWarningHeader}>
                  <Text style={styles.syncWarningTitle}>Offline capture active</Text>
                  <View style={styles.syncWarningBadge}>
                    <Text style={styles.syncWarningBadgeText}>{syncWarningBadgeText}</Text>
                  </View>
                </View>
                <Text style={styles.syncWarningBody}>{syncWarningMessage}</Text>
              </GlassCard>
            ) : null}

            {failedQueueSummary.totalFailedCount > 0 ? (
              <GlassCard
                style={styles.syncWarningCard}
                accessible
                accessibilityRole="summary"
                accessibilityLabel={`${failedQueueSummary.totalFailedCount} queued operation${failedQueueSummary.totalFailedCount === 1 ? "" : "s"} failed and can be retried.`}
                accessibilityHint="Use retry to re-dispatch only failed operations while keeping successful writes committed."
              >
                <Text style={styles.syncWarningTitle}>Partial sync recovery</Text>
                <Text style={styles.syncWarningBody}>
                  {failedQueueSummary.failedBuys.length} failed buy write{failedQueueSummary.failedBuys.length === 1 ? "" : "s"} • {failedQueueSummary.failedSells.length} failed sell write{failedQueueSummary.failedSells.length === 1 ? "" : "s"} • {failedQueueSummary.failedGuarded.length} failed guarded action{failedQueueSummary.failedGuarded.length === 1 ? "" : "s"}
                </Text>
                <Text style={styles.syncWarningBody}>Already synced operations stay committed. Retry only targets failed items.</Text>
                <Pressable
                  onPress={() => {
                    void handleRetryFailedOperations();
                  }}
                  style={({ pressed }) => [
                    styles.recoveryRetryAction,
                    pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined,
                    (isOffline || isSyncDispatching) ? styles.recoveryRetryActionDisabled : undefined
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Retry failed queued operations"
                  accessibilityHint={Platform.OS === "web" ? undefined : "Requeues failed operations and starts deterministic reconnect dispatch."}
                  disabled={isOffline || isSyncDispatching}
                >
                  <Text style={styles.recoveryRetryActionText}>{isSyncDispatching ? "Retry running..." : "Retry failed operations"}</Text>
                </Pressable>
                {recoveryFeedback ? (
                  <Text style={styles.retryHint} accessibilityRole="text" accessibilityLiveRegion="polite">
                    {recoveryFeedback}
                  </Text>
                ) : null}
              </GlassCard>
            ) : null}

            {queuedGuardedEntries.length > 0 ? (
              <GlassCard
                style={styles.syncWarningCard}
                accessible
                accessibilityRole="summary"
                accessibilityLabel={`Guarded offline queue with ${queuedGuardedEntries.length} operation${queuedGuardedEntries.length === 1 ? "" : "s"}.`}
                accessibilityHint="Shows guarded edits and deletes with current sync status."
              >
                <Text style={styles.syncWarningTitle}>Guarded queue status</Text>
                <View style={styles.transactionList}>
                  {queuedGuardedEntries.slice(0, 4).map((entry) => {
                    const syncPresentation = getSyncStatusPresentation(entry.status);

                    return (
                      <View key={entry.id} style={styles.transactionRow}>
                        <View style={styles.transactionRowHeader}>
                          <Text style={styles.transactionRowTitle}>{entry.symbol} • {entry.actionType === "transaction.delete" ? "Delete" : "Edit"}</Text>
                          {syncPresentation ? (
                            <View style={[styles.transactionSyncBadge, getTransactionSyncBadgeStyle(syncPresentation.tone)]}>
                              <Text style={[styles.transactionSyncBadgeText, getTransactionSyncBadgeTextStyle(syncPresentation.tone)]}>{syncPresentation.label}</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.transactionRowDetail}>{entry.riskNote}</Text>
                      </View>
                    );
                  })}
                </View>
              </GlassCard>
            ) : null}

            <Animated.View style={getChartRevealStyle(chartRevealMotion)}>
              <GlassCard
                accessible
                accessibilityRole="summary"
                accessibilityLabel={`Allocation pie chart. Selected class ${selectedAssetClassSummary.label} at ${selectedAssetClassSummary.allocation.toFixed(1)} percent.`}
                accessibilityHint="Tap a pie segment or legend row to highlight an asset class with text and shape cues."
              >
                <Text style={styles.chartTitle}>Allocation pie and legend</Text>

              <View style={styles.pieLayout}>
                <View style={styles.pieWrap}>
                  <Svg width={220} height={220} viewBox="0 0 220 220" accessible accessibilityRole="image" accessibilityLabel="Interactive allocation pie chart.">
                    <Circle cx={110} cy={110} r={70} fill={colors.surfaceMuted} />
                    {allocationSegments.map((segment) => {
                      const path = describePieWedgePath(110, 110, segment.isSelected ? 92 : 84, segment.startAngle, segment.endAngle);

                      return (
                        <Path
                          key={segment.key}
                          d={path}
                          fill={segment.color}
                          stroke={segment.isSelected ? colors.text : colors.surfaceElevated}
                          strokeWidth={segment.isSelected ? 4 : 2}
                          onPress={Platform.OS === "web" ? undefined : () => setSelectedAssetClass(segment.key)}
                          accessible={Platform.OS === "web" ? undefined : true}
                          accessibilityLabel={`${segment.label} ${segment.allocation.toFixed(1)} percent${segment.isSelected ? ", selected" : ""}`}
                        />
                      );
                    })}
                    <Circle cx={110} cy={110} r={45} fill={colors.surfaceElevated} />
                  </Svg>
                  <View style={[styles.pieCenterLabel, styles.pieCenterNoPointerEvents]}>
                    <Text style={styles.pieCenterTitle}>Selected</Text>
                    <Text style={styles.pieCenterValue}>{selectedAssetClassSummary.label}</Text>
                    <Text style={styles.pieCenterPercent}>{selectedAssetClassSummary.allocation.toFixed(1)}%</Text>
                  </View>
                </View>

                <View style={styles.legendList}>
                  {allocationSegments.map((segment) => (
                    <Pressable
                      key={segment.key}
                      onPress={() => setSelectedAssetClass(segment.key)}
                      style={({ pressed }) => [styles.legendRow, segment.isSelected && styles.legendRowSelected, pressed ? styles.legendRowPressed : undefined]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: segment.isSelected }}
                      accessibilityLabel={`${segment.label} ${segment.allocation.toFixed(1)} percent${segment.isSelected ? ", selected" : ""}`}
                      accessibilityHint={Platform.OS === "web" ? undefined : "Highlights this asset class in the pie chart and summary block."}
                    >
                      <View style={styles.legendMainRow}>
                        <View style={[styles.legendSwatch, { backgroundColor: segment.color }]} />
                        <Text style={styles.legendLabel}>{segment.label}</Text>
                        {segment.isSelected ? <Text style={styles.legendSelectedCue}>Selected •</Text> : <Text style={styles.legendSelectedPlaceholder}>•</Text>}
                      </View>
                      <Text style={styles.legendValue}>{segment.allocation.toFixed(1)}%</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

                {isReducedMotionEnabled ? <Text style={styles.motionFallbackNote}>Reduced-motion mode: chart reveal and class highlight transitions are instant.</Text> : null}
              </GlassCard>
            </Animated.View>

            {isActionFeedbackVisible ? (
              <View
                style={styles.actionProgressBanner}
                accessible
                accessibilityLabel={actionFeedbackLabel}
                accessibilityLiveRegion="polite"
              >
                <ActivityIndicator color={colors.primaryAction} size="small" />
                <Text style={styles.actionProgressText}>{actionFeedbackLabel}</Text>
              </View>
            ) : null}

            <GlassCard style={styles.transactionCard} accessible accessibilityRole="summary" accessibilityLabel="Buy transaction actions" accessibilityHint="Open a dedicated page to save a buy transaction.">
              <View style={styles.transactionHeaderRow}>
                <View style={styles.transactionTitleBlock}>
                  <Text style={styles.transactionEyebrow}>Transactions</Text>
                  <Text style={styles.transactionTitle}>Manage buy entries</Text>
                </View>

                <Pressable
                  onPress={() => {
                    setBuyFeedback(null);
                    router.push({ pathname: "/buy-entry", params: { symbol: defaultBuySymbol || buySymbol || "CASH" } });
                  }}
                  style={({ pressed }) => [styles.primaryAction, pressed && !isReducedMotionEnabled ? styles.primaryActionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel="Open buy transaction page"
                  accessibilityHint={Platform.OS === "web" ? undefined : "Opens a dedicated page for entering a buy transaction."}
                  hitSlop={8}
                >
                  <Text style={styles.primaryActionText}>Add buy transaction</Text>
                </Pressable>
              </View>

              <Text style={styles.transactionEmpty}>Buy history is now kept in the Audit tab, and new buys open on their own page.</Text>


              {isTransactionFormVisible ? (
                <View style={styles.formGrid}>
                  <FieldLabel label="Asset symbol" />
                  <View style={styles.symbolRow}>
                    {buySymbols.map((symbol) => {
                      const selected = symbol === buySymbol;

                      return (
                        <Pressable
                          key={symbol}
                          onPress={() => {
                            setBuySymbol(symbol);
                            if (!editingTransactionId) {
                              setBuyQuantityUnit(getDefaultQuantityUnit(symbol));
                            }
                          }}
                          style={({ pressed }) => [
                            styles.symbolPill,
                            selected ? styles.symbolPillSelected : undefined,
                            pressed && !isReducedMotionEnabled ? styles.symbolPillPressed : undefined
                          ]}
                          disabled={Boolean(editingTransactionId)}
                          accessibilityRole="button"
                          accessibilityLabel={`Select ${symbol}`}
                          accessibilityState={{ selected }}
                        >
                          <Text style={[styles.symbolPillText, selected ? styles.symbolPillTextSelected : undefined]}>{symbol}</Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {isBuyCashSelected ? (
                    <>
                      <FormField
                        label="Deposit amount (₫)"
                        value={buyInvestedAmount}
                        onChangeText={(value) => {
                          const formatted = formatCurrencyInput(value);
                          setBuyInvestedAmount(formatted);
                          setBuyQuantity(formatted);
                        }}
                        placeholder="0"
                        keyboardType="decimal-pad"
                      />

                      <FormField
                        label="Annual interest (%/year)"
                        value={buyCashInterestRate}
                        onChangeText={setBuyCashInterestRate}
                        placeholder="6.0"
                        keyboardType="decimal-pad"
                      />

                      <FormField
                        label="Term (months)"
                        value={buyCashTermMonths}
                        onChangeText={setBuyCashTermMonths}
                        placeholder="6"
                        keyboardType="decimal-pad"
                      />

                      <DateField
                        label="Deposit date"
                        value={buyTradeDate}
                        onChangeText={setBuyTradeDate}
                      />

                      <Text style={styles.transactionEmpty}>
                        Bank cash tracks estimated interest over the chosen term. Early withdrawal uses {EARLY_WITHDRAWAL_ANNUAL_RATE_PERCENT}%/year only on the withdrawn amount.
                      </Text>

                      {cashBuyEstimate ? (
                        <Text style={styles.formFeedback} accessibilityRole="text" accessibilityLiveRegion="polite">
                          Estimated maturity value: {formatCurrencyNumber(cashBuyEstimate.maturityValue)} ₫ • Estimated profit: {formatCurrencyNumber(cashBuyEstimate.estimatedProfit)} ₫
                        </Text>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <QuantityUnitSelector
                        label="Quantity unit"
                        symbol={buySymbol || "DCDS"}
                        selectedUnit={buyQuantityUnit}
                        onSelect={setBuyQuantityUnit}
                        disabled={isActionFeedbackVisible}
                      />

                      <FormField
                        label={`Quantity (${getQuantityUnitLabel(buySymbol || "DCDS", buyQuantityUnit)})`}
                        value={buyQuantity}
                        onChangeText={setBuyQuantity}
                        placeholder="0.0000"
                        keyboardType="decimal-pad"
                      />

                      <FormField
                        label="Invested amount (₫)"
                        value={buyInvestedAmount}
                        onChangeText={(value) => setBuyInvestedAmount(formatCurrencyInput(value))}
                        placeholder="0"
                        keyboardType="decimal-pad"
                      />

                      <DateField
                        label="Trade date"
                        value={buyTradeDate}
                        onChangeText={setBuyTradeDate}
                      />

                      <FormField
                        label="Acquisition fees (₫)"
                        value={buyAcquisitionFees}
                        onChangeText={(value) => setBuyAcquisitionFees(formatCurrencyInput(value))}
                        placeholder="0"
                        keyboardType="decimal-pad"
                      />
                    </>
                  )}

                  <Pressable
                    onPress={() => {
                      void handleSaveBuyTransaction();
                    }}
                    style={({ pressed }) => [styles.saveAction, pressed && !isReducedMotionEnabled ? styles.primaryActionPressed : undefined, isActionFeedbackVisible ? styles.saveActionDisabled : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel={editingTransactionId ? "Save transaction changes" : "Save buy transaction"}
                    accessibilityHint={Platform.OS === "web" ? undefined : editingTransactionId ? "Saves edits and recalculates portfolio totals." : "Persists this buy entry and updates portfolio totals."}
                    disabled={isActionFeedbackVisible}
                  >
                    {isActionFeedbackVisible ? <ActivityIndicator color={colors.primaryActionText} size="small" /> : null}
                    <Text style={styles.primaryActionText}>{isActionFeedbackVisible ? "Saving transaction..." : editingTransactionId ? "Save changes" : isBuyCashSelected ? "Save cash deposit" : "Save buy transaction"}</Text>
                  </Pressable>

                  {editingTransactionId ? (
                    <Pressable
                      onPress={() => {
                        resetTransactionForm();
                        setBuyFeedback("Edit canceled.");
                      }}
                      style={({ pressed }) => [styles.cancelAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                      accessibilityRole="button"
                      accessibilityLabel="Cancel edit"
                      disabled={isActionFeedbackVisible}
                    >
                      <Text style={styles.cancelActionText}>Cancel edit</Text>
                    </Pressable>
                  ) : null}

                  {buyFeedback ? (
                    <Text style={styles.formFeedback} accessibilityRole="text" accessibilityLiveRegion="polite">
                      {buyFeedback}
                    </Text>
                  ) : null}

                  {guardedConfirmation?.action === "edit" ? (
                    <View style={styles.guardrailCard}>
                      <Text style={styles.guardrailTitle}>Guarded offline edit</Text>
                      <Text style={styles.guardrailBody}>{guardedConfirmation.riskMessage}</Text>
                      <Text style={styles.guardrailBody}>{guardedConfirmation.guidance}</Text>
                      <View style={styles.guardrailActions}>
                        <Pressable
                          onPress={() => {
                            void handleConfirmGuardedAction();
                          }}
                          style={({ pressed }) => [styles.guardrailConfirmAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                          accessibilityRole="button"
                          accessibilityLabel="Confirm guarded edit offline"
                        >
                          <Text style={styles.guardrailConfirmText}>Confirm edit offline</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => setGuardedConfirmation(null)}
                          style={({ pressed }) => [styles.guardrailCancelAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                          accessibilityRole="button"
                          accessibilityLabel="Cancel guarded edit"
                        >
                          <Text style={styles.guardrailCancelText}>Cancel</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </GlassCard>

            {guardedConfirmation?.action === "delete" ? (
              <GlassCard style={styles.guardrailModalCard} accessible accessibilityRole="alert" accessibilityLabel="Guarded offline delete confirmation required.">
                <Text style={styles.guardrailTitle}>Guarded offline delete</Text>
                <Text style={styles.guardrailBody}>{guardedConfirmation.riskMessage}</Text>
                <Text style={styles.guardrailBody}>{guardedConfirmation.guidance}</Text>
                <View style={styles.guardrailActions}>
                  <Pressable
                    onPress={() => {
                      void handleConfirmGuardedAction();
                    }}
                    style={({ pressed }) => [styles.guardrailConfirmAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel="Confirm guarded delete offline"
                  >
                    <Text style={styles.guardrailConfirmText}>Confirm delete offline</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setGuardedConfirmation(null)}
                    style={({ pressed }) => [styles.guardrailCancelAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel="Cancel guarded delete"
                  >
                    <Text style={styles.guardrailCancelText}>Cancel</Text>
                  </Pressable>
                </View>
              </GlassCard>
            ) : null}

            <GlassCard style={styles.transactionCard} accessible accessibilityRole="summary" accessibilityLabel="Sell transaction actions" accessibilityHint="Open a dedicated page to save a sell transaction.">
              <View style={styles.transactionHeaderRow}>
                <View style={styles.transactionTitleBlock}>
                  <Text style={styles.transactionEyebrow}>Sell lifecycle</Text>
                  <Text style={styles.transactionTitle}>Record sell entry</Text>
                </View>

                <Pressable
                  onPress={() => {
                    setSellFeedback(null);
                    router.push({ pathname: "/sell-entry", params: { symbol: defaultSellSymbol || sellSymbol || "CASH" } });
                  }}
                  style={({ pressed }) => [styles.primaryAction, pressed && !isReducedMotionEnabled ? styles.primaryActionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel="Open sell transaction page"
                  accessibilityHint={Platform.OS === "web" ? undefined : "Opens a dedicated page for entering a sell transaction."}
                  hitSlop={8}
                >
                  <Text style={styles.primaryActionText}>Add sell transaction</Text>
                </Pressable>
              </View>

              <Text style={styles.transactionEmpty}>Sell history is also available in the Audit tab, and new sells open on their own page.</Text>

              {isSellFormVisible ? (
                <View style={styles.formGrid}>
                  <FieldLabel label="Asset symbol" />
                  <View style={styles.symbolRow}>
                    {sellSymbols.map((symbol) => {
                      const selected = symbol === sellSymbol;

                      return (
                        <Pressable
                          key={symbol}
                          onPress={() => {
                            setSellSymbol(symbol);
                            setSellQuantityUnit(getDefaultQuantityUnit(symbol));
                          }}
                          style={({ pressed }) => [
                            styles.symbolPill,
                            selected ? styles.symbolPillSelected : undefined,
                            pressed && !isReducedMotionEnabled ? styles.symbolPillPressed : undefined
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Select ${symbol}`}
                          accessibilityState={{ selected }}
                        >
                          <Text style={[styles.symbolPillText, selected ? styles.symbolPillTextSelected : undefined]}>{symbol}</Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {isSellCashSelected ? (
                    <>
                      <FormField
                        label="Withdraw amount (₫)"
                        value={sellQuantity}
                        onChangeText={(value) => setSellQuantity(formatCurrencyInput(value))}
                        placeholder="0"
                        keyboardType="decimal-pad"
                      />

                      <DateField
                        label="Withdrawal date"
                        value={sellTradeDate}
                        onChangeText={setSellTradeDate}
                      />

                      <View style={styles.guardrailCard}>
                        <Text style={styles.guardrailTitle}>Estimated bank payout</Text>
                        {cashSellPreview ? (
                          <>
                            <Text style={styles.guardrailBody}>
                              Estimated payout: {formatCurrencyNumber(cashSellPreview.payout)} ₫ • Estimated interest: {formatCurrencyNumber(cashSellPreview.interestEarned)} ₫
                            </Text>
                            <Text style={styles.guardrailBody}>
                              {cashSellPreview.earlyWithdrawalPrincipal > 0
                                ? `Early-withdraw rule applied to ${formatCurrencyNumber(cashSellPreview.earlyWithdrawalPrincipal)} ₫ at ${EARLY_WITHDRAWAL_ANNUAL_RATE_PERCENT}%/year.`
                                : "Normal deposit rate applies to this withdrawal amount."}
                            </Text>
                          </>
                        ) : (
                          <Text style={styles.guardrailBody}>Enter a withdrawal amount to preview the payout and estimated interest.</Text>
                        )}
                      </View>
                    </>
                  ) : (
                    <>
                      <QuantityUnitSelector
                        label="Quantity unit"
                        symbol={sellSymbol || "DCDS"}
                        selectedUnit={sellQuantityUnit}
                        onSelect={setSellQuantityUnit}
                        disabled={isActionFeedbackVisible}
                      />

                      <FormField
                        label={`Quantity (${getQuantityUnitLabel(sellSymbol || "DCDS", sellQuantityUnit)})`}
                        value={sellQuantity}
                        onChangeText={setSellQuantity}
                        placeholder="0.0000"
                        keyboardType="decimal-pad"
                      />

                      <FormField
                        label="Proceeds (₫)"
                        value={sellProceeds}
                        onChangeText={(value) => setSellProceeds(formatCurrencyInput(value))}
                        placeholder="0"
                        keyboardType="decimal-pad"
                      />

                      <DateField
                        label="Trade date"
                        value={sellTradeDate}
                        onChangeText={setSellTradeDate}
                      />
                    </>
                  )}

                  <Pressable
                    onPress={() => {
                      void handleSaveSellTransaction();
                    }}
                    style={({ pressed }) => [styles.saveAction, pressed && !isReducedMotionEnabled ? styles.primaryActionPressed : undefined, isActionFeedbackVisible ? styles.saveActionDisabled : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel="Save sell transaction"
                    accessibilityHint={Platform.OS === "web" ? undefined : "Persists this sell entry and updates realized profit or loss."}
                    disabled={isActionFeedbackVisible}
                  >
                    {isActionFeedbackVisible ? <ActivityIndicator color={colors.primaryActionText} size="small" /> : null}
                    <Text style={styles.primaryActionText}>{isActionFeedbackVisible ? "Saving transaction..." : isSellCashSelected ? "Save cash withdrawal" : "Save sell transaction"}</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      resetSellForm();
                      setSellFeedback("Sell entry cleared.");
                    }}
                    style={({ pressed }) => [styles.cancelAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel="Reset sell form"
                    disabled={isActionFeedbackVisible}
                  >
                    <Text style={styles.cancelActionText}>Reset sell form</Text>
                  </Pressable>

                  {sellFeedback ? (
                    <Text style={styles.formFeedback} accessibilityRole="text" accessibilityLiveRegion="polite">
                      {sellFeedback}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </GlassCard>
          </ScrollView>
        </View>
      </View>
    </Screen>
  );
}

function formatRefreshTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Waiting for valid timestamp";
  }

  return `Updated ${date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
}

function formatAssetValueTime(value?: string | null) {
  if (!value) {
    return "Awaiting refresh";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Awaiting refresh";
  }

  const dateLabel = date.toLocaleDateString("vi-VN");
  const hasClockTime = date.getHours() !== 0 || date.getMinutes() !== 0;

  if (!hasClockTime) {
    return dateLabel;
  }

  return `${dateLabel} • ${date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`;
}

function formatCurrencySigned(value: number) {
  const absolute = Math.abs(value);
  const sign = value >= 0 ? "+" : "-";

  return `${sign}${formatCurrencyNumber(absolute)} ₫`;
}

function formatPercentSigned(value: number) {
  const absolute = Math.abs(value);
  const sign = value >= 0 ? "+" : "-";

  return `${sign}${absolute.toFixed(2)}%`;
}

function getAssetSummaryGainLossPercent(summary: { value: number; gainLoss: number }) {
  const estimatedCostBasis = summary.value - summary.gainLoss;

  if (estimatedCostBasis <= 0) {
    return 0;
  }

  return (summary.gainLoss / estimatedCostBasis) * 100;
}

function formatTrendLabel(value: number) {
  if (value > 0) {
    return "Gain";
  }

  if (value < 0) {
    return "Loss";
  }

  return "Flat";
}

function getSyncStatusPresentation(status?: "synced" | "pending" | "syncing" | "success" | "failed") {
  if (!status || status === "synced") {
    return null;
  }

  if (status === "pending") {
    return { label: "Pending sync", tone: "pending" as const };
  }

  if (status === "syncing") {
    return { label: "Syncing", tone: "syncing" as const };
  }

  if (status === "failed") {
    return { label: "Sync failed", tone: "failed" as const };
  }

  return { label: "Synced", tone: "success" as const };
}

function getTransactionSyncBadgeStyle(tone: "pending" | "syncing" | "failed" | "success") {
  if (tone === "failed") {
    return styles.transactionSyncBadgeFailed;
  }

  if (tone === "success") {
    return styles.transactionSyncBadgeSuccess;
  }

  if (tone === "syncing") {
    return styles.transactionSyncBadgeSyncing;
  }

  return styles.transactionSyncBadgePending;
}

function getTransactionSyncBadgeTextStyle(tone: "pending" | "syncing" | "failed" | "success") {
  if (tone === "failed") {
    return styles.transactionSyncBadgeTextFailed;
  }

  if (tone === "success") {
    return styles.transactionSyncBadgeTextSuccess;
  }

  if (tone === "syncing") {
    return styles.transactionSyncBadgeTextSyncing;
  }

  return styles.transactionSyncBadgeTextPending;
}

function getRefreshStatusMessage({
  isRefreshing,
  isDataStale,
  refreshError,
  isReducedMotionEnabled
}: {
  isRefreshing: boolean;
  isDataStale: boolean;
  refreshError: string | null;
  isReducedMotionEnabled: boolean;
}): string | null {
  if (isRefreshing) {
    return isReducedMotionEnabled
      ? "Refreshing values with reduced motion enabled. Last confirmed values stay visible until completion."
      : "Refreshing values. Last confirmed values stay visible until completion.";
  }

  if (refreshError) {
    return "Last confirmed values stay visible while refresh becomes available again.";
  }

  if (isDataStale) {
    return "Showing cached values until the next successful refresh.";
  }

  return null;
}

function useCountUpValue(value: number, isReducedMotionEnabled: boolean, duration = 920) {
  const animatedValue = useRef(new Animated.Value(isReducedMotionEnabled ? value : 0)).current;
  const latestValueRef = useRef(isReducedMotionEnabled ? value : 0);
  const [displayValue, setDisplayValue] = useState(isReducedMotionEnabled ? value : 0);

  useEffect(() => {
    if (isReducedMotionEnabled) {
      animatedValue.stopAnimation();
      latestValueRef.current = value;
      animatedValue.setValue(value);
      setDisplayValue(value);
      return;
    }

    animatedValue.stopAnimation();
    animatedValue.setValue(latestValueRef.current);

    const listenerId = animatedValue.addListener(({ value: nextValue }) => {
      latestValueRef.current = nextValue;
      setDisplayValue(nextValue);
    });

    const delta = Math.abs(value - latestValueRef.current);
    const relativeDelta = Math.min(delta / Math.max(Math.abs(value), 1), 1);
    const nextDuration = Math.round(Math.min(1400, Math.max(duration, duration + relativeDelta * 220)));

    Animated.timing(animatedValue, {
      toValue: value,
      duration: nextDuration,
      easing: Easing.out(Easing.poly(4)),
      useNativeDriver: false
    }).start(({ finished }) => {
      if (finished) {
        latestValueRef.current = value;
        setDisplayValue(value);
      }
    });

    return () => {
      animatedValue.removeListener(listenerId);
    };
  }, [animatedValue, duration, isReducedMotionEnabled, value]);

  return displayValue;
}

function CountUpMoneyText({
  value,
  currency,
  tone = "default",
  variant = "medium",
  isReducedMotionEnabled,
  style
}: {
  value: number;
  currency: (typeof DISPLAY_CURRENCY_OPTIONS)[number];
  tone?: "default" | "gain" | "loss" | "muted" | "primary";
  variant?: "large" | "medium" | "small";
  isReducedMotionEnabled: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const displayValue = useCountUpValue(value, isReducedMotionEnabled);

  return (
    <MoneyText tone={tone} variant={variant} style={style}>
      {formatDisplayCurrencyValue(displayValue, currency, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
    </MoneyText>
  );
}

function AnimatedSection({
  children,
  trigger,
  delayMs = 0,
  durationMs = 520,
  isReducedMotionEnabled
}: {
  children: ReactNode;
  trigger: string | number;
  delayMs?: number;
  durationMs?: number;
  isReducedMotionEnabled: boolean;
}) {
  const progress = useSettleMotion(trigger, isReducedMotionEnabled, {
    delayMs,
    durationMs,
    fromValue: 0
  });

  return <Animated.View style={getSectionRevealStyle(progress)}>{children}</Animated.View>;
}

function AnimatedListItem({
  children,
  index,
  triggerKey,
  isReducedMotionEnabled
}: {
  children: ReactNode;
  index: number;
  triggerKey: string;
  isReducedMotionEnabled: boolean;
}) {
  const progress = useSettleMotion(`${triggerKey}-${index}`, isReducedMotionEnabled, {
    delayMs: Math.min(index * 55, 280),
    durationMs: 440,
    fromValue: 0
  });

  return <Animated.View style={getListRevealStyle(progress)}>{children}</Animated.View>;
}

function SummaryCard({ label, value, numeric = false, accessibilityHint }: { label: string; value: string; numeric?: boolean; accessibilityHint?: string }) {
  return (
    <GlassCard
      style={styles.summaryCard}
      accessible
      accessibilityRole="summary"
      accessibilityLabel={`${label}: ${value}`}
      accessibilityHint={accessibilityHint}
    >
      <Text style={styles.summaryLabel}>{label}</Text>
      {numeric ? (
        <MoneyText variant="medium" style={styles.summaryValue}>
          {value}
        </MoneyText>
      ) : (
        <Text style={styles.summaryCopy}>{value}</Text>
      )}
    </GlassCard>
  );
}

function FieldLabel({ label }: { label: string }) {
  return <Text style={styles.formLabel}>{label}</Text>;
}

function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType: "decimal-pad" | "numbers-and-punctuation" | "default";
}) {
  return (
    <View style={styles.formField}>
      <FieldLabel label={label} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSubtle}
        keyboardType={keyboardType}
        autoCorrect={false}
        autoCapitalize="none"
        style={styles.formInput}
      />
    </View>
  );
}

function DateField({
  label,
  value,
  onChangeText
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
}) {
  return (
    <View style={styles.formField}>
      <FieldLabel label={label} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="YYYY-MM-DD"
        placeholderTextColor={colors.textSubtle}
        keyboardType={Platform.OS === "web" ? "default" : "numbers-and-punctuation"}
        autoCorrect={false}
        autoCapitalize="none"
        style={styles.formInput}
        {...(Platform.OS === "web" ? ({ type: "date" } as any) : {})}
      />
    </View>
  );
}

function AssetTab({
  label,
  selected,
  onPress,
  onLayout,
  disablePressMotion = false
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  onLayout?: (x: number, width: number) => void;
  disablePressMotion?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      onLayout={(event) => onLayout?.(event.nativeEvent.layout.x, event.nativeEvent.layout.width)}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      accessibilityHint={Platform.OS === "web" ? undefined : "Changes the asset-class summary shown below the tab strip."}
      hitSlop={8}
      style={() => [styles.assetTab, selected && styles.assetTabSelected]}
    >
      <Text style={[styles.assetTabText, selected && styles.assetTabTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function getTodayDateIso() {
  return new Date().toISOString().slice(0, 10);
}

function getAssetBreakdownKey(symbol: string) {
  if (symbol === "CASH") {
    return "cash" as const;
  }

  if (symbol === "VN100") {
    return "etfs" as const;
  }

  if (symbol === "GOLD") {
    return "gold" as const;
  }

  return "funds" as const;
}

function formatAuditTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown time";
  }

  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function formatAuditDeltaSummary(record: { deltas: { portfolioValue: number; shares: number; costBasis: number; marketValue: number; proceeds: number; realizedGainLoss: number } }) {
  const segments = [
    `Portfolio ${formatCurrencySigned(record.deltas.portfolioValue)}`,
    `Units ${formatSignedQuantity(record.deltas.shares)}`,
    `Cost basis ${formatCurrencySigned(record.deltas.costBasis)}`,
    `Market value ${formatCurrencySigned(record.deltas.marketValue)}`
  ];

  if (record.deltas.proceeds !== 0) {
    segments.push(`Proceeds ${formatCurrencySigned(record.deltas.proceeds)}`);
  }

  if (record.deltas.realizedGainLoss !== 0) {
    segments.push(`Realized ${formatCurrencySigned(record.deltas.realizedGainLoss)}`);
  }

  return segments.join(" • ");
}

function formatPositionSnapshot(snapshot: { shares: number; costBasis: number; price: number; marketValue: number; allocation: number } | null) {
  if (!snapshot) {
    return "No position snapshot available.";
  }

  return `Units ${snapshot.shares.toFixed(4)} • Basis ${formatCurrencyValue(snapshot.costBasis)} • Price ${formatCurrencyValue(snapshot.price)} • Value ${formatCurrencyValue(snapshot.marketValue)} • Allocation ${snapshot.allocation.toFixed(2)}%`;
}

function formatSignedQuantity(value: number) {
  const absolute = Math.abs(value);
  const sign = value >= 0 ? "+" : "-";

  return `${sign}${absolute.toFixed(4)}`;
}

function formatCurrencyValue(value: number, options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }) {
  return `${formatCurrencyNumber(value, options)} ₫`;
}

function formatCurrencyNumber(value: number, options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }) {
  return value.toLocaleString("vi-VN", {
    minimumFractionDigits: options?.minimumFractionDigits ?? 0,
    maximumFractionDigits: options?.maximumFractionDigits ?? 0
  });
}

function estimateCashDepositProjection({
  principal,
  annualInterestRate,
  termMonths
}: {
  principal: number;
  annualInterestRate: number;
  termMonths: number;
}) {
  const estimatedProfit = principal * (annualInterestRate / 100) * (termMonths / 12);

  return {
    estimatedProfit,
    maturityValue: principal + estimatedProfit
  };
}

function parseCurrencyInput(value: string) {
  const sanitized = value.replace(/[^\d.]/g, "");

  if (!sanitized) {
    return 0;
  }

  const [wholePart = "0", fractionalPart] = sanitized.split(".");
  const normalized = fractionalPart !== undefined
    ? `${wholePart}.${fractionalPart.slice(0, 2)}`
    : wholePart;
  const parsed = Number(normalized);

  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCurrencyInput(value: string | number) {
  const normalizedValue = typeof value === "number"
    ? value.toFixed(2).replace(/\.00$/, "")
    : value;
  const sanitized = normalizedValue.replace(/[^\d.]/g, "");

  if (!sanitized) {
    return "";
  }

  const [wholePartRaw = "0", fractionalPart] = sanitized.split(".");
  const wholePart = wholePartRaw.replace(/^0+(?=\d)/, "") || "0";
  const formattedWholePart = wholePart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  return fractionalPart !== undefined
    ? `${formattedWholePart}.${fractionalPart.slice(0, 2)}`
    : formattedWholePart;
}

function formatDisplayDate(value: string) {
  const [year, month, day] = value.split("-");

  if (!year || !month || !day) {
    return value;
  }

  return `${day}/${month}/${year}`;
}

function getDaysUntilDate(value: string) {
  const target = new Date(`${value}T00:00:00.000Z`).getTime();
  const today = new Date(`${getTodayDateIso()}T00:00:00.000Z`).getTime();

  return Math.floor((target - today) / (24 * 60 * 60 * 1000));
}

function getCycleStartDate(maturityDate: string, termMonths: number) {
  const date = new Date(`${maturityDate}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime())) {
    return maturityDate;
  }

  date.setUTCMonth(date.getUTCMonth() - Math.max(0, Math.floor(termMonths)));
  return date.toISOString().slice(0, 10);
}

function isRefreshBlockedMessage(message: string) {
  const normalizedMessage = message.toLowerCase();

  return normalizedMessage.includes("blocked") || normalizedMessage.includes("authenticate");
}

function useSettleMotion(
  trigger: number | string,
  isReducedMotionEnabled: boolean,
  options?: {
    delayMs?: number;
    durationMs?: number;
    fromValue?: number;
  }
) {
  const isFocused = useIsFocused();
  const progress = useMemo(() => new Animated.Value(1), []);
  const delayMs = options?.delayMs ?? 0;
  const durationMs = options?.durationMs ?? 420;
  const fromValue = options?.fromValue ?? 0;

  useEffect(() => {
    if (!isFocused) {
      return;
    }

    if (isReducedMotionEnabled) {
      progress.setValue(1);
      return;
    }

    progress.stopAnimation();
    progress.setValue(fromValue);
    Animated.timing(progress, {
      toValue: 1,
      duration: durationMs,
      delay: delayMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web"
    }).start();

    return () => {
      progress.stopAnimation();
    };
  }, [delayMs, durationMs, fromValue, trigger, isFocused, isReducedMotionEnabled, progress]);

  return progress;
}

function getSectionRevealStyle(progress: Animated.Value) {
  return {
    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }),
    transform: [
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) }
    ]
  };
}

function getListRevealStyle(progress: Animated.Value) {
  return {
    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }),
    transform: [
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.99, 1] }) }
    ]
  };
}

function getContextTransitionStyle(progress: Animated.Value) {
  return {
    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }),
    transform: [
      { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.99, 1] }) }
    ]
  };
}

function getChartRevealStyle(progress: Animated.Value) {
  return {
    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }),
    transform: [
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.99, 1] }) }
    ]
  };
}

type AllocationSegment = {
  key: "funds" | "gold" | "etfs" | "cash";
  label: string;
  allocation: number;
  startAngle: number;
  endAngle: number;
  color: string;
  isSelected: boolean;
};

function createAllocationSegments(
  summaries: Array<{ key: "all" | "funds" | "gold" | "etfs" | "cash"; label: string; allocation: number }>,
  selectedKey: "all" | "funds" | "gold" | "etfs" | "cash"
): AllocationSegment[] {
  const colorByKey: Record<"funds" | "gold" | "etfs" | "cash", string> = {
    funds: "#67D4FF",
    gold: "#F2D46B",
    etfs: "#C8FF2E",
    cash: "#F99A4A"
  };

  const baseSummaries = summaries.filter((summary): summary is { key: "funds" | "gold" | "etfs" | "cash"; label: string; allocation: number } => summary.key !== "all");
  let runningAngle = -90;

  return baseSummaries.map((summary) => {
    const sweep = (summary.allocation / 100) * 360;
    const segment: AllocationSegment = {
      key: summary.key,
      label: summary.label,
      allocation: summary.allocation,
      startAngle: runningAngle,
      endAngle: runningAngle + sweep,
      color: colorByKey[summary.key],
      isSelected: selectedKey === summary.key
    };

    runningAngle += sweep;

    return segment;
  });
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const radians = (Math.PI / 180) * angleDeg;

  return {
    x: cx + radius * Math.cos(radians),
    y: cy + radius * Math.sin(radians)
  };
}

function describePieWedgePath(cx: number, cy: number, radius: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, radius, startAngle);
  const end = polarToCartesian(cx, cy, radius, endAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;

  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

const styles = StyleSheet.create({
  rootGrid: {
    flex: 1
  },
  primaryColumn: {
    flex: 1,
    maxWidth: 840,
    alignSelf: "center",
    width: "100%"
  },
  primaryColumnExpanded: {
    maxWidth: 1100
  },
  content: {
    paddingBottom: spacing.xxl,
    gap: spacing.lg
  },
  pageHeader: {
    marginBottom: spacing.lg
  },
  pageEyebrow: {
    color: colors.primaryAction,
    marginBottom: spacing.xs,
    ...typography.eyebrow
  },
  pageTitle: {
    color: colors.text,
    marginBottom: spacing.xs,
    ...typography.title
  },
  pageSubtitle: {
    color: colors.textMuted,
    maxWidth: 520,
    ...typography.body
  },
  heroCard: {
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceElevated
  },
  heroLabel: {
    color: colors.textMuted,
    ...typography.eyebrow
  },
  heroHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
    gap: spacing.md
  },
  currencyTrigger: {
    minHeight: touchTargets.minimum,
    minWidth: touchTargets.minimum,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primaryAction,
    backgroundColor: "rgba(103, 212, 255, 0.12)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.md
  },
  currencyTriggerText: {
    color: colors.primaryAction,
    ...typography.label
  },
  currencyModalOptionsRow: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap"
  },
  currencySelectorOption: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center"
  },
  currencySelectorOptionUnselected: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.divider
  },
  currencySelectorOptionSelected: {
    backgroundColor: "rgba(103, 212, 255, 0.16)",
    borderColor: colors.primaryAction
  },
  currencySelectorOptionPressed: {
    transform: [{ scale: 0.98 }]
  },
  currencySelectorOptionText: {
    color: colors.textMuted,
    ...typography.label
  },
  currencySelectorOptionTextSelected: {
    color: colors.primaryAction,
    ...typography.label
  },
  heroValue: {
    color: colors.text,
    ...typography.valueLarge
  },
  heroValueCurrency: {
    color: colors.textMuted,
    ...typography.valueMedium
  },
  heroPerformanceRow: {
    marginTop: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xl,
    flexWrap: "wrap"
  },
  heroPerformanceValue: {
    ...typography.valueMedium
  },
  heroPerformanceBadge: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    marginLeft: spacing.xs,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    borderWidth: 1
  },
  heroPerformanceBadgeGain: {
    backgroundColor: "rgba(124, 255, 138, 0.12)",
    borderColor: colors.gain
  },
  heroPerformanceBadgeLoss: {
    backgroundColor: "rgba(255, 107, 122, 0.12)",
    borderColor: colors.loss
  },
  heroPerformanceArrow: {
    ...typography.label
  },
  heroPerformanceArrowGain: {
    color: colors.gainText
  },
  heroPerformanceArrowLoss: {
    color: colors.lossText
  },
  heroDivider: {
    marginTop: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider
  },
  investedList: {
    marginTop: spacing.md,
    gap: spacing.sm
  },
  investedRow: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.divider,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md
  },
  investedLabelWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flexShrink: 1
  },
  investedDot: {
    width: 14,
    height: 14,
    borderRadius: radius.pill
  },
  investedLabel: {
    color: colors.textMuted,
    ...typography.label
  },
  investedAmount: {
    color: colors.text,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "800",
    ...typography.numeric
  },
  investedAmountCurrency: {
    color: colors.textMuted,
    ...typography.label
  },
  transitionStatus: {
    marginTop: spacing.sm,
    color: colors.text,
    ...typography.body
  },
  pricingStatus: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    ...typography.body
  },
  refreshRow: {
    marginTop: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    flexWrap: "wrap"
  },
  refreshMeta: {
    color: colors.textMuted,
    ...typography.valueSmall
  },
  refreshAction: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.primaryAction,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.xs
  },
  refreshActionPressed: {
    transform: [{ scale: 0.98 }]
  },
  refreshActionDisabled: {
    opacity: 0.8
  },
  refreshActionText: {
    color: colors.primaryActionText,
    ...typography.label
  },
  refreshActionGlyph: {
    color: colors.primaryActionText,
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 18
  },
  retryHint: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    ...typography.body
  },
  refreshDialogOverlay: {
    flex: 1,
    backgroundColor: "rgba(7, 10, 18, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl
  },
  guardrailCard: {
    marginTop: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.lossText,
    backgroundColor: colors.surfaceElevated,
    padding: spacing.md,
    gap: spacing.sm
  },
  guardrailModalCard: {
    width: "100%",
    maxWidth: 520,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.primaryAction,
    backgroundColor: "rgba(12, 20, 39, 0.98)",
    padding: spacing.lg,
    gap: spacing.md,
    alignSelf: "center"
  },
  guardrailTitle: {
    color: colors.text,
    ...typography.section
  },
  guardrailBody: {
    color: colors.textMuted,
    ...typography.body
  },
  currencyValidationMessage: {
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...typography.body
  },
  currencyValidationMessageSuccess: {
    color: colors.text,
    backgroundColor: "rgba(124, 255, 138, 0.12)",
    borderColor: "rgba(124, 255, 138, 0.35)"
  },
  currencyValidationMessageError: {
    color: colors.text,
    backgroundColor: "rgba(255, 107, 122, 0.16)",
    borderColor: "rgba(255, 107, 122, 0.42)"
  },
  guardrailActions: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap",
    marginTop: spacing.xs
  },
  guardrailConfirmAction: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center"
  },
  guardrailConfirmActionDisabled: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.divider,
    opacity: 0.75
  },
  guardrailCancelAction: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center"
  },
  guardrailConfirmText: {
    color: colors.primaryActionText,
    ...typography.label
  },
  guardrailCancelText: {
    color: colors.text,
    ...typography.label
  },
  assetTabsCard: {
    padding: spacing.sm
  },
  assetTabsScroll: {
    marginBottom: spacing.sm
  },
  assetTabsRow: {
    flexDirection: "row",
    gap: spacing.xs,
    paddingRight: spacing.xs
  },
  assetSummarySwipeArea: {
    overflow: "hidden"
  },
  assetTab: {
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.divider,
    alignItems: "center",
    justifyContent: "center"
  },
  assetTabSelected: {
    backgroundColor: colors.primaryAction,
    borderColor: colors.primaryAction
  },
  assetTabPressed: {
    transform: [{ scale: 0.98 }]
  },
  assetTabText: {
    color: colors.textMuted,
    ...typography.label
  },
  assetTabTextSelected: {
    color: colors.primaryActionText
  },
  cashMaturityNoticeCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.primaryAction
  },
  cashMaturityNoticeTitle: {
    color: colors.text,
    marginBottom: spacing.xs,
    ...typography.label
  },
  cashMaturityNoticeBody: {
    color: colors.textMuted,
    ...typography.body
  },
  assetSelectedBlock: {
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceElevated,
    padding: spacing.lg,
    gap: spacing.md
  },
  assetSelectedLabel: {
    color: colors.textMuted,
    ...typography.eyebrow
  },
  assetSelectedHint: {
    color: colors.textMuted,
    marginTop: spacing.xs,
    ...typography.caption
  },
  assetSelectedMetrics: {
    gap: spacing.md
  },
  assetMetric: {
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
    gap: spacing.xs
  },
  assetMetricLabel: {
    color: colors.textMuted,
    marginBottom: spacing.xs,
    ...typography.caption
  },
  assetMetricTimestamp: {
    color: colors.textMuted,
    marginTop: spacing.xs,
    ...typography.caption
  },
  assetMetricValue: {
    color: colors.text,
    flexShrink: 1,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
    ...typography.numeric
  },
  assetMetricValueCompact: {
    flexShrink: 1,
    ...typography.valueMedium
  },
  assetMetricCurrency: {
    color: colors.textMuted,
    ...typography.valueSmall
  },
  assetMetricTrendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flexWrap: "wrap"
  },
  assetMetricTrendUp: {
    color: colors.gainText,
    ...typography.valueMedium
  },
  assetMetricTrendDown: {
    color: colors.lossText,
    ...typography.valueMedium
  },
  assetMetricPercentBadge: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  assetMetricPercentBadgeGain: {
    backgroundColor: colors.gainSurface,
    borderColor: colors.gain
  },
  assetMetricPercentBadgeLoss: {
    backgroundColor: "rgba(255, 107, 122, 0.12)",
    borderColor: colors.loss
  },
  assetMetricPercentText: {
    fontWeight: "800"
  },
  cashSummaryInline: {
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.divider
  },
  cashSummaryLabel: {
    color: colors.textMuted,
    marginBottom: spacing.xs,
    ...typography.caption
  },
  cashSummaryInlineAction: {
    alignSelf: "flex-start"
  },
  cashSummaryInlineValue: {
    color: colors.text,
    ...typography.body
  },
  cashScheduleList: {
    gap: spacing.sm
  },
  cashScheduleCard: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md
  },
  cashScheduleCardActionable: {
    borderColor: colors.primaryAction
  },
  cashScheduleCardSelected: {
    borderColor: colors.gainText,
    backgroundColor: colors.gainSurface
  },
  cashScheduleItem: {
    color: colors.text,
    ...typography.body
  },
  cashScheduleMeta: {
    color: colors.textMuted,
    marginTop: spacing.xs,
    ...typography.caption
  },
  cashActionRow: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap",
    marginTop: spacing.sm
  },
  cashDecisionButton: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center"
  },
  cashDecisionButtonSelected: {
    borderColor: colors.gainText,
    backgroundColor: colors.gainSurface
  },
  cashDecisionButtonText: {
    color: colors.text,
    ...typography.label
  },
  cashDecisionButtonTextSelected: {
    color: colors.gainText,
    ...typography.label
  },
  cashDecisionHint: {
    color: colors.textMuted,
    marginTop: spacing.sm,
    ...typography.body
  },
  summaryRow: {
    flexDirection: "row",
    gap: spacing.md
  },
  summaryRowTablet: {
    flexWrap: "wrap"
  },
  summaryCard: {
    flex: 1,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted
  },
  summaryLabel: {
    color: colors.textMuted,
    marginBottom: spacing.xs,
    ...typography.label
  },
  summaryValue: {
    color: colors.text,
    ...typography.valueMedium
  },
  summaryCopy: {
    color: colors.text,
    ...typography.section
  },
  syncWarningCard: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.lossText,
    gap: spacing.sm
  },
  syncWarningHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap"
  },
  syncWarningTitle: {
    color: colors.text,
    ...typography.section
  },
  syncWarningBadge: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.lossText
  },
  syncWarningBadgeText: {
    color: colors.background,
    ...typography.label
  },
  syncWarningBody: {
    color: colors.textMuted,
    ...typography.body
  },
  actionProgressBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primaryAction,
    backgroundColor: colors.surfaceElevated
  },
  actionProgressText: {
    flex: 1,
    color: colors.text,
    ...typography.body
  },
  recoveryRetryAction: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.sm
  },
  recoveryRetryActionDisabled: {
    opacity: 0.6
  },
  recoveryRetryActionText: {
    color: colors.primaryActionText,
    ...typography.label
  },
  primaryAction: {
    borderRadius: radius.md,
    backgroundColor: colors.primaryAction,
    alignItems: "center",
    justifyContent: "center",
    minHeight: touchTargets.comfortable,
    paddingHorizontal: spacing.xl,
    marginTop: spacing.xs,
    flexDirection: "row",
    gap: spacing.sm
  },
  saveAction: {
    borderRadius: radius.md,
    backgroundColor: colors.primaryAction,
    alignItems: "center",
    justifyContent: "center",
    minHeight: touchTargets.comfortable,
    paddingHorizontal: spacing.xl,
    marginTop: spacing.sm,
    flexDirection: "row",
    gap: spacing.sm
  },
  saveActionDisabled: {
    opacity: 0.85
  },
  cancelAction: {
    marginTop: spacing.xs,
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    alignItems: "center",
    justifyContent: "center"
  },
  cancelActionText: {
    color: colors.textMuted,
    ...typography.label
  },
  primaryActionPressed: {
    transform: [{ scale: 0.99 }]
  },
  primaryActionText: {
    color: colors.primaryActionText,
    ...typography.section
  },
  transactionCard: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceElevated,
    gap: spacing.md
  },
  transactionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    flexWrap: "wrap"
  },
  transactionTitleBlock: {
    gap: spacing.xs
  },
  transactionEyebrow: {
    color: colors.textMuted,
    ...typography.eyebrow
  },
  transactionTitle: {
    color: colors.text,
    ...typography.section
  },
  transactionRowHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap"
  },
  transactionList: {
    gap: spacing.sm
  },
  transactionEmpty: {
    color: colors.textMuted,
    ...typography.body
  },
  transactionRow: {
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm
  },
  transactionRowMeta: {
    gap: spacing.xs
  },
  transactionRowTitle: {
    color: colors.text,
    ...typography.label
  },
  transactionSyncBadge: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  transactionSyncBadgePending: {
    backgroundColor: colors.chartGlow,
    borderColor: colors.primaryAction
  },
  transactionSyncBadgeSyncing: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.textSubtle
  },
  transactionSyncBadgeSuccess: {
    backgroundColor: "rgba(124, 255, 138, 0.16)",
    borderColor: colors.gain
  },
  transactionSyncBadgeFailed: {
    backgroundColor: "rgba(255, 107, 122, 0.16)",
    borderColor: colors.loss
  },
  transactionSyncBadgeText: {
    ...typography.label
  },
  transactionSyncBadgeTextPending: {
    color: colors.text
  },
  transactionSyncBadgeTextSyncing: {
    color: colors.textMuted
  },
  transactionSyncBadgeTextSuccess: {
    color: colors.gainText
  },
  transactionSyncBadgeTextFailed: {
    color: colors.lossText
  },
  transactionRowDetail: {
    color: colors.textMuted,
    ...typography.body
  },
  transactionRowActions: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap"
  },
  inlineAction: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primaryAction,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center"
  },
  inlineActionText: {
    color: colors.primaryAction,
    ...typography.label
  },
  inlineDangerAction: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.lossText,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center"
  },
  inlineDangerActionText: {
    color: colors.lossText,
    ...typography.label
  },
  inlineActionPressed: {
    transform: [{ scale: 0.98 }]
  },
  auditSection: {
    gap: spacing.xs,
    paddingTop: spacing.xs
  },
  auditTitle: {
    color: colors.text,
    ...typography.label
  },
  auditIntro: {
    color: colors.textMuted,
    ...typography.body
  },
  auditHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
    flexWrap: "wrap"
  },
  auditOperationBadge: {
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.chartGlow,
    alignItems: "center",
    justifyContent: "center"
  },
  auditOperationBadgeText: {
    color: colors.text,
    ...typography.label
  },
  auditTimestamp: {
    color: colors.textMuted,
    ...typography.valueSmall
  },
  auditRow: {
    gap: spacing.sm,
    borderLeftWidth: 2,
    borderLeftColor: colors.divider,
    paddingLeft: spacing.sm,
    paddingVertical: spacing.xs
  },
  auditRowTitle: {
    color: colors.text,
    ...typography.label
  },
  auditRowDetail: {
    color: colors.textMuted,
    ...typography.body
  },
  auditSnapshotStack: {
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  auditSnapshotBlock: {
    gap: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md
  },
  auditSnapshotLabel: {
    color: colors.textMuted,
    ...typography.label
  },
  auditSnapshotValue: {
    color: colors.text,
    ...typography.body
  },
  formGrid: {
    gap: spacing.sm
  },
  formField: {
    gap: spacing.xs
  },
  formLabel: {
    color: colors.textMuted,
    ...typography.label
  },
  formInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    color: colors.text,
    minHeight: touchTargets.comfortable,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...typography.body
  },
  symbolRow: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap"
  },
  symbolPill: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
    alignItems: "center"
  },
  symbolPillSelected: {
    backgroundColor: colors.primaryAction,
    borderColor: colors.primaryAction
  },
  symbolPillPressed: {
    transform: [{ scale: 0.98 }]
  },
  symbolPillText: {
    color: colors.text,
    ...typography.label
  },
  symbolPillTextSelected: {
    color: colors.primaryActionText
  },
  formFeedback: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    ...typography.body
  },
  motionFallbackNote: {
    color: colors.textMuted,
    ...typography.body
  },
  chartTitle: {
    color: colors.text,
    marginBottom: spacing.md,
    ...typography.section
  },
  pieLayout: {
    gap: spacing.lg
  },
  pieWrap: {
    alignSelf: "center",
    width: 220,
    height: 220,
    justifyContent: "center",
    alignItems: "center"
  },
  pieCenterLabel: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center"
  },
  pieCenterNoPointerEvents: {
    pointerEvents: "none"
  },
  pieCenterTitle: {
    color: colors.textMuted,
    ...typography.label
  },
  pieCenterValue: {
    color: colors.text,
    ...typography.section
  },
  pieCenterPercent: {
    color: colors.primaryAction,
    ...typography.valueSmall
  },
  legendList: {
    gap: spacing.sm
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    minHeight: touchTargets.minimum,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted
  },
  legendRowSelected: {
    borderColor: colors.primaryAction,
    backgroundColor: colors.surfaceElevated
  },
  legendRowPressed: {
    transform: [{ scale: 0.99 }]
  },
  legendMainRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flex: 1
  },
  legendSwatch: {
    width: 12,
    height: 12,
    borderRadius: radius.pill
  },
  legendLabel: {
    color: colors.text,
    ...typography.label
  },
  legendSelectedCue: {
    color: colors.primaryAction,
    ...typography.label
  },
  legendSelectedPlaceholder: {
    color: colors.textSubtle,
    ...typography.label
  },
  legendValue: {
    color: colors.textMuted,
    ...typography.valueSmall
  }
});