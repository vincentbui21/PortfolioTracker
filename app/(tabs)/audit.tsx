import { useIsFocused } from "@react-navigation/native";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";

import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { ActivitySkeleton } from "@/src/components/loading-states";
import { QuantityUnitSelector } from "@/src/components/quantity-unit-selector";
import { TrustStrip } from "@/src/components/trust-strip";
import { useReducedMotion } from "@/src/hooks/use-reduced-motion";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { breakpoints, colors, radius, spacing, typography } from "@/src/theme/design-tokens";
import { convertFromBaseQuantity, formatQuantityForDisplay, getDefaultQuantityUnit, getQuantityUnitLabel, type QuantityUnit } from "@/src/data/asset-units";

const INITIAL_AUDIT_VISIBLE_COUNT = 3;
const INITIAL_BUY_VISIBLE_COUNT = 3;
const INITIAL_SELL_VISIBLE_COUNT = 3;
const BUY_VISIBLE_INCREMENT = 5;
const SELL_VISIBLE_INCREMENT = 5;

export default function AuditScreen() {
  const transactions = usePortfolioStore((state) => state.transactions);
  const sellTransactions = usePortfolioStore((state) => state.sellTransactions);
  const auditRecords = usePortfolioStore((state) => state.auditRecords);
  const isLoading = usePortfolioStore((state) => state.isLoading);
  const isLocalActionPending = usePortfolioStore((state) => state.isLocalActionPending);
  const editTransaction = usePortfolioStore((state) => state.editTransaction);
  const deleteTransaction = usePortfolioStore((state) => state.deleteTransaction);
  const { width } = useWindowDimensions();
  const isTablet = width >= breakpoints.tablet;
  const isExpanded = width >= breakpoints.expanded;
  const isReducedMotionEnabled = useReducedMotion();

  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedTransactionId, setSelectedTransactionId] = useState<string | null>(null);
  const [editingTransactionId, setEditingTransactionId] = useState<string | null>(null);
  const [isAuditTrailExpanded, setIsAuditTrailExpanded] = useState(false);
  const [visibleAuditCount, setVisibleAuditCount] = useState(INITIAL_AUDIT_VISIBLE_COUNT);
  const [visibleBuyCount, setVisibleBuyCount] = useState(INITIAL_BUY_VISIBLE_COUNT);
  const [visibleSellCount, setVisibleSellCount] = useState(INITIAL_SELL_VISIBLE_COUNT);
  const [buyQuantityUnit, setBuyQuantityUnit] = useState<QuantityUnit>(getDefaultQuantityUnit("DCDS"));
  const [buyQuantity, setBuyQuantity] = useState("");
  const [buyInvestedAmount, setBuyInvestedAmount] = useState("");
  const [buyTradeDate, setBuyTradeDate] = useState("");
  const [buyAcquisitionFees, setBuyAcquisitionFees] = useState("0");

  const sortedBuyTransactions = useMemo(
    () => [...transactions].sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()),
    [transactions]
  );

  const visibleBuyTransactions = useMemo(
    () => sortedBuyTransactions.slice(0, visibleBuyCount),
    [sortedBuyTransactions, visibleBuyCount]
  );

  const sortedSellTransactions = useMemo(
    () => [...sellTransactions].sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()),
    [sellTransactions]
  );

  const visibleSellTransactions = useMemo(
    () => sortedSellTransactions.slice(0, visibleSellCount),
    [sortedSellTransactions, visibleSellCount]
  );

  useEffect(() => {
    setVisibleBuyCount((current) => Math.min(Math.max(current, INITIAL_BUY_VISIBLE_COUNT), sortedBuyTransactions.length || INITIAL_BUY_VISIBLE_COUNT));
  }, [sortedBuyTransactions.length]);

  useEffect(() => {
    setVisibleSellCount((current) => Math.min(Math.max(current, INITIAL_SELL_VISIBLE_COUNT), sortedSellTransactions.length || INITIAL_SELL_VISIBLE_COUNT));
  }, [sortedSellTransactions.length]);

  const selectedTransaction = useMemo(
    () => transactions.find((item) => item.id === selectedTransactionId) ?? null,
    [selectedTransactionId, transactions]
  );

  function closeTransactionActions() {
    setSelectedTransactionId(null);
  }

  function openTransactionActions(transactionId: string) {
    setSelectedTransactionId(transactionId);
  }

  function closeEditModal() {
    setEditingTransactionId(null);
    setBuyQuantityUnit(getDefaultQuantityUnit("DCDS"));
    setBuyQuantity("");
    setBuyInvestedAmount("");
    setBuyTradeDate("");
    setBuyAcquisitionFees("0");
  }

  function startEditingTransaction(transactionId: string) {
    const transaction = transactions.find((item) => item.id === transactionId);

    if (!transaction) {
      setFeedback("Transaction no longer exists.");
      return;
    }

    setEditingTransactionId(transaction.id);
    setBuyQuantityUnit(transaction.quantityUnit ?? getDefaultQuantityUnit(transaction.symbol));
    setBuyQuantity(convertFromBaseQuantity(transaction.symbol, transaction.quantity, transaction.quantityUnit).toFixed(4));
    setBuyInvestedAmount(formatCurrencyInput(transaction.investedAmount));
    setBuyTradeDate(transaction.tradeDate);
    setBuyAcquisitionFees(formatCurrencyInput(transaction.acquisitionFees));
    setFeedback("Editing buy record.");
  }

  async function handleDeleteTransaction(transactionId: string) {
    const result = await deleteTransaction(transactionId);
    setFeedback(result.success ? result.message : result.error);

    if (result.success && editingTransactionId === transactionId) {
      closeEditModal();
    }

    if (result.success && selectedTransactionId === transactionId) {
      closeTransactionActions();
    }
  }

  async function handleSaveTransactionEdits() {
    if (!editingTransactionId) {
      return;
    }

    if (!buyQuantity || !buyInvestedAmount || !buyTradeDate || !buyAcquisitionFees) {
      setFeedback("Complete all fields before saving changes.");
      return;
    }

    const transaction = transactions.find((item) => item.id === editingTransactionId);
    const result = await editTransaction({
      transactionId: editingTransactionId,
      quantity: Number(buyQuantity),
      quantityUnit: transaction?.symbol === "GOLD" ? buyQuantityUnit : getDefaultQuantityUnit(transaction?.symbol ?? "DCDS"),
      investedAmount: parseCurrencyInput(buyInvestedAmount),
      tradeDate: buyTradeDate,
      acquisitionFees: parseCurrencyInput(buyAcquisitionFees),
      offlineGuardAcknowledged: false
    });

    if (!result.success) {
      setFeedback(result.error);
      return;
    }

    setFeedback(result.message);
    closeEditModal();
  }

  const visibleAuditRecords = auditRecords.slice(0, visibleAuditCount);

  if (isLoading) {
    return (
      <Screen eyebrow="Audit" title="Audit & history" subtitle="A dedicated place for transaction history and valuation changes.">
        <ActivitySkeleton />
      </Screen>
    );
  }

  return (
    <Screen
      eyebrow="Audit"
      title="Audit & history"
      subtitle="Review buys, sells, and valuation-relevant changes in one clean place."
      showHeader={false}
    >
      <ScrollView contentContainerStyle={[styles.content, isExpanded && styles.contentExpanded]} showsVerticalScrollIndicator={false}>
        <AnimatedSection trigger={`trust-${transactions.length}-${sellTransactions.length}`} isReducedMotionEnabled={isReducedMotionEnabled}>
          <TrustStrip />
        </AnimatedSection>
        <AnimatedSection trigger={`header-${auditRecords.length}`} delayMs={60} isReducedMotionEnabled={isReducedMotionEnabled}>
          <View style={styles.pageHeader}>
            <Text style={styles.pageEyebrow}>Audit</Text>
            <Text style={styles.pageTitle}>Audit & history</Text>
            <Text style={styles.pageSubtitle}>Review buys, sells, and valuation-relevant changes in one clean place.</Text>
          </View>
        </AnimatedSection>

        {feedback ? (
          <AnimatedSection trigger={`feedback-${feedback}`} delayMs={110} isReducedMotionEnabled={isReducedMotionEnabled}>
            <GlassCard style={styles.feedbackCard}>
              <Text style={styles.feedbackText}>{feedback}</Text>
            </GlassCard>
          </AnimatedSection>
        ) : null}

        <AnimatedSection trigger={`buy-history-${transactions.length}`} delayMs={150} isReducedMotionEnabled={isReducedMotionEnabled}>
          <View style={styles.sectionStack}>
            <GlassCard style={[styles.card, isTablet && styles.cardTablet]}>
              <Text style={styles.sectionTitle}>Buy history</Text>
              {transactions.length === 0 ? (
                <Text style={styles.emptyText}>No buy transactions recorded yet.</Text>
              ) : (
                <>
                  <View style={styles.list}>
                    {visibleBuyTransactions.map((transaction) => {
                      const tone = getSyncTone(transaction.syncStatus);

                      return (
                        <Pressable
                          key={transaction.id}
                          onPress={() => openTransactionActions(transaction.id)}
                          style={({ pressed }) => [styles.row, styles.rowPressable, pressed ? styles.actionPressed : undefined]}
                          accessibilityRole="button"
                          accessibilityLabel={`Manage buy record for ${transaction.symbol} on ${transaction.tradeDate}`}
                          disabled={isLocalActionPending}
                        >
                          <View style={styles.rowHeader}>
                            <Text style={styles.rowTitle}>{transaction.symbol} • {transaction.tradeDate}</Text>
                            <View style={[styles.badge, tone === "positive" ? styles.badgePositive : tone === "warn" ? styles.badgeWarn : styles.badgeNeutral]}>
                              <Text style={styles.badgeText}>{formatSyncLabel(transaction.syncStatus)}</Text>
                            </View>
                          </View>
                          <Text style={styles.rowDetail}>
                            {transaction.symbol === "CASH"
                              ? `Deposit ${formatCurrencyValue(transaction.investedAmount)}${transaction.cashAnnualInterestRate ? ` • Rate ${transaction.cashAnnualInterestRate}%/year` : ""}${transaction.cashTermMonths ? ` • Term ${transaction.cashTermMonths} month${transaction.cashTermMonths === 1 ? "" : "s"}` : ""} • Fees ${formatCurrencyValue(transaction.acquisitionFees)}`
                              : `Quantity ${formatQuantityForDisplay(transaction.symbol, transaction.quantity, transaction.quantityUnit)} • Invested ${formatCurrencyValue(transaction.investedAmount)} • Fees ${formatCurrencyValue(transaction.acquisitionFees)}`}
                          </Text>
                          <Text style={styles.rowHint}>Tap to edit or delete</Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {sortedBuyTransactions.length > visibleBuyCount ? (
                    <Pressable
                      onPress={() => setVisibleBuyCount((current) => Math.min(current + BUY_VISIBLE_INCREMENT, sortedBuyTransactions.length))}
                      style={({ pressed }) => [styles.auditMoreButton, pressed ? styles.actionPressed : undefined]}
                      accessibilityRole="button"
                      accessibilityLabel="Show more buy records"
                    >
                      <Text style={styles.auditMoreButtonText}>Show more</Text>
                    </Pressable>
                  ) : sortedBuyTransactions.length > INITIAL_BUY_VISIBLE_COUNT ? (
                    <Pressable
                      onPress={() => setVisibleBuyCount(INITIAL_BUY_VISIBLE_COUNT)}
                      style={({ pressed }) => [styles.auditMoreButton, pressed ? styles.actionPressed : undefined]}
                      accessibilityRole="button"
                      accessibilityLabel="Show fewer buy records"
                    >
                      <Text style={styles.auditMoreButtonText}>Show less</Text>
                    </Pressable>
                  ) : null}
                </>
              )}
            </GlassCard>

            <GlassCard style={[styles.card, isTablet && styles.cardTablet]}>
              <Text style={styles.sectionTitle}>Sell history</Text>
              {sellTransactions.length === 0 ? (
                <Text style={styles.emptyText}>No sell transactions recorded yet.</Text>
              ) : (
                <>
                  <View style={styles.list}>
                    {visibleSellTransactions.map((transaction) => {
                      const tone = getSyncTone(transaction.syncStatus);

                      return (
                        <View key={transaction.id} style={styles.row}>
                          <View style={styles.rowHeader}>
                            <Text style={styles.rowTitle}>{transaction.symbol} • {transaction.tradeDate}</Text>
                            <View style={[styles.badge, tone === "positive" ? styles.badgePositive : tone === "warn" ? styles.badgeWarn : styles.badgeNeutral]}>
                              <Text style={styles.badgeText}>{formatSyncLabel(transaction.syncStatus)}</Text>
                            </View>
                          </View>
                          <Text style={styles.rowDetail}>
                            {transaction.symbol === "CASH"
                              ? `Withdraw ${formatCurrencyValue(transaction.quantity)} • Payout ${formatCurrencyValue(transaction.proceeds)}${transaction.cashEstimatedInterest ? ` • Interest ${formatCurrencyValue(transaction.cashEstimatedInterest)}` : ""}`
                              : `Quantity ${formatQuantityForDisplay(transaction.symbol, transaction.quantity, transaction.quantityUnit)} • Proceeds ${formatCurrencyValue(transaction.proceeds)} • Realized ${formatCurrencySigned(transaction.realizedGainLoss)}`}
                          </Text>
                        </View>
                      );
                    })}
                  </View>

                  {sortedSellTransactions.length > visibleSellCount ? (
                    <Pressable
                      onPress={() => setVisibleSellCount((current) => Math.min(current + SELL_VISIBLE_INCREMENT, sortedSellTransactions.length))}
                      style={({ pressed }) => [styles.auditMoreButton, pressed ? styles.actionPressed : undefined]}
                      accessibilityRole="button"
                      accessibilityLabel="Show more sell records"
                    >
                      <Text style={styles.auditMoreButtonText}>Show more</Text>
                    </Pressable>
                  ) : sortedSellTransactions.length > INITIAL_SELL_VISIBLE_COUNT ? (
                    <Pressable
                      onPress={() => setVisibleSellCount(INITIAL_SELL_VISIBLE_COUNT)}
                      style={({ pressed }) => [styles.auditMoreButton, pressed ? styles.actionPressed : undefined]}
                      accessibilityRole="button"
                      accessibilityLabel="Show fewer sell records"
                    >
                      <Text style={styles.auditMoreButtonText}>Show less</Text>
                    </Pressable>
                  ) : null}
                </>
              )}
            </GlassCard>

            <GlassCard style={[styles.card, isTablet && styles.cardTablet]}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Audit trail</Text>
                <Pressable
                  onPress={() => {
                    setIsAuditTrailExpanded((current) => {
                      const next = !current;
                      if (!next) {
                        setVisibleAuditCount(INITIAL_AUDIT_VISIBLE_COUNT);
                      }
                      return next;
                    });
                  }}
                  style={({ pressed }) => [styles.auditToggleButton, pressed ? styles.actionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel={isAuditTrailExpanded ? "Collapse audit trail" : "Expand audit trail"}
                >
                  <Text style={styles.auditToggleButtonText}>{isAuditTrailExpanded ? "Hide ▲" : "Show ▼"}</Text>
                </Pressable>
              </View>

              <Text style={styles.intro}>
                {isAuditTrailExpanded
                  ? "Valuation-relevant changes are listed newest first."
                  : "Open the dropdown to review recent valuation changes."}
              </Text>

              {isAuditTrailExpanded ? (
                auditRecords.length === 0 ? (
                  <Text style={styles.emptyText}>No audit records yet.</Text>
                ) : (
                  <>
                    <View style={styles.list}>
                      {visibleAuditRecords.map((record) => (
                        <View key={record.id} style={styles.auditRow}>
                          <View style={styles.rowHeader}>
                            <View style={styles.auditOperationBadge}>
                              <Text style={styles.auditOperationBadgeText}>{record.operation.toUpperCase()}</Text>
                            </View>
                            <Text style={styles.timestamp}>{formatAuditTime(record.timestamp)}</Text>
                          </View>

                          <Text style={styles.rowTitle}>{record.summary}</Text>
                          <Text style={styles.rowDetail}>{formatAuditDeltaSummary(record)}</Text>

                          {record.operation === "sell" ? (
                            <View style={styles.snapshotStack}>
                              <View style={styles.snapshotBlock}>
                                <Text style={styles.snapshotLabel}>Pre-sell snapshot</Text>
                                <Text style={styles.snapshotValue}>{formatPositionSnapshot(record.beforePosition)}</Text>
                              </View>
                              <View style={styles.snapshotBlock}>
                                <Text style={styles.snapshotLabel}>Post-sell snapshot</Text>
                                <Text style={styles.snapshotValue}>{formatPositionSnapshot(record.afterPosition)}</Text>
                              </View>
                            </View>
                          ) : null}
                        </View>
                      ))}
                    </View>

                    {auditRecords.length > visibleAuditCount ? (
                      <Pressable
                        onPress={() => setVisibleAuditCount((current) => Math.min(current + 3, auditRecords.length))}
                        style={({ pressed }) => [styles.auditMoreButton, pressed ? styles.actionPressed : undefined]}
                        accessibilityRole="button"
                        accessibilityLabel="Show more audit records"
                      >
                        <Text style={styles.auditMoreButtonText}>Show more</Text>
                      </Pressable>
                    ) : auditRecords.length > INITIAL_AUDIT_VISIBLE_COUNT ? (
                      <Pressable
                        onPress={() => setVisibleAuditCount(INITIAL_AUDIT_VISIBLE_COUNT)}
                        style={({ pressed }) => [styles.auditMoreButton, pressed ? styles.actionPressed : undefined]}
                        accessibilityRole="button"
                        accessibilityLabel="Show fewer audit records"
                      >
                        <Text style={styles.auditMoreButtonText}>Show less</Text>
                      </Pressable>
                    ) : null}
                  </>
                )
              ) : null}
            </GlassCard>
          </View>
        </AnimatedSection>
      </ScrollView>

      <Modal transparent animationType="fade" visible={Boolean(selectedTransactionId) && !editingTransactionId} onRequestClose={closeTransactionActions}>
        <View style={styles.modalOverlay}>
          <GlassCard style={[styles.card, styles.modalCard]}>
            <Text style={styles.sectionTitle}>Manage buy record</Text>
            {selectedTransaction ? (
              <>
                <Text style={styles.modalTitle}>{selectedTransaction.symbol} • {selectedTransaction.tradeDate}</Text>
                <Text style={styles.modalSummary}>
                  {selectedTransaction.symbol === "CASH"
                    ? `Deposit ${formatCurrencyValue(selectedTransaction.investedAmount)}${selectedTransaction.cashAnnualInterestRate ? ` • Rate ${selectedTransaction.cashAnnualInterestRate}%/year` : ""}${selectedTransaction.cashTermMonths ? ` • Term ${selectedTransaction.cashTermMonths} month${selectedTransaction.cashTermMonths === 1 ? "" : "s"}` : ""} • Fees ${formatCurrencyValue(selectedTransaction.acquisitionFees)}`
                    : `Quantity ${formatQuantityForDisplay(selectedTransaction.symbol, selectedTransaction.quantity, selectedTransaction.quantityUnit)} • Invested ${formatCurrencyValue(selectedTransaction.investedAmount)} • Fees ${formatCurrencyValue(selectedTransaction.acquisitionFees)}`}
                </Text>
              </>
            ) : (
              <Text style={styles.modalSummary}>This buy record is no longer available.</Text>
            )}

            <View style={styles.modalActions}>
              {selectedTransaction ? (
                <>
                  <Pressable
                    onPress={() => {
                      closeTransactionActions();
                      startEditingTransaction(selectedTransaction.id);
                    }}
                    style={({ pressed }) => [styles.primaryAction, pressed ? styles.actionPressed : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel="Edit selected buy record"
                    disabled={isLocalActionPending}
                  >
                    <Text style={styles.primaryActionText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      void handleDeleteTransaction(selectedTransaction.id);
                      closeTransactionActions();
                    }}
                    style={({ pressed }) => [styles.dangerAction, pressed ? styles.actionPressed : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel="Delete selected buy record"
                    disabled={isLocalActionPending}
                  >
                    <Text style={styles.dangerActionText}>Delete</Text>
                  </Pressable>
                </>
              ) : null}
              <Pressable
                onPress={closeTransactionActions}
                style={({ pressed }) => [styles.secondaryAction, pressed ? styles.actionPressed : undefined]}
                accessibilityRole="button"
                accessibilityLabel="Close transaction actions"
              >
                <Text style={styles.secondaryActionText}>Cancel</Text>
              </Pressable>
            </View>
          </GlassCard>
        </View>
      </Modal>

      <Modal transparent animationType="fade" visible={Boolean(editingTransactionId)} onRequestClose={closeEditModal}>
        <View style={styles.modalOverlay}>
          <GlassCard style={[styles.card, styles.modalCard]}>
            <Text style={styles.sectionTitle}>Edit buy record</Text>
            <View style={styles.formGrid}>
              <QuantityUnitSelector
                label="Quantity unit"
                symbol={transactions.find((item) => item.id === editingTransactionId)?.symbol ?? "DCDS"}
                selectedUnit={buyQuantityUnit}
                onSelect={setBuyQuantityUnit}
                disabled={isLocalActionPending}
              />
              <View style={styles.formField}>
                <Text style={styles.fieldLabel}>
                  {`Quantity (${getQuantityUnitLabel(transactions.find((item) => item.id === editingTransactionId)?.symbol ?? "DCDS", buyQuantityUnit)})`}
                </Text>
                <TextInput
                  value={buyQuantity}
                  onChangeText={setBuyQuantity}
                  placeholder="0.0000"
                  placeholderTextColor={colors.textSubtle}
                  keyboardType="decimal-pad"
                  style={styles.formInput}
                />
              </View>
              <View style={styles.formField}>
                <Text style={styles.fieldLabel}>Invested amount</Text>
                <TextInput
                  value={buyInvestedAmount}
                  onChangeText={(value) => setBuyInvestedAmount(formatCurrencyInput(value))}
                  placeholder="0"
                  placeholderTextColor={colors.textSubtle}
                  keyboardType="decimal-pad"
                  style={styles.formInput}
                />
              </View>
              <View style={styles.formField}>
                <Text style={styles.fieldLabel}>Trade date</Text>
                <TextInput
                  value={buyTradeDate}
                  onChangeText={setBuyTradeDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.textSubtle}
                  style={styles.formInput}
                />
              </View>
              <View style={styles.formField}>
                <Text style={styles.fieldLabel}>Fees</Text>
                <TextInput
                  value={buyAcquisitionFees}
                  onChangeText={(value) => setBuyAcquisitionFees(formatCurrencyInput(value))}
                  placeholder="0"
                  placeholderTextColor={colors.textSubtle}
                  keyboardType="decimal-pad"
                  style={styles.formInput}
                />
              </View>
              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => {
                    void handleSaveTransactionEdits();
                  }}
                  style={({ pressed }) => [styles.primaryAction, pressed ? styles.actionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel="Save buy record changes"
                  disabled={isLocalActionPending}
                >
                  <Text style={styles.primaryActionText}>Save changes</Text>
                </Pressable>
                <Pressable
                  onPress={closeEditModal}
                  style={({ pressed }) => [styles.secondaryAction, pressed ? styles.actionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel="Cancel editing"
                >
                  <Text style={styles.secondaryActionText}>Cancel</Text>
                </Pressable>
              </View>
            </View>
          </GlassCard>
        </View>
      </Modal>
    </Screen>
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

function useSettleMotion(
  trigger: string | number,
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
  }, [delayMs, durationMs, fromValue, isFocused, isReducedMotionEnabled, progress, trigger]);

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

function formatAuditTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown time";
  }

  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function formatAuditDeltaSummary(record: { summary?: string; deltas: { portfolioValue: number; shares: number; costBasis: number; marketValue: number; proceeds: number; realizedGainLoss: number } }) {
  const isCashRecord = record.summary?.toUpperCase().includes("CASH") ?? false;
  const segments = [
    `Portfolio ${formatCurrencySigned(record.deltas.portfolioValue)}`,
    isCashRecord ? `Cash ${formatCurrencySigned(record.deltas.shares)}` : `Units ${formatSignedQuantity(record.deltas.shares)}`,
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

function formatCurrencyNumber(value: number, options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }) {
  return value.toLocaleString("vi-VN", {
    minimumFractionDigits: options?.minimumFractionDigits ?? 0,
    maximumFractionDigits: options?.maximumFractionDigits ?? 0
  });
}

function formatCurrencyValue(value: number, options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }) {
  return `${formatCurrencyNumber(value, options)} ₫`;
}

function formatCurrencySigned(value: number) {
  const sign = value >= 0 ? "+" : "-";
  return `${sign}${formatCurrencyNumber(Math.abs(value))} ₫`;
}

function parseCurrencyInput(value: string) {
  const sanitized = value.replace(/[^\d.]/g, "");

  if (!sanitized) {
    return 0;
  }

  const [wholePart = "0", fractionalPart] = sanitized.split(".");
  const normalized = fractionalPart !== undefined ? `${wholePart}.${fractionalPart.slice(0, 2)}` : wholePart;
  const parsed = Number(normalized);

  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCurrencyInput(value: string | number) {
  const normalizedValue = typeof value === "number" ? value.toFixed(2).replace(/\.00$/, "") : value;
  const sanitized = normalizedValue.replace(/[^\d.]/g, "");

  if (!sanitized) {
    return "";
  }

  const [wholePartRaw = "0", fractionalPart] = sanitized.split(".");
  const wholePart = wholePartRaw.replace(/^0+(?=\d)/, "") || "0";
  const formattedWholePart = wholePart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  return fractionalPart !== undefined ? `${formattedWholePart}.${fractionalPart.slice(0, 2)}` : formattedWholePart;
}

function getSyncTone(syncStatus?: "synced" | "pending" | "syncing" | "success" | "failed") {
  switch (syncStatus) {
    case "synced":
    case "success":
      return "positive";
    case "pending":
    case "syncing":
      return "warn";
    case "failed":
      return "negative";
    default:
      return "neutral";
  }
}

function formatSyncLabel(syncStatus?: "synced" | "pending" | "syncing" | "success" | "failed") {
  switch (syncStatus) {
    case "synced":
      return "Synced";
    case "pending":
      return "Pending";
    case "syncing":
      return "Syncing";
    case "success":
      return "Done";
    case "failed":
      return "Failed";
    default:
      return "Saved";
  }
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl
  },
  pageHeader: {
    gap: spacing.xs
  },
  pageEyebrow: {
    color: colors.primaryAction,
    ...typography.eyebrow
  },
  pageTitle: {
    color: colors.text,
    ...typography.title
  },
  pageSubtitle: {
    color: colors.textMuted,
    maxWidth: 360,
    ...typography.body
  },
  contentExpanded: {
    paddingBottom: spacing.xxxl
  },
  sectionStack: {
    gap: spacing.lg
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg
  },
  cardTablet: {
    padding: spacing.xl
  },
  feedbackCard: {
    backgroundColor: colors.surfaceElevated
  },
  feedbackText: {
    color: colors.text,
    ...typography.body
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: spacing.sm
  },
  sectionTitle: {
    color: colors.text,
    ...typography.section,
    flex: 1
  },
  auditToggleButton: {
    minHeight: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center"
  },
  auditToggleButtonText: {
    color: colors.text,
    ...typography.label
  },
  intro: {
    color: colors.textMuted,
    marginBottom: spacing.md,
    ...typography.body
  },
  emptyText: {
    color: colors.textMuted,
    ...typography.body
  },
  list: {
    gap: spacing.md
  },
  row: {
    gap: spacing.xs,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider
  },
  rowPressable: {
    borderRadius: radius.md,
    marginHorizontal: -spacing.xs,
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.xs
  },
  auditRow: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider
  },
  auditMoreButton: {
    minHeight: 40,
    marginTop: spacing.sm,
    alignSelf: "flex-start",
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center"
  },
  auditMoreButtonText: {
    color: colors.primaryActionText,
    ...typography.label
  },
  rowHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm
  },
  rowTitle: {
    flex: 1,
    color: colors.text,
    ...typography.bodyStrong
  },
  rowDetail: {
    color: colors.textMuted,
    ...typography.body
  },
  rowHint: {
    color: colors.primaryAction,
    ...typography.label
  },
  rowActions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  inlineAction: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primaryAction,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs
  },
  inlineActionText: {
    color: colors.primaryAction,
    ...typography.label
  },
  inlineDangerAction: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.danger,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs
  },
  inlineDangerActionText: {
    color: colors.danger,
    ...typography.label
  },
  actionPressed: {
    opacity: 0.8
  },
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs
  },
  badgePositive: {
    backgroundColor: "rgba(132, 244, 140, 0.18)"
  },
  badgeWarn: {
    backgroundColor: "rgba(242, 212, 107, 0.18)"
  },
  badgeNeutral: {
    backgroundColor: "rgba(103, 212, 255, 0.14)"
  },
  badgeText: {
    color: colors.text,
    ...typography.label
  },
  auditOperationBadge: {
    backgroundColor: "rgba(200, 255, 46, 0.18)",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs
  },
  auditOperationBadgeText: {
    color: colors.primaryAction,
    ...typography.label
  },
  timestamp: {
    color: colors.textMuted,
    ...typography.valueSmall
  },
  snapshotStack: {
    gap: spacing.sm
  },
  snapshotBlock: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs
  },
  snapshotLabel: {
    color: colors.textSubtle,
    ...typography.label
  },
  snapshotValue: {
    color: colors.textMuted,
    ...typography.body
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.xl,
    backgroundColor: "rgba(0, 8, 24, 0.72)"
  },
  modalCard: {
    gap: spacing.md
  },
  modalTitle: {
    color: colors.text,
    ...typography.bodyStrong
  },
  modalSummary: {
    color: colors.textMuted,
    ...typography.body
  },
  formGrid: {
    gap: spacing.md
  },
  formField: {
    gap: spacing.xs
  },
  fieldLabel: {
    color: colors.text,
    ...typography.label
  },
  formInput: {
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    color: colors.text,
    backgroundColor: colors.surfaceElevated,
    ...typography.body
  },
  modalActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    justifyContent: "flex-end"
  },
  dangerAction: {
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceMuted
  },
  dangerActionText: {
    color: colors.danger,
    ...typography.label
  },
  primaryAction: {
    backgroundColor: colors.primaryAction,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm
  },
  primaryActionText: {
    color: colors.primaryActionText,
    ...typography.label
  },
  secondaryAction: {
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm
  },
  secondaryActionText: {
    color: colors.text,
    ...typography.label
  }
});