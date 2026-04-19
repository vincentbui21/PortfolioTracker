import { useIsFocused } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { GlassCard } from "@/src/components/glass-card";
import { MoneyText } from "@/src/components/money-text";
import { Screen } from "@/src/components/screen";
import { TrustStrip } from "@/src/components/trust-strip";
import { useReducedMotion } from "@/src/hooks/use-reduced-motion";
import {
  buildSpendingAllocationBreakdown,
  calculateRemainingAllowance,
  calculateSpentForMonth,
  formatBudgetMonthLabel,
  getSpendingEntriesForMonth,
  shiftBudgetMonthKey,
  type SpendingEntry
} from "@/src/state/spending-budget";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { breakpoints, colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";

export default function SpendingScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isExpanded = width >= breakpoints.expanded;
  const isReducedMotionEnabled = useReducedMotion();

  const monthlyAllowances = usePortfolioStore((state) => state.monthlyAllowances);
  const selectedBudgetMonth = usePortfolioStore((state) => state.selectedBudgetMonth);
  const spendingEntries = usePortfolioStore((state) => state.spendingEntries);
  const setSelectedBudgetMonth = usePortfolioStore((state) => state.setSelectedBudgetMonth);
  const saveMonthlyAllowance = usePortfolioStore((state) => state.saveMonthlyAllowance);
  const removeSpendingEntry = usePortfolioStore((state) => state.removeSpendingEntry);

  const [budgetAllowanceInput, setBudgetAllowanceInput] = useState("");
  const [budgetFeedback, setBudgetFeedback] = useState<string | null>(null);
  const [budgetFeedbackIsError, setBudgetFeedbackIsError] = useState(false);
  const [expenseFeedback, setExpenseFeedback] = useState<string | null>(null);
  const [expenseFeedbackIsError, setExpenseFeedbackIsError] = useState(false);
  const [selectedExpenseEntry, setSelectedExpenseEntry] = useState<SpendingEntry | null>(null);
  const [isDeleteConfirming, setDeleteConfirming] = useState(false);
  const [isHistoryExpanded, setHistoryExpanded] = useState(false);
  const [isAllowanceModalVisible, setAllowanceModalVisible] = useState(false);
  const [allocationChartPage, setAllocationChartPage] = useState(0);
  const [selectedAllocationTag, setSelectedAllocationTag] = useState<string | null>(null);

  const currentMonthSpent = useMemo(() => calculateSpentForMonth(spendingEntries, selectedBudgetMonth), [selectedBudgetMonth, spendingEntries]);
  const currentMonthEntries = useMemo(() => getSpendingEntriesForMonth(spendingEntries, selectedBudgetMonth), [selectedBudgetMonth, spendingEntries]);
  const budgetSummary = useMemo(() => calculateRemainingAllowance({
    monthlyAllowances,
    monthKey: selectedBudgetMonth,
    spentAmount: currentMonthSpent
  }), [currentMonthSpent, monthlyAllowances, selectedBudgetMonth]);
  const selectedBudgetMonthLabel = useMemo(() => formatBudgetMonthLabel(selectedBudgetMonth), [selectedBudgetMonth]);
  const remainingBudgetTone = budgetSummary.remaining !== null && budgetSummary.remaining < 0 ? "loss" : "gain";
  const remainingBudgetLabel = budgetSummary.remaining !== null && budgetSummary.remaining < 0 ? "Over budget" : "Remaining";
  const allocationBreakdown = useMemo(() => buildSpendingAllocationBreakdown(currentMonthEntries), [currentMonthEntries]);
  const allocationChartWidth = Math.min(Math.max(width - 92, 240), 360);
  const visibleHistoryEntries = useMemo(
    () => (isHistoryExpanded ? currentMonthEntries : currentMonthEntries.slice(0, 10)),
    [currentMonthEntries, isHistoryExpanded]
  );

  useEffect(() => {
    const storedAllowance = monthlyAllowances[selectedBudgetMonth];
    setBudgetAllowanceInput(Number.isFinite(storedAllowance) ? formatCurrencyInput(storedAllowance) : "");
  }, [monthlyAllowances, selectedBudgetMonth]);

  useEffect(() => {
    setHistoryExpanded(false);
    setSelectedExpenseEntry(null);
    setDeleteConfirming(false);
    setAllocationChartPage(0);
    setSelectedAllocationTag(null);
  }, [selectedBudgetMonth]);

  useEffect(() => {
    if (allocationBreakdown.length === 0) {
      setSelectedAllocationTag(null);
      return;
    }

    setSelectedAllocationTag((current) => (
      current && allocationBreakdown.some((item) => item.tag === current)
        ? current
        : allocationBreakdown[0]?.tag ?? null
    ));
  }, [allocationBreakdown]);

  async function handleSaveMonthlyAllowance() {
    const normalizedAmount = parseCurrencyInput(budgetAllowanceInput);
    const result = await saveMonthlyAllowance({
      monthKey: selectedBudgetMonth,
      amount: normalizedAmount
    });

    setBudgetFeedback(result.message);
    setBudgetFeedbackIsError(!result.success);

    if (result.success) {
      setBudgetAllowanceInput(formatCurrencyInput(normalizedAmount));
      setAllowanceModalVisible(false);
    }
  }

  function handleOpenNewExpenseScreen() {
    setExpenseFeedback(null);
    setExpenseFeedbackIsError(false);
    router.push({ pathname: "/expense-entry", params: { monthKey: selectedBudgetMonth } });
  }

  function handleOpenExpenseActions(entry: SpendingEntry) {
    setDeleteConfirming(false);
    setSelectedExpenseEntry(entry);
  }

  function handleStartEditExpense(entry: SpendingEntry) {
    setDeleteConfirming(false);
    setSelectedExpenseEntry(null);
    router.push({ pathname: "/expense-entry", params: { monthKey: selectedBudgetMonth, entryId: entry.id } });
  }

  async function handleConfirmDeleteExpense(entryId: string) {
    const result = await removeSpendingEntry(entryId);
    setExpenseFeedback(result.message);
    setExpenseFeedbackIsError(!result.success);

    if (result.success) {
      setSelectedExpenseEntry(null);
      setDeleteConfirming(false);
    }
  }

  return (
    <Screen
      eyebrow="Spending"
      title="Budget planner"
      subtitle="Keep your monthly allowance separate from the portfolio home view."
      showHeader={false}
    >
      <ScrollView contentContainerStyle={[styles.content, isExpanded && styles.contentExpanded]} showsVerticalScrollIndicator={false}>
        <AnimatedSection trigger={`trust-${selectedBudgetMonth}`} isReducedMotionEnabled={isReducedMotionEnabled}>
          <TrustStrip />
        </AnimatedSection>

        <AnimatedSection trigger={`header-${selectedBudgetMonth}`} delayMs={40} isReducedMotionEnabled={isReducedMotionEnabled}>
          <View style={styles.pageHeader}>
            <Text style={styles.pageEyebrow}>Spending</Text>
            <Text style={styles.pageTitle}>Budget planner</Text>
            <Text style={styles.pageSubtitle}>Keep your monthly allowance separate from the portfolio home view.</Text>
          </View>
        </AnimatedSection>

        <AnimatedSection trigger={`allocation-${selectedBudgetMonth}-${currentMonthEntries.length}`} delayMs={60} isReducedMotionEnabled={isReducedMotionEnabled}>
          <GlassCard style={styles.card}>
            <View style={styles.historyHeader}>
              <View style={styles.historyTextWrap}>
                <Text style={styles.cardTitle}>Spending allocation by tag</Text>
                <Text style={styles.cardBody}>
                  {allocationBreakdown.length === 0
                    ? `Add tagged expenses for ${selectedBudgetMonthLabel} to unlock the category view.`
                    : allocationChartPage === 0
                      ? `Track how much of your ${selectedBudgetMonthLabel} budget has been used.`
                      : `See which categories make up your ${selectedBudgetMonthLabel} spending mix.`}
                </Text>
              </View>
              <Text style={styles.historyMeta}>{allocationBreakdown.length === 0 ? "Waiting" : `${allocationChartPage + 1}/2`}</Text>
            </View>

            {allocationBreakdown.length === 0 ? (
              <Text style={styles.emptyState}>No tagged expenses recorded for {selectedBudgetMonthLabel} yet. Add a few entries to generate the chart and summary.</Text>
            ) : (
              <View style={styles.placeholderList}>
                <View style={styles.allocationChartWrap}>
                  <ScrollView
                    horizontal
                    pagingEnabled
                    nestedScrollEnabled
                    showsHorizontalScrollIndicator={false}
                    decelerationRate="fast"
                    snapToInterval={allocationChartWidth}
                    snapToAlignment="start"
                    onMomentumScrollEnd={(event) => {
                      const nextPage = Math.round(event.nativeEvent.contentOffset.x / allocationChartWidth);
                      setAllocationChartPage(nextPage);
                    }}
                    contentContainerStyle={styles.chartPagerContent}
                    style={styles.chartPager}
                  >
                    <View style={[styles.chartSlide, { width: allocationChartWidth }]}>
                      <AllocationPieChart
                        items={allocationBreakdown}
                        totalAmount={currentMonthSpent}
                        allowance={budgetSummary.allowance}
                        remainingAmount={budgetSummary.remaining}
                        variant="amount"
                        selectedTag={selectedAllocationTag}
                        onSelectTag={setSelectedAllocationTag}
                      />
                    </View>
                    <View style={[styles.chartSlide, { width: allocationChartWidth }]}>
                      <AllocationPieChart
                        items={allocationBreakdown}
                        totalAmount={currentMonthSpent}
                        allowance={budgetSummary.allowance}
                        remainingAmount={budgetSummary.remaining}
                        variant="share"
                        selectedTag={selectedAllocationTag}
                        onSelectTag={setSelectedAllocationTag}
                      />
                    </View>
                  </ScrollView>
                </View>

                <View style={styles.chartDots}>
                  {[0, 1].map((page) => (
                    <View key={`dot-${page}`} style={[styles.chartDot, allocationChartPage === page ? styles.chartDotActive : undefined]} />
                  ))}
                </View>

                {allocationChartPage === 0 ? (
                  <>
                    <View style={styles.placeholderRow}>
                      <View style={styles.placeholderLabelRow}>
                        <View style={styles.legendMainRow}>
                          <View style={[styles.legendSwatch, { backgroundColor: (budgetSummary.remaining ?? 0) < 0 ? colors.loss : colors.primaryAction }]} />
                          <View style={styles.allocationLabelStack}>
                            <Text style={styles.placeholderLabel}>Spent</Text>
                            <Text style={styles.allocationAmount}>Used this month</Text>
                          </View>
                        </View>
                        <Text style={styles.placeholderPercent}>{formatCurrencyNumber(currentMonthSpent)} ₫</Text>
                      </View>
                    </View>

                    {budgetSummary.allowance !== null ? (
                      <View style={styles.placeholderRow}>
                        <View style={styles.placeholderLabelRow}>
                          <View style={styles.legendMainRow}>
                            <View style={[styles.legendSwatch, { backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.divider }]} />
                            <View style={styles.allocationLabelStack}>
                              <Text style={styles.placeholderLabel}>{(budgetSummary.remaining ?? 0) < 0 ? "Budget cap" : "Remaining"}</Text>
                              <Text style={styles.allocationAmount}>{(budgetSummary.remaining ?? 0) < 0 ? "Current monthly allowance" : "Left to spend"}</Text>
                            </View>
                          </View>
                          <Text style={styles.placeholderPercent}>{formatCurrencyNumber(Math.max(0, budgetSummary.remaining ?? 0))} ₫</Text>
                        </View>
                      </View>
                    ) : null}
                  </>
                ) : allocationBreakdown.map((item, index) => {
                  const isSelected = selectedAllocationTag === item.tag;

                  return (
                    <Pressable
                      key={item.tag}
                      onPress={() => setSelectedAllocationTag(item.tag)}
                      style={({ pressed }) => [styles.placeholderRow, isSelected ? styles.placeholderRowSelected : undefined, pressed ? styles.actionPressed : undefined]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`${item.tag} ${item.percent}%${isSelected ? ", selected" : ""}`}
                    >
                      <View style={styles.placeholderLabelRow}>
                        <View style={styles.legendMainRow}>
                          <View style={[styles.legendSwatch, { backgroundColor: getSpendingChartColor(index) }]} />
                          <View style={styles.allocationLabelStack}>
                            <Text style={styles.placeholderLabel}>{item.tag}</Text>
                            <Text style={styles.allocationAmount}>{formatCurrencyNumber(item.amount)} ₫ spent</Text>
                          </View>
                          {isSelected ? <Text style={styles.legendSelectedCue}>Selected •</Text> : <Text style={styles.legendSelectedPlaceholder}>•</Text>}
                        </View>
                        <Text style={styles.placeholderPercent}>{item.percent}%</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </GlassCard>
        </AnimatedSection>

        <AnimatedSection
          trigger={`budget-${selectedBudgetMonth}-${budgetSummary.allowance ?? "none"}-${budgetSummary.remaining ?? "none"}`}
          delayMs={110}
          isReducedMotionEnabled={isReducedMotionEnabled}
        >
          <GlassCard
            style={styles.card}
            accessible
            accessibilityRole="summary"
            accessibilityLabel={`Monthly allowance for ${selectedBudgetMonthLabel}. ${budgetSummary.allowance === null ? "No allowance set yet." : `Allowance ${formatCurrencyValue(budgetSummary.allowance)}. ${remainingBudgetLabel} ${formatCurrencyValue(Math.abs(budgetSummary.remaining ?? 0))}.`}`}
            accessibilityHint="Review the month summary and tap the allowance box to update it."
          >
            <View style={styles.monthControlRow}>
              <Pressable
                onPress={() => setSelectedBudgetMonth(shiftBudgetMonthKey(selectedBudgetMonth, -1))}
                style={({ pressed }) => [styles.monthButton, pressed ? styles.actionPressed : undefined]}
                accessibilityRole="button"
                accessibilityLabel="Show previous month budget"
              >
                <Text style={styles.monthButtonText}>← Prev</Text>
              </Pressable>

              <Text style={styles.monthLabel}>{selectedBudgetMonthLabel}</Text>

              <Pressable
                onPress={() => setSelectedBudgetMonth(shiftBudgetMonthKey(selectedBudgetMonth, 1))}
                style={({ pressed }) => [styles.monthButton, pressed ? styles.actionPressed : undefined]}
                accessibilityRole="button"
                accessibilityLabel="Show next month budget"
              >
                <Text style={styles.monthButtonText}>Next →</Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                setBudgetFeedback(null);
                setAllowanceModalVisible(true);
              }}
              style={({ pressed }) => [styles.allowancePressable, pressed ? styles.actionPressed : undefined]}
              accessibilityRole="button"
              accessibilityLabel={budgetSummary.allowance === null ? "Set monthly allowance" : "Update monthly allowance"}
            >
              <Text style={styles.statLabel}>Monthly allowance</Text>
              <MoneyText variant="medium" tone={budgetSummary.allowance === null ? "muted" : "default"}>
                {budgetSummary.allowance === null ? "Set monthly allowance" : `${formatCurrencyNumber(budgetSummary.allowance)} ₫`}
              </MoneyText>
            </Pressable>

            <View style={styles.summaryRow}>
              <View style={[styles.statCard, styles.summaryCardHalf]}>
                <Text style={styles.statLabel}>Spent</Text>
                <MoneyText variant="medium" tone="muted">{`${formatCurrencyNumber(budgetSummary.spent)} ₫`}</MoneyText>
              </View>

              <View style={[styles.statCard, styles.summaryCardHalf]}>
                <Text style={styles.statLabel}>{remainingBudgetLabel}</Text>
                <MoneyText variant="medium" tone={budgetSummary.remaining === null ? "muted" : remainingBudgetTone}>
                  {budgetSummary.remaining === null ? "Waiting for budget" : `${formatCurrencyNumber(Math.abs(budgetSummary.remaining))} ₫`}
                </MoneyText>
              </View>
            </View>

            {budgetFeedback ? <Text style={[styles.feedbackText, budgetFeedbackIsError && { color: colors.loss }]}>Status: {budgetFeedback}</Text> : null}
          </GlassCard>
        </AnimatedSection>

        <AnimatedSection trigger={`history-${selectedBudgetMonth}-${currentMonthEntries.length}`} delayMs={145} isReducedMotionEnabled={isReducedMotionEnabled}>
          <GlassCard style={styles.card}>
            <View style={styles.historyHeader}>
              <Text style={styles.cardTitle}>Spending history</Text>

              <Pressable
                onPress={handleOpenNewExpenseScreen}
                style={({ pressed }) => [styles.smallPrimaryAction, styles.historyTopAction, pressed ? styles.actionPressed : undefined]}
                accessibilityRole="button"
                accessibilityLabel="Add a new expense"
              >
                <Text style={styles.primaryActionText}>+ Add expense</Text>
              </Pressable>
            </View>

            {currentMonthEntries.length === 0 ? (
              <Text style={styles.emptyState}>No expenses recorded for {selectedBudgetMonthLabel} yet. Tap Add expense to create the first one.</Text>
            ) : (
              <View style={styles.historyList}>
                {visibleHistoryEntries.map((entry) => (
                  <Pressable
                    key={entry.id}
                    onPress={() => handleOpenExpenseActions(entry)}
                    style={({ pressed }) => [styles.entryCard, styles.historyCardPressable, pressed ? styles.actionPressed : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel={`Open actions for ${entry.tag} expense from ${entry.date}`}
                  >
                    <View style={styles.entryHeader}>
                      <View style={styles.entryTextWrap}>
                        <View style={styles.historyTagPill}>
                          <Text style={styles.historyTagText}>{entry.tag}</Text>
                        </View>
                        <Text style={styles.entryDate}>{formatExpenseDate(entry.date)}</Text>
                      </View>
                      <Text style={styles.historyAmountValue}>{`${formatCurrencyNumber(entry.amount)} ₫`}</Text>
                    </View>

                    <Text style={styles.entryNote}>{entry.note}</Text>
                  </Pressable>
                ))}

                {currentMonthEntries.length > 10 && !isHistoryExpanded ? (
                  <Pressable
                    onPress={() => setHistoryExpanded(true)}
                    style={({ pressed }) => [styles.secondaryAction, styles.readMoreAction, pressed ? styles.actionPressed : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel="Read more spending records"
                  >
                    <Text style={styles.secondaryActionText}>Read more</Text>
                  </Pressable>
                ) : null}
              </View>
            )}

            {expenseFeedback ? <Text style={[styles.feedbackText, expenseFeedbackIsError && { color: colors.loss }]}>Status: {expenseFeedback}</Text> : null}
          </GlassCard>
        </AnimatedSection>
      </ScrollView>

      <Modal animationType="fade" transparent visible={isAllowanceModalVisible} onRequestClose={() => setAllowanceModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <GlassCard style={styles.modalCard}>
            <Text style={styles.cardTitle}>Update monthly allowance</Text>
            <Text style={styles.cardBody}>Set the allowance for {selectedBudgetMonthLabel}.</Text>

            <TextInput
              value={budgetAllowanceInput}
              onChangeText={(value) => {
                setBudgetAllowanceInput(formatCurrencyInput(value));
                if (budgetFeedback) {
                  setBudgetFeedback(null);
                }
              }}
              placeholder="Enter monthly allowance"
              placeholderTextColor={colors.textSubtle}
              keyboardType={Platform.OS === "ios" ? "number-pad" : "numeric"}
              style={styles.input}
              accessibilityLabel={`Monthly allowance input for ${selectedBudgetMonthLabel}`}
            />

            {budgetFeedback ? <Text style={[styles.feedbackText, budgetFeedbackIsError && { color: colors.loss }]}>Status: {budgetFeedback}</Text> : null}

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => {
                  void handleSaveMonthlyAllowance();
                }}
                style={({ pressed }) => [styles.primaryAction, styles.modalActionButton, pressed ? styles.actionPressed : undefined]}
                accessibilityRole="button"
                accessibilityLabel={budgetSummary.allowance === null ? "Save monthly allowance" : "Update monthly allowance"}
              >
                <Text style={styles.primaryActionText}>{budgetSummary.allowance === null ? "Save" : "Update"}</Text>
              </Pressable>

              <Pressable
                onPress={() => setAllowanceModalVisible(false)}
                style={({ pressed }) => [styles.secondaryAction, styles.modalActionButton, pressed ? styles.actionPressed : undefined]}
                accessibilityRole="button"
                accessibilityLabel="Close allowance editor"
              >
                <Text style={styles.secondaryActionText}>Cancel</Text>
              </Pressable>
            </View>
          </GlassCard>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        transparent
        visible={selectedExpenseEntry !== null}
        onRequestClose={() => {
          setSelectedExpenseEntry(null);
          setDeleteConfirming(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <GlassCard style={styles.modalCard}>
            <Text style={styles.cardTitle}>Expense actions</Text>
            {selectedExpenseEntry ? (
              <View style={styles.modalEntryPreview}>
                <Text style={styles.modalAmountValue}>{`${formatCurrencyNumber(selectedExpenseEntry.amount)} ₫`}</Text>
                <View style={styles.modalMetaRow}>
                  <View style={styles.modalTagPill}>
                    <Text style={styles.modalTagText}>{selectedExpenseEntry.tag}</Text>
                  </View>
                  <Text style={styles.entryDate}>{formatExpenseDate(selectedExpenseEntry.date)}</Text>
                </View>
                <Text style={styles.modalDescriptionText}>{selectedExpenseEntry.note}</Text>
              </View>
            ) : null}

            {isDeleteConfirming ? <Text style={styles.cardBody}>Tap delete again to confirm removing this expense.</Text> : null}

            <View style={styles.recordActionStack}>
              <View style={styles.recordActionRow}>
                <Pressable
                  onPress={() => {
                    if (selectedExpenseEntry) {
                      handleStartEditExpense(selectedExpenseEntry);
                    }
                  }}
                  style={({ pressed }) => [styles.primaryAction, styles.recordActionButton, pressed ? styles.actionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel="Edit selected expense"
                >
                  <Text style={styles.primaryActionText}>Edit</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    if (!selectedExpenseEntry) {
                      return;
                    }

                    if (isDeleteConfirming) {
                      void handleConfirmDeleteExpense(selectedExpenseEntry.id);
                      return;
                    }

                    setDeleteConfirming(true);
                  }}
                  style={({ pressed }) => [styles.secondaryAction, styles.destructiveAction, styles.recordActionButton, pressed ? styles.actionPressed : undefined]}
                  accessibilityRole="button"
                  accessibilityLabel="Delete selected expense"
                >
                  <Text style={styles.destructiveActionText}>{isDeleteConfirming ? "Confirm" : "Delete"}</Text>
                </Pressable>
              </View>

              <Pressable
                onPress={() => {
                  setSelectedExpenseEntry(null);
                  setDeleteConfirming(false);
                }}
                style={({ pressed }) => [styles.secondaryAction, pressed ? styles.actionPressed : undefined]}
                accessibilityRole="button"
                accessibilityLabel="Close expense actions"
              >
                <Text style={styles.secondaryActionText}>Cancel</Text>
              </Pressable>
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
  durationMs = 420,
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
  const fromValue = options?.fromValue ?? 0;
  const progress = useMemo(() => new Animated.Value(fromValue), [fromValue]);
  const delayMs = options?.delayMs ?? 0;
  const durationMs = options?.durationMs ?? 420;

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
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) }
    ]
  };
}

function formatCurrencyNumber(value: number, options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }) {
  return value.toLocaleString("vi-VN", {
    minimumFractionDigits: options?.minimumFractionDigits ?? 0,
    maximumFractionDigits: options?.maximumFractionDigits ?? 0
  });
}

function formatCurrencyValue(value: number) {
  return `${formatCurrencyNumber(value)} ₫`;
}

function formatExpenseDate(value: string) {
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    return value;
  }

  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

function formatCurrencyInput(value: string | number) {
  const normalizedValue = typeof value === "number" ? String(Math.trunc(value)) : value;
  const digitsOnly = normalizedValue.replace(/[^\d]/g, "");

  if (!digitsOnly) {
    return "";
  }

  const wholePart = digitsOnly.replace(/^0+(?=\d)/, "") || "0";
  return Number(wholePart).toLocaleString("vi-VN", { maximumFractionDigits: 0 });
}

function parseCurrencyInput(value: string) {
  const digitsOnly = value.replace(/[^\d]/g, "");

  if (!digitsOnly) {
    return 0;
  }

  const parsed = Number(digitsOnly);
  return Number.isFinite(parsed) ? parsed : 0;
}

function AllocationPieChart({
  items,
  totalAmount,
  allowance,
  remainingAmount,
  variant,
  selectedTag,
  onSelectTag
}: {
  items: Array<{ tag: string; percent: number }>;
  totalAmount: number;
  allowance: number | null;
  remainingAmount: number | null;
  variant: "amount" | "share";
  selectedTag: string | null;
  onSelectTag: (tag: string) => void;
}) {
  const chartSize = 212;
  const outerRadius = 82;
  const innerRadius = 46;
  const segments = createSpendingAllocationSegments(items, selectedTag);
  const selectedSegment = segments.find((segment) => segment.isSelected) ?? segments[0] ?? null;
  const spentPercent = allowance && allowance > 0 ? Math.max(0, Math.min((totalAmount / allowance) * 100, 100)) : 0;
  const progressEndAngle = -90 + (spentPercent / 100) * 360;
  const progressColor = remainingAmount !== null && remainingAmount < 0 ? colors.loss : colors.primaryAction;

  return (
    <View style={styles.pieChartContainer}>
      <Svg width={chartSize} height={chartSize} viewBox={`0 0 ${chartSize} ${chartSize}`} accessibilityRole="image" accessibilityLabel="Monthly spending allocation pie chart by tag">
        <Circle cx={chartSize / 2} cy={chartSize / 2} r={outerRadius} fill={colors.surfaceMuted} />
        {variant === "share"
          ? segments.map((segment, index) => (
              <Path
                key={`${segment.tag}-${index}`}
                d={describePieWedgePath(chartSize / 2, chartSize / 2, segment.isSelected ? outerRadius + 6 : outerRadius, segment.startAngle, segment.endAngle)}
                fill={segment.color}
                stroke={segment.isSelected ? colors.text : colors.surfaceElevated}
                strokeWidth={segment.isSelected ? 4 : 2}
                onPress={Platform.OS === "web" ? undefined : () => onSelectTag(segment.tag)}
              />
            ))
          : spentPercent > 0 ? (
              <Path
                d={describePieWedgePath(chartSize / 2, chartSize / 2, outerRadius, -90, progressEndAngle)}
                fill={progressColor}
                stroke={colors.surfaceElevated}
                strokeWidth={2}
              />
            ) : null}
        <Circle cx={chartSize / 2} cy={chartSize / 2} r={innerRadius} fill={colors.surfaceElevated} />
      </Svg>

      <View style={styles.pieChartCenter}>
        <Text style={styles.pieChartEyebrow}>{variant === "share" ? "Selected" : "Monthly spend"}</Text>
        <Text
          style={styles.pieChartValue}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.65}
        >
          {variant === "share" ? (selectedSegment?.tag ?? "Mix") : `${formatCurrencyNumber(totalAmount)} ₫`}
        </Text>
        {variant === "share" && selectedSegment ? <Text style={styles.pieChartPercent}>{selectedSegment.percent}%</Text> : null}
      </View>
    </View>
  );
}

function getSpendingChartColor(index: number) {
  const palette = [colors.primaryAction, "#67D4FF", "#F2D46B", "#F99A4A", "#C084FC", "#FB7185", "#34D399", "#FBBF24"];
  return palette[index % palette.length];
}

function createSpendingAllocationSegments(items: Array<{ tag: string; percent: number }>, selectedTag: string | null) {
  let runningAngle = -90;

  return items.map((item, index) => {
    const sweep = (item.percent / 100) * 360;
    const segment = {
      ...item,
      startAngle: runningAngle,
      endAngle: runningAngle + sweep,
      color: getSpendingChartColor(index),
      isSelected: selectedTag ? item.tag === selectedTag : index === 0
    };

    runningAngle += sweep;
    return segment;
  });
}

function polarToCartesian(cx: number, cy: number, radiusValue: number, angleDeg: number) {
  const radians = (Math.PI / 180) * angleDeg;

  return {
    x: cx + radiusValue * Math.cos(radians),
    y: cy + radiusValue * Math.sin(radians)
  };
}

function describePieWedgePath(cx: number, cy: number, radiusValue: number, startAngle: number, endAngle: number) {
  const sweep = endAngle - startAngle;

  if (Math.abs(sweep) >= 359.99) {
    return [
      `M ${cx} ${cy}`,
      `m 0 ${-radiusValue}`,
      `a ${radiusValue} ${radiusValue} 0 1 1 0 ${radiusValue * 2}`,
      `a ${radiusValue} ${radiusValue} 0 1 1 0 ${-radiusValue * 2}`,
      "Z"
    ].join(" ");
  }

  const start = polarToCartesian(cx, cy, radiusValue, startAngle);
  const end = polarToCartesian(cx, cy, radiusValue, endAngle);
  const largeArc = sweep > 180 ? 1 : 0;

  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${radiusValue} ${radiusValue} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

function buildDefaultExpenseDate(monthKey: string) {
  const today = new Date();
  const todayMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;

  if (monthKey === todayMonthKey) {
    return `${todayMonthKey}-${String(today.getDate()).padStart(2, "0")}`;
  }

  return `${monthKey}-01`;
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl
  },
  contentExpanded: {
    paddingBottom: spacing.xxxl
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
    maxWidth: 480,
    ...typography.body
  },
  card: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceElevated,
    gap: spacing.md
  },
  infoCard: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    gap: spacing.sm
  },
  cardTitle: {
    color: colors.text,
    ...typography.section
  },
  cardBody: {
    color: colors.textMuted,
    ...typography.body
  },
  allowancePressable: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.gain,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.xs
  },
  monthControlRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap"
  },
  monthButton: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center"
  },
  monthButtonText: {
    color: colors.text,
    ...typography.label
  },
  monthLabel: {
    color: colors.primaryAction,
    ...typography.bodyStrong
  },
  emptyState: {
    color: colors.textMuted,
    ...typography.body
  },
  inputStack: {
    gap: spacing.sm
  },
  inputRow: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap",
    alignItems: "center"
  },
  input: {
    flex: 1,
    minWidth: 180,
    minHeight: touchTargets.minimum,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    color: colors.text,
    paddingHorizontal: spacing.md,
    ...typography.body
  },
  noteInput: {
    minHeight: 92,
    paddingVertical: spacing.sm,
    textAlignVertical: "top"
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs
  },
  tagChip: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center"
  },
  tagChipSelected: {
    borderColor: colors.primaryAction,
    backgroundColor: colors.primaryAction
  },
  tagChipText: {
    color: colors.text,
    ...typography.label
  },
  tagChipTextSelected: {
    color: colors.primaryActionText
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    alignItems: "center"
  },
  primaryAction: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.primaryAction,
    alignItems: "center",
    justifyContent: "center"
  },
  smallPrimaryAction: {
    minHeight: 38,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.primaryAction,
    alignItems: "center",
    justifyContent: "center"
  },
  secondaryAction: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center"
  },
  secondaryActionText: {
    color: colors.text,
    ...typography.label
  },
  primaryActionText: {
    color: colors.primaryActionText,
    ...typography.label
  },
  actionPressed: {
    transform: [{ scale: 0.98 }]
  },
  destructiveAction: {
    borderColor: colors.loss,
    backgroundColor: colors.surfaceMuted
  },
  destructiveActionText: {
    color: colors.loss,
    ...typography.label
  },
  feedbackText: {
    color: colors.textMuted,
    ...typography.body
  },
  summaryRow: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "nowrap",
    alignItems: "stretch"
  },
  summaryCardHalf: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0
  },
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    alignItems: "flex-start",
    flexWrap: "wrap"
  },
  historyTextWrap: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 220
  },
  historyTopAction: {
    alignSelf: "flex-start"
  },
  historyMeta: {
    color: colors.primaryAction,
    ...typography.label
  },
  placeholderList: {
    gap: spacing.sm
  },
  allocationChartWrap: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    justifyContent: "center"
  },
  chartPager: {
    width: "100%"
  },
  chartPagerContent: {
    flexDirection: "row"
  },
  chartSlide: {
    alignItems: "center",
    justifyContent: "center"
  },
  chartDots: {
    flexDirection: "row",
    alignSelf: "center",
    gap: spacing.xs
  },
  chartDot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.divider
  },
  chartDotActive: {
    width: 18,
    backgroundColor: colors.primaryAction
  },
  pieChartContainer: {
    width: 212,
    height: 212,
    alignItems: "center",
    justifyContent: "center"
  },
  pieChartCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    maxWidth: 132,
    pointerEvents: "none"
  },
  pieChartEyebrow: {
    color: "#EAF1FF",
    textShadowColor: "rgba(5, 8, 22, 0.85)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
    ...typography.caption
  },
  pieChartValue: {
    color: "#FFFFFF",
    textAlign: "center",
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "800",
    textShadowColor: "rgba(5, 8, 22, 0.9)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8
  },
  pieChartPercent: {
    color: colors.primaryAction,
    textAlign: "center",
    ...typography.caption
  },
  placeholderRow: {
    gap: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  placeholderRowSelected: {
    borderColor: colors.primaryAction,
    backgroundColor: colors.surface
  },
  placeholderLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
    alignItems: "center"
  },
  legendMainRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flex: 1,
    minWidth: 0
  },
  legendSwatch: {
    width: 12,
    height: 12,
    borderRadius: radius.pill
  },
  legendSelectedCue: {
    color: colors.primaryAction,
    ...typography.caption
  },
  legendSelectedPlaceholder: {
    color: colors.textSubtle,
    ...typography.caption
  },
  allocationLabelStack: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 0
  },
  placeholderLabel: {
    color: colors.text,
    ...typography.bodyStrong
  },
  allocationAmount: {
    color: colors.textMuted,
    ...typography.caption
  },
  placeholderPercent: {
    color: colors.text,
    ...typography.label
  },
  historyList: {
    gap: spacing.sm
  },
  entryCard: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
    gap: spacing.sm
  },
  historyCardPressable: {
    width: "100%"
  },
  entryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    alignItems: "center"
  },
  entryTextWrap: {
    flex: 1,
    gap: spacing.xs
  },
  entryTag: {
    color: colors.primaryAction,
    ...typography.bodyStrong
  },
  historyTagPill: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.divider
  },
  historyTagText: {
    color: colors.primaryAction,
    ...typography.label
  },
  historyAmountValue: {
    color: colors.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "800",
    textAlign: "right",
    alignSelf: "center"
  },
  entryDate: {
    color: colors.textMuted,
    ...typography.label
  },
  entryNote: {
    color: colors.text,
    ...typography.body
  },
  confirmationBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.loss,
    backgroundColor: colors.surfaceElevated,
    padding: spacing.sm,
    gap: spacing.sm
  },
  confirmationText: {
    color: colors.textMuted,
    ...typography.body
  },
  confirmDeleteAction: {
    alignSelf: "flex-start"
  },
  statCard: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs
  },
  statLabel: {
    color: colors.textMuted,
    ...typography.label
  },
  infoNote: {
    color: colors.primaryAction,
    ...typography.body
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(7, 10, 18, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl
  },
  modalCard: {
    width: "100%",
    maxWidth: 560,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.primaryAction,
    backgroundColor: "rgba(12, 20, 39, 0.98)",
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
    alignSelf: "center",
    overflow: "hidden"
  },
  modalActions: {
    flexDirection: "column",
    gap: spacing.sm,
    alignItems: "stretch",
    width: "100%",
    marginTop: spacing.sm,
    paddingBottom: spacing.xs
  },
  modalActionButton: {
    width: "100%",
    minWidth: 0
  },
  modalEntryPreview: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
    gap: spacing.sm
  },
  modalDescriptionText: {
    marginTop: spacing.sm,
    color: colors.text,
    ...typography.body
  },
  modalAmountValue: {
    color: colors.text,
    textAlign: "center",
    fontSize: 28,
    lineHeight: 36,
    fontWeight: "800"
  },
  modalMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm
  },
  modalTagPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.divider
  },
  modalTagText: {
    color: colors.primaryAction,
    ...typography.label
  },
  recordActionStack: {
    gap: spacing.sm,
    width: "100%"
  },
  recordActionRow: {
    flexDirection: "row",
    gap: spacing.sm,
    width: "100%"
  },
  recordActionButton: {
    flex: 1,
    minWidth: 0
  },
  readMoreAction: {
    alignSelf: "center",
    minWidth: 140
  }
});
