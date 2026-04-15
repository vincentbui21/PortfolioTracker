import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "expo-router";

import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { DashboardSkeleton } from "@/src/components/loading-states";
import { MoneyText } from "@/src/components/money-text";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";
import { ActivityIndicator, Animated, Easing, Platform, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput, TextStyle, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { breakpoints } from "@/src/theme/design-tokens";
import { useReducedMotion } from "@/src/hooks/use-reduced-motion";

type GuardedConfirmationState = {
  action: "edit" | "delete" | "notification-permission";
  transactionId?: string;
  requestedPermission?: "unknown" | "granted" | "denied";
  riskMessage: string;
  guidance: string;
};

export default function DashboardScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const holdings = usePortfolioStore((state) => state.holdings);
  const portfolioName = usePortfolioStore((state) => state.portfolioName);
  const totalValue = usePortfolioStore((state) => state.totalValue);
  const unrealizedGainLoss = usePortfolioStore((state) => state.unrealizedGainLoss);
  const unrealizedGainLossPercent = usePortfolioStore((state) => state.unrealizedGainLossPercent);
  const combinedGainLoss = usePortfolioStore((state) => state.combinedGainLoss);
  const combinedGainLossPercent = usePortfolioStore((state) => state.combinedGainLossPercent);
  const dayChange = usePortfolioStore((state) => state.dayChange);
  const dayChangePercent = usePortfolioStore((state) => state.dayChangePercent);
  const holdingsCount = usePortfolioStore((state) => state.holdings.length);
  const isLoading = usePortfolioStore((state) => state.isLoading);
  const isRefreshing = usePortfolioStore((state) => state.isRefreshing);
  const isLocalActionPending = usePortfolioStore((state) => state.isLocalActionPending);
  const isOffline = usePortfolioStore((state) => state.isOffline);
  const isSyncDispatching = usePortfolioStore((state) => state.isSyncDispatching);
  const authSession = usePortfolioStore((state) => state.authSession);
  const sessionGuardMessage = usePortfolioStore((state) => state.sessionGuardMessage);
  const isDataStale = usePortfolioStore((state) => state.isDataStale);
  const pendingSyncCount = usePortfolioStore((state) => state.pendingSyncCount);
  const refreshError = usePortfolioStore((state) => state.refreshError);
  const pricingStatusMessage = usePortfolioStore((state) => state.pricingStatusMessage);
  const lastUpdatedAt = usePortfolioStore((state) => state.lastUpdatedAt);
  const refreshPortfolio = usePortfolioStore((state) => state.refreshPortfolio);
  const startAuthenticatedSession = usePortfolioStore((state) => state.startAuthenticatedSession);
  const endAuthenticatedSession = usePortfolioStore((state) => state.endAuthenticatedSession);
  const restoreAccountSyncArtifacts = usePortfolioStore((state) => state.restoreAccountSyncArtifacts);
  const addBuyTransaction = usePortfolioStore((state) => state.addBuyTransaction);
  const addSellTransaction = usePortfolioStore((state) => state.addSellTransaction);
  const editTransaction = usePortfolioStore((state) => state.editTransaction);
  const deleteTransaction = usePortfolioStore((state) => state.deleteTransaction);
  const retryFailedQueueDispatch = usePortfolioStore((state) => state.retryFailedQueueDispatch);
  const transactions = usePortfolioStore((state) => state.transactions);
  const sellTransactions = usePortfolioStore((state) => state.sellTransactions);
  const guardedOfflineQueue = usePortfolioStore((state) => state.guardedOfflineQueue);
  const auditRecords = usePortfolioStore((state) => state.auditRecords);
  const realizedGainLoss = usePortfolioStore((state) => state.realizedGainLoss);
  const realizedGainLossPercent = usePortfolioStore((state) => state.realizedGainLossPercent);
  const selectedAssetClass = usePortfolioStore((state) => state.selectedAssetClass);
  const setSelectedAssetClass = usePortfolioStore((state) => state.setSelectedAssetClass);
  const assetClassSummaries = usePortfolioStore((state) => state.assetClassSummaries);
  const notificationPreferences = usePortfolioStore((state) => state.notificationPreferences);
  const criticalSyncNotifications = usePortfolioStore((state) => state.criticalSyncNotifications);
  const setNotificationPermission = usePortfolioStore((state) => state.setNotificationPermission);
  const setNotificationPreferenceEnabled = usePortfolioStore((state) => state.setNotificationPreferenceEnabled);
  const setNotificationChannelEnabled = usePortfolioStore((state) => state.setNotificationChannelEnabled);
  const isReducedMotionEnabled = useReducedMotion();
  const isTablet = width >= breakpoints.tablet;
  const isExpanded = width >= breakpoints.expanded;
  const selectedAssetClassSummary = assetClassSummaries.find((summary) => summary.key === selectedAssetClass) ?? assetClassSummaries[0];
  const allocationSegments = useMemo(() => createAllocationSegments(assetClassSummaries, selectedAssetClass), [assetClassSummaries, selectedAssetClass]);
  const totalValueMotion = useSettleMotion(totalValue, isReducedMotionEnabled);
  const unrealizedMotion = useSettleMotion(unrealizedGainLoss, isReducedMotionEnabled);
  const realizedMotion = useSettleMotion(realizedGainLoss, isReducedMotionEnabled);
  const combinedMotion = useSettleMotion(combinedGainLoss, isReducedMotionEnabled);
  const assetContextMotion = useSettleMotion(selectedAssetClass, isReducedMotionEnabled);
  const chartRevealMotion = useSettleMotion(`${selectedAssetClass}-${allocationSegments.length}`, isReducedMotionEnabled);
  const transactionListMotionTrigger = useMemo(
    () => transactions.map((transaction) => `${transaction.id}:${transaction.syncStatus ?? "synced"}`).join("|"),
    [transactions]
  );
  const sellTransactionListMotionTrigger = useMemo(
    () => sellTransactions.map((transaction) => `${transaction.id}:${transaction.syncStatus ?? "synced"}`).join("|"),
    [sellTransactions]
  );
  const auditListMotionTrigger = useMemo(
    () => auditRecords.map((record) => `${record.id}:${record.timestamp}`).join("|"),
    [auditRecords]
  );
  const queuedGuardedEntries = useMemo(
    () => guardedOfflineQueue
      .filter((entry) => entry.status !== "success")
      .sort((left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()),
    [guardedOfflineQueue]
  );
  const latestCriticalSyncNotifications = useMemo(
    () => criticalSyncNotifications.slice(0, 3),
    [criticalSyncNotifications]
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
  const refreshStatusMessage = getRefreshStatusMessage({
    isRefreshing,
    isDataStale,
    refreshError,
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
  const buySymbols = holdings.filter((holding) => holding.symbol !== "CASH").map((holding) => holding.symbol);
  const defaultBuySymbol = buySymbols[0] ?? "";
  const [isTransactionFormVisible, setIsTransactionFormVisible] = useState(false);
  const [buySymbol, setBuySymbol] = useState(defaultBuySymbol);
  const [buyQuantity, setBuyQuantity] = useState("");
  const [buyInvestedAmount, setBuyInvestedAmount] = useState("");
  const [buyTradeDate, setBuyTradeDate] = useState(getTodayDateIso());
  const [buyAcquisitionFees, setBuyAcquisitionFees] = useState("0.00");
  const [buyFeedback, setBuyFeedback] = useState<string | null>(null);
  const [editingTransactionId, setEditingTransactionId] = useState<string | null>(null);
  const sellSymbols = holdings.filter((holding) => holding.symbol !== "CASH" && holding.shares > 0).map((holding) => holding.symbol);
  const defaultSellSymbol = sellSymbols[0] ?? "";
  const [isSellFormVisible, setIsSellFormVisible] = useState(false);
  const [sellSymbol, setSellSymbol] = useState(defaultSellSymbol);
  const [sellQuantity, setSellQuantity] = useState("");
  const [sellProceeds, setSellProceeds] = useState("");
  const [sellTradeDate, setSellTradeDate] = useState(getTodayDateIso());
  const [sellFeedback, setSellFeedback] = useState<string | null>(null);
  const [recoveryFeedback, setRecoveryFeedback] = useState<string | null>(null);
  const [notificationFeedback, setNotificationFeedback] = useState<string | null>(null);
  const [authFeedback, setAuthFeedback] = useState<string | null>(null);
  const [sessionAccountId, setSessionAccountId] = useState("primary-account");
  const [sessionToken, setSessionToken] = useState("demo-session-token");
  const [guardedConfirmation, setGuardedConfirmation] = useState<GuardedConfirmationState | null>(null);

  useEffect(() => {
    if (buySymbols.length > 0 && !buySymbols.includes(buySymbol)) {
      setBuySymbol(buySymbols[0]);
    }
  }, [buySymbols, buySymbol]);

  useEffect(() => {
    if (sellSymbols.length > 0 && !sellSymbols.includes(sellSymbol)) {
      setSellSymbol(sellSymbols[0]);
    }
  }, [sellSymbols, sellSymbol]);

  function resetTransactionForm() {
    setBuyQuantity("");
    setBuyInvestedAmount("");
    setBuyAcquisitionFees("0.00");
    setBuyTradeDate(getTodayDateIso());
    setEditingTransactionId(null);
  }

  function resetSellForm() {
    setSellQuantity("");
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
    setBuyQuantity(transaction.quantity.toFixed(4));
    setBuyInvestedAmount(transaction.investedAmount.toFixed(2));
    setBuyTradeDate(transaction.tradeDate);
    setBuyAcquisitionFees(transaction.acquisitionFees.toFixed(2));
    setBuyFeedback("Editing existing transaction. Save to apply changes.");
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

  async function handleSaveSellTransaction() {
    const quantity = Number(sellQuantity);
    const proceeds = Number(sellProceeds);

    if (!sellSymbol) {
      setSellFeedback("Choose an asset before saving.");
      return;
    }

    if (!sellQuantity || !sellProceeds || !sellTradeDate) {
      setSellFeedback("Complete quantity, proceeds, and date.");
      return;
    }

    const result = await addSellTransaction({
      symbol: sellSymbol,
      quantity,
      proceeds,
      tradeDate: sellTradeDate
    });

    if (!result.success) {
      setSellFeedback(result.error);
      return;
    }

    setSellFeedback(result.message);
    resetSellForm();
    setIsSellFormVisible(false);
  }

  async function handleSaveBuyTransaction() {
    const quantity = Number(buyQuantity);
    const investedAmount = Number(buyInvestedAmount);
    const acquisitionFees = Number(buyAcquisitionFees);

    if (!buySymbol) {
      setBuyFeedback("Choose an asset before saving.");
      return;
    }

    if (!buyQuantity || !buyInvestedAmount || !buyTradeDate || !buyAcquisitionFees) {
      setBuyFeedback("Complete quantity, invested amount, date, and acquisition fees.");
      return;
    }

    const result = editingTransactionId
      ? await editTransaction({
          transactionId: editingTransactionId,
          quantity,
          investedAmount,
          tradeDate: buyTradeDate,
          acquisitionFees,
          offlineGuardAcknowledged: false
        })
      : await addBuyTransaction({
          symbol: buySymbol,
          quantity,
          investedAmount,
          tradeDate: buyTradeDate,
          acquisitionFees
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
    resetTransactionForm();
    setIsTransactionFormVisible(false);
  }

  async function handleConfirmGuardedAction() {
    if (!guardedConfirmation) {
      return;
    }

    if (guardedConfirmation.action === "notification-permission") {
      const requestedPermission = guardedConfirmation.requestedPermission;

      setGuardedConfirmation(null);

      if (!requestedPermission) {
        setNotificationFeedback("No pending notification permission change to confirm.");
        return;
      }

      await handleSetNotificationPermission(requestedPermission, true);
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

    const quantity = Number(buyQuantity);
    const investedAmount = Number(buyInvestedAmount);
    const acquisitionFees = Number(buyAcquisitionFees);
    const result = await editTransaction({
      transactionId: guardedConfirmation.transactionId,
      quantity,
      investedAmount,
      tradeDate: buyTradeDate,
      acquisitionFees,
      offlineGuardAcknowledged: true
    });

    setGuardedConfirmation(null);

    if (!result.success) {
      setBuyFeedback(result.error);
      return;
    }

    setBuyFeedback(result.message);
    resetTransactionForm();
    setIsTransactionFormVisible(false);
  }

  async function handleRetryFailedOperations() {
    setRecoveryFeedback(null);
    const result = await retryFailedQueueDispatch();
    setRecoveryFeedback(result.message);
  }

  async function handleStartAuthenticatedSession() {
    setAuthFeedback(null);
    const result = await startAuthenticatedSession({
      accountId: sessionAccountId,
      sessionToken
    });
    setAuthFeedback(result.message);
  }

  async function handleEndAuthenticatedSession() {
    await endAuthenticatedSession();
    setAuthFeedback("Authenticated sync session ended.");
  }

  async function handleRestoreAccountSyncArtifacts() {
    setAuthFeedback(null);
    const result = await restoreAccountSyncArtifacts();
    setAuthFeedback(result.message);
  }

  async function handleSetNotificationPermission(
    permission: "unknown" | "granted" | "denied",
    offlineGuardAcknowledged = false
  ) {
    setNotificationFeedback(null);
    const result = await setNotificationPermission({ permission, offlineGuardAcknowledged });

    if (!result.success && result.guardrail?.class === "guarded" && result.guardrail.requiresConfirmation) {
      setGuardedConfirmation({
        action: "notification-permission",
        requestedPermission: permission,
        riskMessage: result.error,
        guidance: result.guardrail.retryGuidance ?? "Confirm to queue permission change offline, or reconnect first."
      });
      return;
    }

    if (!result.success) {
      setNotificationFeedback(result.error);
      return;
    }

    setNotificationFeedback(result.message);
  }

  async function handleSetNotificationPreferenceEnabled(enabled: boolean) {
    setNotificationFeedback(null);
    const result = await setNotificationPreferenceEnabled({ enabled });

    if (!result.success) {
      setNotificationFeedback(result.error);
      return;
    }

    setNotificationFeedback(result.message);
  }

  async function handleSetNotificationChannelEnabled(channelId: "price-alerts" | "sync-digest", enabled: boolean) {
    setNotificationFeedback(null);
    const result = await setNotificationChannelEnabled({ channelId, enabled });

    if (!result.success) {
      setNotificationFeedback(result.error);
      return;
    }

    setNotificationFeedback(result.message);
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
            <View style={styles.pageHeader}>
              <Text style={styles.pageEyebrow}>Portfolio overview</Text>
              <Text style={styles.pageTitle}>{portfolioName}</Text>
              <Text style={styles.pageSubtitle}>Baseline tabs scaffold with a ready state layer and Android build config.</Text>
            </View>

            <View style={[styles.kpiRow, isTablet && styles.kpiRowTablet]}>
              <Animated.View style={[styles.kpiAnimatedWrap, getSettleMotionStyle(totalValueMotion)]}>
                <GlassCard style={styles.kpiCard} accessible accessibilityRole="summary" accessibilityLabel={`Total portfolio value ${totalValue.toFixed(2)} dollars.`} accessibilityHint="Current combined market value across all holdings.">
                  <Text style={styles.kpiLabel}>Total value</Text>
                  <CountUpMoneyText value={totalValue} variant="large" isReducedMotionEnabled={isReducedMotionEnabled} style={styles.kpiValue} />
                  <Text style={styles.kpiMeta}>Across {holdingsCount} holdings</Text>
                </GlassCard>
              </Animated.View>

              <Animated.View style={[styles.kpiAnimatedWrap, getSettleMotionStyle(unrealizedMotion)]}>
                <GlassCard style={styles.kpiCard} accessible accessibilityRole="summary" accessibilityLabel={`Unrealized profit or loss ${unrealizedGainLoss >= 0 ? "gain" : "loss"} ${Math.abs(unrealizedGainLoss).toFixed(2)} dollars, ${unrealizedGainLossPercent.toFixed(2)} percent.`} accessibilityHint="Open-position profit or loss across currently held assets.">
                  <Text style={styles.kpiLabel}>Unrealized P/L</Text>
                  <MoneyText variant="large" tone={unrealizedGainLoss >= 0 ? "gain" : "loss"} style={styles.kpiValue}>
                    {formatTrendLabel(unrealizedGainLoss)}{" "}
                    <CountUpSignedMoneyText value={unrealizedGainLoss} variant="large" tone={unrealizedGainLoss >= 0 ? "gain" : "loss"} isReducedMotionEnabled={isReducedMotionEnabled} />
                  </MoneyText>
                  <Text style={styles.kpiMeta}>
                    <MoneyText tone={unrealizedGainLoss >= 0 ? "gain" : "loss"} variant="small">
                      {formatTrendLabel(unrealizedGainLossPercent)} {formatPercentSigned(unrealizedGainLossPercent)}
                    </MoneyText>{" "}
                    open-position return
                  </Text>
                </GlassCard>
              </Animated.View>

              <Animated.View style={[styles.kpiAnimatedWrap, getSettleMotionStyle(realizedMotion)]}>
                <GlassCard style={styles.kpiCard} accessible accessibilityRole="summary" accessibilityLabel={`Realized profit or loss ${realizedGainLoss >= 0 ? "gain" : "loss"} ${Math.abs(realizedGainLoss).toFixed(2)} dollars, ${realizedGainLossPercent.toFixed(2)} percent.`} accessibilityHint="Realized gain or loss from completed sell transactions.">
                  <Text style={styles.kpiLabel}>Realized P/L</Text>
                  <MoneyText variant="large" tone={realizedGainLoss >= 0 ? "gain" : "loss"} style={styles.kpiValue}>
                    {formatTrendLabel(realizedGainLoss)}{" "}
                    <CountUpSignedMoneyText value={realizedGainLoss} variant="large" tone={realizedGainLoss >= 0 ? "gain" : "loss"} isReducedMotionEnabled={isReducedMotionEnabled} />
                  </MoneyText>
                  <Text style={styles.kpiMeta}>
                    <MoneyText tone={realizedGainLoss >= 0 ? "gain" : "loss"} variant="small">
                      {formatTrendLabel(realizedGainLossPercent)} {formatPercentSigned(realizedGainLossPercent)}
                    </MoneyText>{" "}
                    realized return
                  </Text>
                </GlassCard>
              </Animated.View>

              <Animated.View style={[styles.kpiAnimatedWrap, getSettleMotionStyle(combinedMotion)]}>
                <GlassCard style={styles.kpiCard} accessible accessibilityRole="summary" accessibilityLabel={`Combined profit or loss ${combinedGainLoss >= 0 ? "gain" : "loss"} ${Math.abs(combinedGainLoss).toFixed(2)} dollars, ${combinedGainLossPercent.toFixed(2)} percent.`} accessibilityHint="Combined realized and unrealized portfolio performance.">
                  <Text style={styles.kpiLabel}>Combined P/L</Text>
                  <MoneyText variant="large" tone={combinedGainLoss >= 0 ? "gain" : "loss"} style={styles.kpiValue}>
                    {formatTrendLabel(combinedGainLoss)}{" "}
                    <CountUpSignedMoneyText value={combinedGainLoss} variant="large" tone={combinedGainLoss >= 0 ? "gain" : "loss"} isReducedMotionEnabled={isReducedMotionEnabled} />
                  </MoneyText>
                  <Text style={styles.kpiMeta}>
                    <MoneyText tone={combinedGainLoss >= 0 ? "gain" : "loss"} variant="small">
                      {formatTrendLabel(combinedGainLossPercent)} {formatPercentSigned(combinedGainLossPercent)}
                    </MoneyText>{" "}
                    total performance
                  </Text>
                </GlassCard>
              </Animated.View>
            </View>

            {isReducedMotionEnabled ? <Text style={styles.motionFallbackNote}>Reduced-motion mode: KPI changes update instantly with full numeric labels.</Text> : null}

            <GlassCard
              style={styles.heroCard}
              accessible
              accessibilityRole="summary"
              accessibilityLabel={`Portfolio value ${totalValue.toFixed(2)} dollars. ${dayChange >= 0 ? "Gain" : "Loss"} ${Math.abs(dayChange).toFixed(2)} dollars today.`}
              accessibilityHint="Primary valuation card with the latest portfolio total and daily change."
            >
              <Text style={styles.heroLabel}>Total value</Text>
              <CountUpMoneyText value={totalValue} variant="large" isReducedMotionEnabled={isReducedMotionEnabled} style={styles.heroValue} />
              <Text style={styles.heroMeta}>
                <MoneyText tone={dayChange >= 0 ? "gain" : "loss"} variant="small">
                  {formatTrendLabel(dayChange)} {formatCurrencySigned(dayChange)}
                </MoneyText>{" "}
                today • <MoneyText tone="muted" variant="small">{formatPercentSigned(dayChangePercent)}</MoneyText>
              </Text>

              <Text
                style={styles.transitionStatus}
                accessibilityRole="text"
                accessibilityLiveRegion="polite"
              >
                {refreshStatusMessage}
              </Text>

              {pricingStatusMessage ? (
                <Text
                  style={styles.pricingStatus}
                  accessibilityRole="text"
                  accessibilityLiveRegion="polite"
                >
                  {pricingStatusMessage}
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
                  onPress={() => {
                    void refreshPortfolio();
                  }}
                  style={({ pressed }) => [
                    styles.refreshAction,
                    pressed && !isReducedMotionEnabled ? styles.refreshActionPressed : undefined,
                    isRefreshing ? styles.refreshActionDisabled : undefined
                  ]}
                  disabled={isRefreshing}
                  accessibilityRole="button"
                  accessibilityLabel="Refresh portfolio values"
                  accessibilityHint={Platform.OS === "web" ? undefined : "Fetches latest prices. If refresh fails, your last cached values stay visible."}
                  hitSlop={8}
                >
                  {isRefreshing && !isReducedMotionEnabled ? <ActivityIndicator size="small" color={colors.primaryActionText} /> : null}
                  <Text style={styles.refreshActionText}>{isRefreshing ? "Refreshing..." : "Refresh values"}</Text>
                </Pressable>
              </View>

              {isOffline ? (
                <View style={styles.blockedActionHintCard}>
                  <Text style={styles.blockedActionHintTitle}>Refresh blocked while offline</Text>
                  <Text style={styles.blockedActionHintBody}>Reconnect to run live pricing refresh, then tap Refresh values.</Text>
                  <Pressable
                    onPress={() => {
                      void refreshPortfolio();
                    }}
                    style={({ pressed }) => [styles.blockedActionHintButton, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel="Retry refresh guidance"
                    accessibilityHint={Platform.OS === "web" ? undefined : "Replays the blocked refresh request and shows reconnect guidance."}
                  >
                    <Text style={styles.blockedActionHintButtonText}>Retry refresh request</Text>
                  </Pressable>
                </View>
              ) : null}

              {refreshError ? (
                <Text
                  style={styles.retryHint}
                  accessibilityRole="text"
                  accessibilityLiveRegion="polite"
                >
                  {refreshError}
                </Text>
              ) : null}
            </GlassCard>

            <GlassCard
              accessible
              accessibilityRole="tablist"
              accessibilityLabel="Asset class tabs"
              accessibilityHint="Switch between portfolio asset-class summaries without losing the selected state."
              style={styles.assetTabsCard}
            >
              <View style={styles.assetTabsRow}>
                {assetClassSummaries.map((summary) => (
                  <AssetTab
                    key={summary.key}
                    label={summary.label}
                    selected={summary.key === selectedAssetClass}
                    onPress={() => setSelectedAssetClass(summary.key)}
                    disablePressMotion={isReducedMotionEnabled}
                  />
                ))}
              </View>

              <Animated.View style={getContextTransitionStyle(assetContextMotion)}>
                <View style={styles.assetSelectedBlock} accessibilityRole="summary" accessibilityLabel={`${selectedAssetClassSummary.label} value ${selectedAssetClassSummary.value.toFixed(2)} dollars. Profit or loss ${selectedAssetClassSummary.gainLoss >= 0 ? "gain" : "loss"} ${Math.abs(selectedAssetClassSummary.gainLoss).toFixed(2)} dollars.`} accessibilityHint={Platform.OS === "web" ? undefined : "Selected asset-class summary for value and P/L context."}>
                  <View>
                    <Text style={styles.assetSelectedLabel}>{selectedAssetClassSummary.label}</Text>
                    <Text style={styles.assetSelectedHint}>Allocation context {selectedAssetClassSummary.allocation.toFixed(1)}%</Text>
                  </View>

                  <View style={styles.assetSelectedMetrics}>
                    <View style={styles.assetMetric}>
                      <Text style={styles.assetMetricLabel}>Asset value</Text>
                      <MoneyText variant="medium" style={styles.assetMetricValue}>
                        ${selectedAssetClassSummary.value.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </MoneyText>
                    </View>
                    <View style={styles.assetMetric}>
                      <Text style={styles.assetMetricLabel}>Asset P/L</Text>
                      <MoneyText variant="medium" tone={selectedAssetClassSummary.gainLoss >= 0 ? "gain" : "loss"} style={styles.assetMetricValue}>
                        {formatTrendLabel(selectedAssetClassSummary.gainLoss)} {formatCurrencySigned(selectedAssetClassSummary.gainLoss)}
                      </MoneyText>
                    </View>
                  </View>
                </View>
              </Animated.View>

              {isReducedMotionEnabled ? <Text style={styles.motionFallbackNote}>Reduced-motion mode: asset-tab context switches use instant updates and explicit labels.</Text> : null}
            </GlassCard>

            <View style={[styles.summaryRow, isTablet && styles.summaryRowTablet]}>
              <SummaryCard label="Holdings" value={`${holdingsCount}`} numeric accessibilityHint="Count of tracked holdings in the portfolio." />
              <SummaryCard label="Tracked risk" value="Moderate" accessibilityHint="Current portfolio risk posture."
              />
            </View>

            <GlassCard
              style={styles.syncWarningCard}
              accessible
              accessibilityRole="summary"
              accessibilityLabel={authSession ? `Authenticated sync session for ${authSession.accountId}.` : "No authenticated sync session."}
              accessibilityHint="Sync and restore operations require an authenticated account session."
            >
              <Text style={styles.syncWarningTitle}>Session guard</Text>
              <Text style={styles.syncWarningBody}>
                {authSession
                  ? `Authenticated as ${authSession.accountId}. Sync paths are namespaced by account.`
                  : "Authenticate to enable sync dispatch and restore operations."}
              </Text>
              <View style={styles.formField}>
                <FieldLabel label="Account id" />
                <TextInput
                  value={sessionAccountId}
                  onChangeText={setSessionAccountId}
                  placeholder="account-id"
                  placeholderTextColor={colors.textSubtle}
                  autoCorrect={false}
                  autoCapitalize="none"
                  style={styles.formInput}
                />
              </View>
              <View style={styles.formField}>
                <FieldLabel label="Session token" />
                <TextInput
                  value={sessionToken}
                  onChangeText={setSessionToken}
                  placeholder="token"
                  placeholderTextColor={colors.textSubtle}
                  autoCorrect={false}
                  autoCapitalize="none"
                  secureTextEntry
                  style={styles.formInput}
                />
              </View>
              <View style={styles.transactionRowActions}>
                <Pressable
                  onPress={() => {
                    void handleStartAuthenticatedSession();
                  }}
                  style={({ pressed }) => [styles.recoveryRetryAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel="Start authenticated sync session"
                >
                  <Text style={styles.recoveryRetryActionText}>Authenticate sync session</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    void handleRestoreAccountSyncArtifacts();
                  }}
                  style={({ pressed }) => [styles.inlineAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel="Restore account sync artifacts"
                  disabled={!authSession || isSyncDispatching}
                >
                  <Text style={styles.inlineActionText}>Restore account sync data</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    void handleEndAuthenticatedSession();
                  }}
                  style={({ pressed }) => [styles.inlineDangerAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel="End authenticated sync session"
                  disabled={!authSession}
                >
                  <Text style={styles.inlineDangerActionText}>End session</Text>
                </Pressable>
              </View>
              {sessionGuardMessage ? (
                <Text style={styles.retryHint} accessibilityRole="text" accessibilityLiveRegion="polite">
                  {sessionGuardMessage}
                </Text>
              ) : null}
              {authFeedback ? (
                <Text style={styles.retryHint} accessibilityRole="text" accessibilityLiveRegion="polite">
                  {authFeedback}
                </Text>
              ) : null}
            </GlassCard>

            <GlassCard
              style={styles.syncWarningCard}
              accessible
              accessibilityRole="summary"
              accessibilityLabel={`Notification settings. Permission ${notificationPreferences.permission}.`}
              accessibilityHint="Manage notification permission and channel registration preferences."
            >
              <Text style={styles.syncWarningTitle}>Notification settings</Text>
              <Text style={styles.syncWarningBody}>
                Permission: {notificationPreferences.permission} • Preferences: {notificationPreferences.preferenceEnabled ? "enabled" : "disabled"}
              </Text>
              <Text style={styles.syncWarningBody}>{notificationPreferences.statusMessage ?? "Notification status is idle."}</Text>

              {notificationPreferences.pendingPermissionChange ? (
                <Text style={styles.retryHint} accessibilityRole="text" accessibilityLiveRegion="polite">
                  Pending permission change to {notificationPreferences.pendingPermissionChange.requestedPermission} queued at {formatAuditTime(notificationPreferences.pendingPermissionChange.requestedAt)}.
                </Text>
              ) : null}

              <View style={styles.transactionRowActions}>
                <Pressable
                  onPress={() => {
                    void handleSetNotificationPermission("granted");
                  }}
                  style={({ pressed }) => [styles.inlineAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel="Grant notification permission"
                  disabled={!authSession}
                >
                  <Text style={styles.inlineActionText}>Grant</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    void handleSetNotificationPermission("denied");
                  }}
                  style={({ pressed }) => [styles.inlineDangerAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel="Deny notification permission"
                  disabled={!authSession}
                >
                  <Text style={styles.inlineDangerActionText}>Deny</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    void handleSetNotificationPreferenceEnabled(!notificationPreferences.preferenceEnabled);
                  }}
                  style={({ pressed }) => [styles.recoveryRetryAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel={notificationPreferences.preferenceEnabled ? "Disable notifications" : "Enable notifications"}
                  disabled={!authSession}
                >
                  <Text style={styles.recoveryRetryActionText}>{notificationPreferences.preferenceEnabled ? "Disable" : "Enable"}</Text>
                </Pressable>
              </View>

              <View style={styles.transactionList}>
                {(["price-alerts", "sync-digest"] as const).map((channelId) => {
                  const registration = notificationPreferences.channelRegistrations[channelId];
                  const enabled = notificationPreferences.channels[channelId];

                  return (
                    <View key={channelId} style={styles.transactionRow}>
                      <View style={styles.transactionRowMeta}>
                        <View style={styles.transactionRowHeader}>
                          <Text style={styles.transactionRowTitle}>{channelId}</Text>
                          <View style={[styles.transactionSyncBadge, getTransactionSyncBadgeStyle(registration.registered ? "success" : "pending")] }>
                            <Text style={[styles.transactionSyncBadgeText, getTransactionSyncBadgeTextStyle(registration.registered ? "success" : "pending")]}>
                              {registration.registered ? "Registered" : registration.status === "pending" ? "Pending" : "Not registered"}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.transactionRowDetail}>
                          {enabled ? "Enabled" : "Disabled"} • Last sync {notificationPreferences.lastChannelSyncAt ? formatAuditTime(notificationPreferences.lastChannelSyncAt) : "n/a"}
                        </Text>
                      </View>
                      <View style={styles.transactionRowActions}>
                        <Pressable
                          onPress={() => {
                            void handleSetNotificationChannelEnabled(channelId, !enabled);
                          }}
                          style={({ pressed }) => [styles.inlineAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                          accessibilityRole="button"
                          accessibilityLabel={`${enabled ? "Disable" : "Enable"} ${channelId} channel`}
                          disabled={!authSession}
                        >
                          <Text style={styles.inlineActionText}>{enabled ? "Disable" : "Enable"}</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>

              {notificationFeedback ? (
                <Text style={styles.retryHint} accessibilityRole="text" accessibilityLiveRegion="polite">
                  {notificationFeedback}
                </Text>
              ) : null}
            </GlassCard>

            {latestCriticalSyncNotifications.length > 0 ? (
              <GlassCard
                style={styles.syncWarningCard}
                accessible
                accessibilityRole="summary"
                accessibilityLabel={`${latestCriticalSyncNotifications.length} important alert${latestCriticalSyncNotifications.length === 1 ? "" : "s"} available.`}
                accessibilityHint="Important alerts include sync recovery, restore status, and milestone notifications with quick links to relevant controls."
              >
                <Text style={styles.syncWarningTitle}>Important alerts</Text>
                <View style={styles.transactionList}>
                  {latestCriticalSyncNotifications.map((notification) => (
                    <View key={notification.id} style={styles.transactionRow}>
                      <View style={styles.transactionRowMeta}>
                        <View style={styles.transactionRowHeader}>
                          <Text style={styles.transactionRowTitle}>{notification.title}</Text>
                          <View style={[styles.transactionSyncBadge, getTransactionSyncBadgeStyle(notification.kind === "sync-failure" || notification.kind === "restore-failed" ? "failed" : "success")]}>
                            <Text style={[styles.transactionSyncBadgeText, getTransactionSyncBadgeTextStyle(notification.kind === "sync-failure" || notification.kind === "restore-failed" ? "failed" : "success")]}>Important</Text>
                          </View>
                        </View>
                        <Text style={styles.transactionRowDetail}>{notification.message}</Text>
                        <Text style={styles.transactionRowDetail}>Deep-link target: {notification.deepLink}</Text>
                      </View>
                      <View style={styles.transactionRowActions}>
                        <Pressable
                          onPress={() => {
                            router.push(notification.deepLink as never);
                          }}
                          style={({ pressed }) => [styles.recoveryRetryAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                          accessibilityRole="button"
                          accessibilityLabel="Open alert status"
                          accessibilityHint={Platform.OS === "web" ? undefined : "Navigates to the status screen indicated by this alert."}
                        >
                          <Text style={styles.recoveryRetryActionText}>Open status</Text>
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </View>
              </GlassCard>
            ) : null}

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
                          accessibilityRole="button"
                          accessibilityLabel={`${segment.label} ${segment.allocation.toFixed(1)} percent${segment.isSelected ? ", selected" : ""}`}
                          accessibilityHint={Platform.OS === "web" ? undefined : "Highlights this asset class in the legend and summary block."}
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
                      style={({ pressed }) => [styles.legendRow, segment.isSelected && styles.legendRowSelected, pressed && styles.legendRowPressed]}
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

                <Text style={styles.chartFeedback} accessibilityRole="text" accessibilityLiveRegion="polite">
                  Highlighted class: {selectedAssetClassSummary.label}. Cue: outlined segment, selected badge text, and row emphasis.
                </Text>
                {isReducedMotionEnabled ? <Text style={styles.motionFallbackNote}>Reduced-motion mode: chart reveal and class highlight transitions are instant.</Text> : null}
              </GlassCard>
            </Animated.View>

            <GlassCard style={styles.transactionCard} accessible accessibilityRole="summary" accessibilityLabel="Buy transaction form" accessibilityHint="Enter quantity, invested amount, date, and fees to save a buy transaction.">
              <View style={styles.transactionHeaderRow}>
                <View style={styles.transactionTitleBlock}>
                  <Text style={styles.transactionEyebrow}>Transactions</Text>
                  <Text style={styles.transactionTitle}>Manage buy entries</Text>
                </View>

                <Pressable
                  onPress={() => {
                    setBuyFeedback(null);
                    if (!buySymbol && defaultBuySymbol) {
                      setBuySymbol(defaultBuySymbol);
                    }
                    setIsTransactionFormVisible((current) => !current);
                  }}
                  style={({ pressed }) => [styles.primaryAction, pressed && !isReducedMotionEnabled ? styles.primaryActionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel={isTransactionFormVisible ? "Hide buy form" : "Show buy form"}
                  accessibilityHint={Platform.OS === "web" ? undefined : "Opens or collapses the buy transaction form."}
                  hitSlop={8}
                >
                  <Text style={styles.primaryActionText}>{isTransactionFormVisible ? "Hide form" : "Add buy transaction"}</Text>
                </Pressable>
              </View>

              <View style={styles.transactionList}>
                {transactions.length === 0 ? (
                  <Text style={styles.transactionEmpty}>No transactions yet. Add a buy entry to begin tracking lots.</Text>
                ) : (
                  transactions.map((transaction, index) => (
                    <AnimatedListItem key={transaction.id} index={index} triggerKey={transactionListMotionTrigger} isReducedMotionEnabled={isReducedMotionEnabled}>
                      <View style={styles.transactionRow}>
                      {(() => {
                        const syncPresentation = getSyncStatusPresentation(transaction.syncStatus);

                        return (
                          <>
                      <View style={styles.transactionRowMeta}>
                        <View style={styles.transactionRowHeader}>
                          <Text style={styles.transactionRowTitle}>{transaction.symbol} • {transaction.tradeDate}</Text>
                          {syncPresentation ? (
                            <View style={[styles.transactionSyncBadge, getTransactionSyncBadgeStyle(syncPresentation.tone)]}>
                              <Text style={[styles.transactionSyncBadgeText, getTransactionSyncBadgeTextStyle(syncPresentation.tone)]}>{syncPresentation.label}</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.transactionRowDetail}>
                          Qty {transaction.quantity.toFixed(4)} • Invested ${transaction.investedAmount.toFixed(2)} • Fees ${transaction.acquisitionFees.toFixed(2)}
                        </Text>
                      </View>

                      <View style={styles.transactionRowActions}>
                        <Pressable
                          onPress={() => startEditingTransaction(transaction.id)}
                          style={({ pressed }) => [styles.inlineAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                          accessibilityRole="button"
                          accessibilityLabel={`Edit transaction ${transaction.symbol} ${transaction.tradeDate}`}
                          disabled={isLocalActionPending}
                        >
                          <Text style={styles.inlineActionText}>Edit</Text>
                        </Pressable>

                        <Pressable
                          onPress={() => {
                            void handleDeleteTransaction(transaction.id);
                          }}
                          style={({ pressed }) => [styles.inlineDangerAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                          accessibilityRole="button"
                          accessibilityLabel={`Delete transaction ${transaction.symbol} ${transaction.tradeDate}`}
                          disabled={isLocalActionPending}
                        >
                          <Text style={styles.inlineDangerActionText}>Delete</Text>
                        </Pressable>
                      </View>
                          </>
                        );
                      })()}
                      </View>
                    </AnimatedListItem>
                  ))
                )}
              </View>

              {auditRecords.length > 0 ? (
                <View style={styles.auditSection}>
                  <Text style={styles.auditTitle}>Audit timeline</Text>
                  <Text style={styles.auditIntro}>Valuation-relevant changes are listed newest first. Sell events include pre and post position snapshots.</Text>
                  {auditRecords.slice(0, 5).map((record, index) => (
                    <AnimatedListItem key={record.id} index={index} triggerKey={auditListMotionTrigger} isReducedMotionEnabled={isReducedMotionEnabled}>
                      <View style={styles.auditRow}>
                      <View style={styles.auditHeaderRow}>
                        <View style={styles.auditOperationBadge}>
                          <Text style={styles.auditOperationBadgeText}>{record.operation.toUpperCase()}</Text>
                        </View>
                        <Text style={styles.auditTimestamp}>{formatAuditTime(record.timestamp)}</Text>
                      </View>

                      <Text style={styles.auditRowTitle}>{record.summary}</Text>
                      <Text style={styles.auditRowDetail}>{formatAuditDeltaSummary(record)}</Text>

                      {record.operation === "sell" ? (
                        <View style={styles.auditSnapshotStack}>
                          <View style={styles.auditSnapshotBlock}>
                            <Text style={styles.auditSnapshotLabel}>Pre-sell snapshot</Text>
                            <Text style={styles.auditSnapshotValue}>{formatPositionSnapshot(record.beforePosition)}</Text>
                          </View>
                          <View style={styles.auditSnapshotBlock}>
                            <Text style={styles.auditSnapshotLabel}>Post-sell snapshot</Text>
                            <Text style={styles.auditSnapshotValue}>{formatPositionSnapshot(record.afterPosition)}</Text>
                          </View>
                        </View>
                      ) : null}
                      </View>
                    </AnimatedListItem>
                  ))}
                </View>
              ) : null}

              {isTransactionFormVisible ? (
                <View style={styles.formGrid}>
                  <FieldLabel label="Asset symbol" />
                  <View style={styles.symbolRow}>
                    {buySymbols.map((symbol) => {
                      const selected = symbol === buySymbol;

                      return (
                        <Pressable
                          key={symbol}
                          onPress={() => setBuySymbol(symbol)}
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

                  <FormField
                    label="Quantity"
                    value={buyQuantity}
                    onChangeText={setBuyQuantity}
                    placeholder="0.0000"
                    keyboardType="decimal-pad"
                  />

                  <FormField
                    label="Invested amount (USD)"
                    value={buyInvestedAmount}
                    onChangeText={setBuyInvestedAmount}
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                  />

                  <FormField
                    label="Trade date (YYYY-MM-DD)"
                    value={buyTradeDate}
                    onChangeText={setBuyTradeDate}
                    placeholder="YYYY-MM-DD"
                    keyboardType="numbers-and-punctuation"
                  />

                  <FormField
                    label="Acquisition fees (USD)"
                    value={buyAcquisitionFees}
                    onChangeText={setBuyAcquisitionFees}
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                  />

                  <Pressable
                    onPress={() => {
                      void handleSaveBuyTransaction();
                    }}
                    style={({ pressed }) => [styles.saveAction, pressed && !isReducedMotionEnabled ? styles.primaryActionPressed : undefined, isLocalActionPending ? styles.saveActionDisabled : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel={editingTransactionId ? "Save transaction changes" : "Save buy transaction"}
                    accessibilityHint={Platform.OS === "web" ? undefined : editingTransactionId ? "Saves edits and recalculates portfolio totals." : "Persists this buy entry and updates portfolio totals."}
                    disabled={isLocalActionPending}
                  >
                    {isLocalActionPending ? <ActivityIndicator color={colors.primaryActionText} size="small" /> : null}
                    <Text style={styles.primaryActionText}>{isLocalActionPending ? "Saving transaction..." : editingTransactionId ? "Save changes" : "Save buy transaction"}</Text>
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
                      disabled={isLocalActionPending}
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

            <GlassCard style={styles.transactionCard} accessible accessibilityRole="summary" accessibilityLabel="Sell transaction form" accessibilityHint="Enter quantity, proceeds, and date to save a sell transaction.">
              <View style={styles.transactionHeaderRow}>
                <View style={styles.transactionTitleBlock}>
                  <Text style={styles.transactionEyebrow}>Sell lifecycle</Text>
                  <Text style={styles.transactionTitle}>Record sell entry</Text>
                </View>

                <Pressable
                  onPress={() => {
                    setSellFeedback(null);
                    if (!sellSymbol && defaultSellSymbol) {
                      setSellSymbol(defaultSellSymbol);
                    }
                    setIsSellFormVisible((current) => !current);
                  }}
                  style={({ pressed }) => [styles.primaryAction, pressed && !isReducedMotionEnabled ? styles.primaryActionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel={isSellFormVisible ? "Hide sell form" : "Show sell form"}
                  accessibilityHint={Platform.OS === "web" ? undefined : "Opens or collapses the sell transaction form."}
                  hitSlop={8}
                >
                  <Text style={styles.primaryActionText}>{isSellFormVisible ? "Hide form" : "Add sell transaction"}</Text>
                </Pressable>
              </View>

              <View style={styles.transactionList}>
                {sellTransactions.length === 0 ? (
                  <Text style={styles.transactionEmpty}>No sell transactions yet. Use this form to capture proceeds and realized gains.</Text>
                ) : (
                  sellTransactions.map((transaction, index) => (
                    <AnimatedListItem key={transaction.id} index={index} triggerKey={sellTransactionListMotionTrigger} isReducedMotionEnabled={isReducedMotionEnabled}>
                      <View style={styles.transactionRow}>
                      {(() => {
                        const syncPresentation = getSyncStatusPresentation(transaction.syncStatus);

                        return (
                          <>
                      <View style={styles.transactionRowMeta}>
                        <View style={styles.transactionRowHeader}>
                          <Text style={styles.transactionRowTitle}>{transaction.symbol} • {transaction.tradeDate}</Text>
                          {syncPresentation ? (
                            <View style={[styles.transactionSyncBadge, getTransactionSyncBadgeStyle(syncPresentation.tone)]}>
                              <Text style={[styles.transactionSyncBadgeText, getTransactionSyncBadgeTextStyle(syncPresentation.tone)]}>{syncPresentation.label}</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.transactionRowDetail}>
                          Qty {transaction.quantity.toFixed(4)} • Proceeds ${transaction.proceeds.toFixed(2)} • Realized {formatTrendLabel(transaction.realizedGainLoss)} {formatCurrencySigned(transaction.realizedGainLoss)}
                        </Text>
                      </View>
                          </>
                        );
                      })()}
                      </View>
                    </AnimatedListItem>
                  ))
                )}
              </View>

              {isSellFormVisible ? (
                <View style={styles.formGrid}>
                  <FieldLabel label="Asset symbol" />
                  <View style={styles.symbolRow}>
                    {sellSymbols.map((symbol) => {
                      const selected = symbol === sellSymbol;

                      return (
                        <Pressable
                          key={symbol}
                          onPress={() => setSellSymbol(symbol)}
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

                  <FormField
                    label="Quantity"
                    value={sellQuantity}
                    onChangeText={setSellQuantity}
                    placeholder="0.0000"
                    keyboardType="decimal-pad"
                  />

                  <FormField
                    label="Proceeds (USD)"
                    value={sellProceeds}
                    onChangeText={setSellProceeds}
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                  />

                  <FormField
                    label="Trade date (YYYY-MM-DD)"
                    value={sellTradeDate}
                    onChangeText={setSellTradeDate}
                    placeholder="YYYY-MM-DD"
                    keyboardType="numbers-and-punctuation"
                  />

                  <Pressable
                    onPress={() => {
                      void handleSaveSellTransaction();
                    }}
                    style={({ pressed }) => [styles.saveAction, pressed && !isReducedMotionEnabled ? styles.primaryActionPressed : undefined, isLocalActionPending ? styles.saveActionDisabled : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel="Save sell transaction"
                    accessibilityHint={Platform.OS === "web" ? undefined : "Persists this sell entry and updates realized profit or loss."}
                    disabled={isLocalActionPending}
                  >
                    {isLocalActionPending ? <ActivityIndicator color={colors.primaryActionText} size="small" /> : null}
                    <Text style={styles.primaryActionText}>{isLocalActionPending ? "Saving transaction..." : "Save sell transaction"}</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      resetSellForm();
                      setSellFeedback("Sell entry cleared.");
                    }}
                    style={({ pressed }) => [styles.cancelAction, pressed && !isReducedMotionEnabled ? styles.inlineActionPressed : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel="Reset sell form"
                    disabled={isLocalActionPending}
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

function formatCurrencySigned(value: number) {
  const absolute = Math.abs(value);
  const sign = value >= 0 ? "+" : "-";

  return `${sign}$${absolute.toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
}

function formatPercentSigned(value: number) {
  const absolute = Math.abs(value);
  const sign = value >= 0 ? "+" : "-";

  return `${sign}${absolute.toFixed(2)}%`;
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
}) {
  if (isRefreshing) {
    return isReducedMotionEnabled
      ? "Refreshing values with reduced motion enabled. Last confirmed values stay visible until completion."
      : "Refreshing values. Last confirmed values stay visible until completion.";
  }

  if (refreshError) {
    return refreshError;
  }

  if (isDataStale) {
    return "Showing cached values until the next successful refresh.";
  }

  return "Values are current and ready for review.";
}

function useCountUpValue(value: number, isReducedMotionEnabled: boolean, duration = 540) {
  const animatedValue = useRef(new Animated.Value(0)).current;
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (isReducedMotionEnabled) {
      animatedValue.stopAnimation();
      animatedValue.setValue(value);
      setDisplayValue(value);
      return;
    }

    const listenerId = animatedValue.addListener(({ value: nextValue }) => {
      setDisplayValue(nextValue);
    });

    Animated.timing(animatedValue, {
      toValue: value,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false
    }).start();

    return () => {
      animatedValue.removeListener(listenerId);
    };
  }, [animatedValue, duration, isReducedMotionEnabled, value]);

  return displayValue;
}

function CountUpMoneyText({
  value,
  tone = "default",
  variant = "medium",
  isReducedMotionEnabled,
  style
}: {
  value: number;
  tone?: "default" | "gain" | "loss" | "muted" | "primary";
  variant?: "large" | "medium" | "small";
  isReducedMotionEnabled: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const displayValue = useCountUpValue(value, isReducedMotionEnabled);

  return (
    <MoneyText tone={tone} variant={variant} style={style}>
      {formatCurrencyValue(displayValue)}
    </MoneyText>
  );
}

function CountUpSignedMoneyText({
  value,
  tone = "default",
  variant = "medium",
  isReducedMotionEnabled,
  style
}: {
  value: number;
  tone?: "default" | "gain" | "loss" | "muted" | "primary";
  variant?: "large" | "medium" | "small";
  isReducedMotionEnabled: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const displayValue = useCountUpValue(value, isReducedMotionEnabled);

  return (
    <MoneyText tone={tone} variant={variant} style={style}>
      {formatCurrencySigned(displayValue)}
    </MoneyText>
  );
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
    delayMs: Math.min(index * 42, 220),
    durationMs: 300,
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
  keyboardType: "decimal-pad" | "numbers-and-punctuation";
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

function AssetTab({ label, selected, onPress, disablePressMotion = false }: { label: string; selected: boolean; onPress: () => void; disablePressMotion?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      accessibilityHint={Platform.OS === "web" ? undefined : "Changes the asset-class summary shown below the tab strip."}
      hitSlop={8}
      style={({ pressed }) => [styles.assetTab, selected && styles.assetTabSelected, pressed && !disablePressMotion ? styles.assetTabPressed : undefined]}
    >
      <Text style={[styles.assetTabText, selected && styles.assetTabTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function getTodayDateIso() {
  return new Date().toISOString().slice(0, 10);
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
    `Shares ${formatSignedQuantity(record.deltas.shares)}`,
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

  return `Shares ${snapshot.shares.toFixed(4)} • Basis ${formatCurrencyValue(snapshot.costBasis)} • Price ${formatCurrencyValue(snapshot.price)} • Value ${formatCurrencyValue(snapshot.marketValue)} • Allocation ${snapshot.allocation.toFixed(2)}%`;
}

function formatSignedQuantity(value: number) {
  const absolute = Math.abs(value);
  const sign = value >= 0 ? "+" : "-";

  return `${sign}${absolute.toFixed(4)}`;
}

function formatCurrencyValue(value: number) {
  return `$${value.toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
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
  const progress = useMemo(() => new Animated.Value(1), []);
  const delayMs = options?.delayMs ?? 0;
  const durationMs = options?.durationMs ?? 260;
  const fromValue = options?.fromValue ?? 0;

  useEffect(() => {
    if (isReducedMotionEnabled) {
      progress.setValue(1);
      return;
    }

    progress.setValue(fromValue);
    Animated.timing(progress, {
      toValue: 1,
      duration: durationMs,
      delay: delayMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web"
    }).start();
  }, [delayMs, durationMs, fromValue, trigger, isReducedMotionEnabled, progress]);

  return progress;
}

function getSettleMotionStyle(progress: Animated.Value) {
  return {
    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }),
    transform: [
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.995, 1] }) }
    ]
  };
}

function getListRevealStyle(progress: Animated.Value) {
  return {
    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }),
    transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }]
  };
}

function getContextTransitionStyle(progress: Animated.Value) {
  return {
    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }),
    transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }]
  };
}

function getChartRevealStyle(progress: Animated.Value) {
  return {
    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }),
    transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }]
  };
}

type AllocationSegment = {
  key: "equities" | "etfs" | "cash";
  label: string;
  allocation: number;
  startAngle: number;
  endAngle: number;
  color: string;
  isSelected: boolean;
};

function createAllocationSegments(
  summaries: Array<{ key: "all" | "equities" | "etfs" | "cash"; label: string; allocation: number }>,
  selectedKey: "all" | "equities" | "etfs" | "cash"
): AllocationSegment[] {
  const colorByKey: Record<"equities" | "etfs" | "cash", string> = {
    equities: "#67D4FF",
    etfs: "#C8FF2E",
    cash: "#F99A4A"
  };

  const baseSummaries = summaries.filter((summary): summary is { key: "equities" | "etfs" | "cash"; label: string; allocation: number } => summary.key !== "all");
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
  kpiRow: {
    gap: spacing.md
  },
  kpiRowTablet: {
    flexDirection: "row"
  },
  kpiCard: {
    padding: spacing.lg,
    borderRadius: radius.lg
  },
  kpiAnimatedWrap: {
    flex: 1
  },
  kpiLabel: {
    color: colors.textMuted,
    marginBottom: spacing.sm,
    ...typography.eyebrow
  },
  kpiValue: {
    marginBottom: spacing.xs
  },
  kpiMeta: {
    color: colors.textMuted,
    ...typography.body
  },
  heroCard: {
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceElevated
  },
  heroLabel: {
    color: colors.textMuted,
    marginBottom: spacing.sm,
    ...typography.eyebrow
  },
  heroMeta: {
    marginTop: spacing.sm,
    ...typography.body,
    color: colors.textMuted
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
  retryHint: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    ...typography.body
  },
  assetTabsCard: {
    padding: spacing.md
  },
  assetTabsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  assetTab: {
    minHeight: touchTargets.comfortable,
    paddingHorizontal: spacing.md,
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
  assetSelectedBlock: {
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceElevated,
    padding: spacing.lg,
    gap: spacing.md
  },
  assetSelectedLabel: {
    color: colors.text,
    ...typography.section
  },
  assetSelectedHint: {
    color: colors.textMuted,
    marginTop: spacing.xs,
    ...typography.body
  },
  assetSelectedMetrics: {
    flexDirection: "row",
    gap: spacing.md
  },
  assetMetric: {
    flex: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md
  },
  assetMetricLabel: {
    color: colors.textMuted,
    marginBottom: spacing.xs,
    ...typography.label
  },
  assetMetricValue: {
    color: colors.text,
    ...typography.valueMedium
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
  },
  chartFeedback: {
    marginTop: spacing.md,
    color: colors.textMuted,
    ...typography.body
  }
});