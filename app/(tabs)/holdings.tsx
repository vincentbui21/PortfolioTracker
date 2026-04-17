import { useIsFocused } from "@react-navigation/native";

import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { HoldingsSkeleton } from "@/src/components/loading-states";
import { MoneyText } from "@/src/components/money-text";
import { TrustStrip } from "@/src/components/trust-strip";
import { formatQuantityForDisplay, type QuantityUnit } from "@/src/data/asset-units";
import { deriveCashPosition } from "@/src/data/cash-interest";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ImageStyle, type TextStyle, type ViewStyle } from "react-native";
import Svg, { Polyline } from "react-native-svg";

import { breakpoints } from "@/src/theme/design-tokens";
import { useReducedMotion } from "@/src/hooks/use-reduced-motion";

type ChartInterval = "YTD" | "1Y" | "3Y" | "5Y" | "10Y";

type HistoryPoint = {
  value: number;
};

const SUPPORTED_INTERVALS: ChartInterval[] = ["YTD", "1Y", "3Y", "5Y", "10Y"];

const INTERVAL_META: Record<ChartInterval, { label: string; points: number; trendScale: number; waveScale: number }> = {
  YTD: {
    label: "YTD",
    points: 10,
    trendScale: 0.04,
    waveScale: 0.008
  },
  "1Y": {
    label: "1Y",
    points: 12,
    trendScale: 0.06,
    waveScale: 0.01
  },
  "3Y": {
    label: "3Y",
    points: 13,
    trendScale: 0.09,
    waveScale: 0.015
  },
  "5Y": {
    label: "5Y",
    points: 14,
    trendScale: 0.12,
    waveScale: 0.02
  },
  "10Y": {
    label: "10Y",
    points: 18,
    trendScale: 0.2,
    waveScale: 0.03
  }
};

export default function HoldingsScreen() {
  const holdings = usePortfolioStore((state) => state.holdings);
  const isLoading = usePortfolioStore((state) => state.isLoading);
  const isRefreshing = usePortfolioStore((state) => state.isRefreshing);
  const isOffline = usePortfolioStore((state) => state.isOffline);
  const transactions = usePortfolioStore((state) => state.transactions);
  const sellTransactions = usePortfolioStore((state) => state.sellTransactions);
  const cashMaturityDecisions = usePortfolioStore((state) => state.cashMaturityDecisions);
  const refreshPortfolio = usePortfolioStore((state) => state.refreshPortfolio);
  const pricingStatusMessage = usePortfolioStore((state) => state.pricingStatusMessage);
  const refreshError = usePortfolioStore((state) => state.refreshError);
  const lastUpdatedAt = usePortfolioStore((state) => state.lastUpdatedAt);
  const [selectedInterval, setSelectedInterval] = useState<ChartInterval>("YTD");
  const [selectedCashLine, setSelectedCashLine] = useState<ReturnType<typeof deriveCashPosition>["maturitySchedule"][number] | null>(null);
  const [goldDisplayUnit, setGoldDisplayUnit] = useState<QuantityUnit>("luong");
  const [isGoldUnitModalVisible, setIsGoldUnitModalVisible] = useState(false);
  const { width } = useWindowDimensions();
  const isReducedMotionEnabled = useReducedMotion();
  const isTablet = width >= breakpoints.tablet;
  const isExpanded = width >= breakpoints.expanded;
  const hasAttemptedAutoRefresh = useRef(false);
  const historicalSeriesBySymbol = useMemo(() => buildHistoricalSeriesBySymbol(holdings, selectedInterval), [holdings, selectedInterval]);
  const cashPositionSummary = useMemo(() => deriveCashPosition({
    transactions,
    sellTransactions,
    decisions: cashMaturityDecisions,
    asOfDate: new Date().toISOString().slice(0, 10)
  }), [cashMaturityDecisions, sellTransactions, transactions]);
  const refreshStatusText = refreshError
    ? refreshError
    : pricingStatusMessage
      ? pricingStatusMessage
      : lastUpdatedAt
        ? `Last checked: ${new Date(lastUpdatedAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`
        : "Tap refresh to load the latest prices and NAV.";

  useEffect(() => {
    if (Platform.OS === "web" || isLoading || isRefreshing || isOffline || hasAttemptedAutoRefresh.current) {
      return;
    }

    const needsPriceRefresh = holdings.some((holding) => holding.symbol !== "CASH" && (!Number.isFinite(holding.price) || holding.price <= 0));

    if (needsPriceRefresh) {
      hasAttemptedAutoRefresh.current = true;
      void refreshPortfolio();
    }
  }, [holdings, isLoading, isOffline, isRefreshing, refreshPortfolio]);

  if (isLoading) {
    return (
      <Screen eyebrow="Holdings" title="Positions" subtitle="A starter view for tracking allocations, cost basis, and live valuation.">
        <HoldingsSkeleton />
      </Screen>
    );
  }

  return (
    <Screen
      eyebrow="Holdings"
      title="Positions"
      subtitle="A starter view for tracking allocations, cost basis, and live valuation."
      showHeader={false}
    >
      <ScrollView contentContainerStyle={[styles.content, isExpanded && styles.contentExpanded]} showsVerticalScrollIndicator={false}>
        <AnimatedSection trigger={`trust-${holdings.length}`} isReducedMotionEnabled={isReducedMotionEnabled}>
          <TrustStrip />
        </AnimatedSection>
        <AnimatedSection trigger={`header-${holdings.length}-${selectedInterval}`} delayMs={60} isReducedMotionEnabled={isReducedMotionEnabled}>
          <View style={styles.pageHeader}>
            <Text style={styles.pageEyebrow}>Holdings</Text>
            <Text style={styles.pageTitle}>Positions</Text>
            <Text style={styles.pageSubtitle}>A starter view for tracking allocations, cost basis, and live valuation.</Text>
          </View>
        </AnimatedSection>
        <AnimatedSection trigger={`interval-${selectedInterval}`} delayMs={110} isReducedMotionEnabled={isReducedMotionEnabled}>
          <GlassCard style={styles.intervalCard} accessible accessibilityRole="tablist" accessibilityLabel="Chart interval selector" accessibilityHint="Choose a historical window for asset value and allocation drift.">
          <View style={styles.intervalHeaderRow}>
            <Text style={styles.intervalTitle}>Historical interval</Text>
            <Pressable
              onPress={() => {
                void refreshPortfolio();
              }}
              accessibilityRole="button"
              accessibilityLabel="Refresh prices now"
              style={({ pressed }) => [
                styles.refreshButton,
                isRefreshing ? styles.refreshButtonDisabled : undefined,
                pressed && !isReducedMotionEnabled ? styles.intervalTabPressed : undefined
              ]}
              disabled={isRefreshing}
            >
              {isRefreshing ? (
                <ActivityIndicator size="small" color={colors.primaryActionText} />
              ) : (
                <Text style={styles.refreshButtonGlyph}>↻</Text>
              )}
            </Pressable>
          </View>
          <View style={styles.intervalTabs}>
            {SUPPORTED_INTERVALS.map((interval) => {
              const selected = interval === selectedInterval;

              return (
                <Pressable
                  key={interval}
                  onPress={() => setSelectedInterval(interval)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${INTERVAL_META[interval].label} interval`}
                  style={({ pressed }) => [styles.intervalTab, selected && styles.intervalTabSelected, pressed && !isReducedMotionEnabled ? styles.intervalTabPressed : undefined]}
                >
                  <Text style={[styles.intervalTabText, selected && styles.intervalTabTextSelected]}>{INTERVAL_META[interval].label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.refreshStatus, refreshError ? styles.refreshStatusError : undefined]}>{refreshStatusText}</Text>
          {isReducedMotionEnabled ? <Text style={styles.refreshStatus}>Reduced-motion mode keeps section updates instant and stable.</Text> : null}
        </GlassCard>
        </AnimatedSection>

        {holdings.map((holding, index) => {
          const isCashHolding = holding.symbol === "CASH";
          const normalizedUnitPrice = isCashHolding ? holding.price : normalizeHoldingPriceForDisplay(holding.symbol, holding.price);
          const marketValue = isCashHolding ? cashPositionSummary.currentValue : holding.shares * normalizedUnitPrice;
          const pricingStatusLabel = getPricingStatusLabel(holding.pricingStatus);
          const pricingBadgeTone = getPricingBadgeTone(holding.pricingStatus);
          const pricingNoteText = holding.symbol === "GOLD"
            ? formatGoldPricingNote(holding.pricingNote, holding.price)
            : holding.pricingNote;
          const showPricingNote = Boolean(pricingNoteText)
            && (holding.symbol === "GOLD" || holding.pricingStatus === "delayed" || holding.pricingStatus === "unavailable");
          const history = historicalSeriesBySymbol[holding.symbol] ?? [];
          const latestPriceLabel = holding.symbol === "DCDS" ? "NAV" : holding.symbol === "GOLD" ? "DOJI bid" : "Price";
          const latestPriceValue = normalizedUnitPrice > 0
            ? formatCurrencyValue(
                normalizedUnitPrice,
                holding.symbol === "GOLD"
                  ? { minimumFractionDigits: 0, maximumFractionDigits: 0 }
                  : undefined
              )
            : "--";
          const periodChangePercent = history.length > 1 && history[0].value > 0
            ? ((history[history.length - 1].value - history[0].value) / history[0].value) * 100
            : null;
          const periodTone = periodChangePercent === null ? "default" : periodChangePercent >= 0 ? "gain" : "loss";
          const quantityMetricLabel = isCashHolding ? "Balance" : "Quantity";
          const quantityMetricValue = isCashHolding
            ? formatCurrencyValue(cashPositionSummary.currentValue)
            : formatQuantityForDisplay(holding.symbol, holding.shares, holding.symbol === "GOLD" ? goldDisplayUnit : undefined);
          const cashTimeValue = cashPositionSummary.nextMaturityDate
            ? formatDisplayDate(cashPositionSummary.nextMaturityDate)
            : "No active term";
          const valueTimeLabel = getValueTimeLabel(
            holding.symbol === "GOLD" ? "Gold" : holding.symbol,
            holding.pricingUpdatedAt ?? lastUpdatedAt
          );

          return (
            <AnimatedSection
              key={holding.symbol}
              trigger={`${holding.symbol}-${selectedInterval}-${Math.round(marketValue)}`}
              delayMs={Math.min(160 + index * 55, 380)}
              durationMs={560}
              isReducedMotionEnabled={isReducedMotionEnabled}
            >
              <GlassCard
                style={[styles.card, isTablet && styles.cardTablet]}
                accessible
                accessibilityRole="summary"
                accessibilityLabel={isCashHolding
                  ? `${holding.symbol} ${holding.name}. Allocation ${holding.allocation.toFixed(1)} percent. Total ${formatCurrencyValue(cashPositionSummary.currentValue)}. Estimated return ${formatCurrencyValue(cashPositionSummary.estimatedProfit)}. ${valueTimeLabel}. ${cashPositionSummary.nextMaturityDate ? `Next maturity ${formatDisplayDate(cashPositionSummary.nextMaturityDate)}.` : "No active term."}`
                  : `${holding.symbol} ${holding.name}. ${pricingStatusLabel} ${holding.symbol === "DCDS" ? "daily NAV" : "pricing"}. Allocation ${holding.allocation.toFixed(1)} percent. ${latestPriceLabel} ${latestPriceValue}. ${valueTimeLabel}. Position value ${formatCurrencyValue(marketValue)}.${periodChangePercent === null ? " Historical change unavailable." : ` ${selectedInterval} change ${formatPercentSigned(periodChangePercent)}.`}`}
                accessibilityHint="Holding summary card with pricing and simplified position metrics."
              >
              <View style={styles.cardHeader}>
                <View>
                  <Text style={styles.symbol}>{holding.symbol}</Text>
                  <Text style={styles.name}>{holding.name}</Text>
                  <View style={[styles.pricingBadge, pricingBadgeTone.badge]}>
                    <Text style={[styles.pricingBadgeText, pricingBadgeTone.text]}>
                      {holding.symbol === "DCDS" ? `${pricingStatusLabel} daily NAV` : `${pricingStatusLabel} pricing`}
                    </Text>
                  </View>
                </View>
                <MoneyText tone="primary" variant="small" style={styles.allocation}>
                  {holding.allocation.toFixed(1)}%
                </MoneyText>
              </View>

              {showPricingNote ? <Text style={styles.pricingNote}>{pricingNoteText}</Text> : null}
              {holding.symbol === "DCDS" ? (
                <Text style={styles.pricingNote}>Primary daily NAV source: FMarket public feed.</Text>
              ) : null}

              {isCashHolding ? (
                <View style={styles.metricsStack}>
                  <Metric label="Total" value={formatCurrencyValue(cashPositionSummary.currentValue)} tone="default" featured meta={valueTimeLabel} />
                  {cashPositionSummary.maturitySchedule.length > 0 ? cashPositionSummary.maturitySchedule.map((line) => (
                    <Metric
                      key={`${line.lotId}-${line.maturityDate}`}
                      label="Estimated return"
                      value={`${formatCurrencyValue(line.estimatedProfit)} - ${formatDisplayDate(line.maturityDate)}`}
                      tone="gain"
                      featured
                      onPress={() => setSelectedCashLine(line)}
                    />
                  )) : (
                    <Metric label="Time" value={cashTimeValue} tone="default" featured />
                  )}
                </View>
              ) : (
                <>
                  <View style={styles.historySection}>
                    <View style={styles.historyHeader}>
                      <Text style={styles.historyTitle}>{INTERVAL_META[selectedInterval].label} {holding.symbol === "DCDS" ? "NAV" : "price"} trend</Text>
                      <MoneyText tone={periodTone} variant="small" style={styles.historyDrift}>
                        {periodChangePercent === null ? "--" : formatPercentSigned(periodChangePercent)}
                      </MoneyText>
                    </View>

                    <HistoricalValueChart points={history} interval={selectedInterval} />

                  </View>

                  <View style={styles.metricsStack}>
                    <Metric label={latestPriceLabel} value={latestPriceValue} tone="default" featured meta={valueTimeLabel} />
                    <View style={[styles.metricsRow, isTablet && styles.metricsRowTablet]}>
                      <Metric
                        label={quantityMetricLabel}
                        value={quantityMetricValue}
                        compact
                        onPress={holding.symbol === "GOLD" ? () => setIsGoldUnitModalVisible(true) : undefined}
                        accessibilityHint={holding.symbol === "GOLD" ? "Opens a unit picker for Phân, Chỉ, or Lượng." : undefined}
                      />
                      <Metric label="Value" value={formatCurrencyValue(marketValue)} tone="default" compact />
                    </View>
                  </View>
                </>
              )}
            </GlassCard>
            </AnimatedSection>
          );
        })}
      </ScrollView>

      <Modal transparent animationType="fade" visible={isGoldUnitModalVisible} onRequestClose={() => setIsGoldUnitModalVisible(false)}>
        <View style={styles.detailOverlay}>
          <GlassCard style={[styles.detailDialog, styles.goldUnitPickerCard]}>
            <Text style={styles.detailTitle}>Gold display unit</Text>
            <Text style={styles.detailValue}>Choose how you want the gold quantity to appear in the quantity box.</Text>
            <Text style={styles.detailLabel}>Current view: {goldDisplayUnit === "phan" ? "Phân" : goldDisplayUnit === "chi" ? "Chỉ" : "Lượng / cây"}</Text>
            <View style={styles.goldUnitPickerRow}>
              {([
                { value: "phan", label: "Phân" },
                { value: "chi", label: "Chỉ" },
                { value: "luong", label: "Lượng" }
              ] as Array<{ value: QuantityUnit; label: string }>).map((option) => {
                const selected = goldDisplayUnit === option.value;

                return (
                  <Pressable
                    key={option.value}
                    onPress={() => {
                      setGoldDisplayUnit(option.value);
                      setIsGoldUnitModalVisible(false);
                    }}
                    style={({ pressed }) => [
                      styles.goldUnitOption,
                      selected ? styles.goldUnitOptionSelected : undefined,
                      pressed && !isReducedMotionEnabled ? styles.intervalTabPressed : undefined
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Show gold quantity in ${option.label}`}
                  >
                    <Text style={[styles.goldUnitOptionText, selected ? styles.goldUnitOptionTextSelected : undefined]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable onPress={() => setIsGoldUnitModalVisible(false)} style={({ pressed }) => [styles.detailCloseButton, pressed && !isReducedMotionEnabled ? styles.intervalTabPressed : undefined]}>
              <Text style={styles.detailCloseButtonText}>Close</Text>
            </Pressable>
          </GlassCard>
        </View>
      </Modal>

      <Modal transparent animationType="fade" visible={Boolean(selectedCashLine)} onRequestClose={() => setSelectedCashLine(null)}>
        <View style={styles.detailOverlay}>
          <GlassCard style={styles.detailDialog}>
            <Text style={styles.detailTitle}>Savings details</Text>
            {selectedCashLine ? (
              <View style={styles.detailStack}>
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Deposit amount</Text>
                  <Text style={styles.detailValue}>{formatCurrencyValue(selectedCashLine.principal)}</Text>
                </View>
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Estimated return</Text>
                  <Text style={styles.detailValue}>{formatCurrencyValue(selectedCashLine.estimatedProfit)}</Text>
                </View>
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Interest rate</Text>
                  <Text style={styles.detailValue}>{selectedCashLine.annualInterestRate}%/year</Text>
                </View>
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Time interval</Text>
                  <Text style={styles.detailValue}>{selectedCashLine.termMonths} month{selectedCashLine.termMonths === 1 ? "" : "s"}</Text>
                </View>
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>From - to</Text>
                  <Text style={styles.detailValue}>{formatDisplayDate(getCycleStartDate(selectedCashLine.maturityDate, selectedCashLine.termMonths))} - {formatDisplayDate(selectedCashLine.maturityDate)}</Text>
                </View>
              </View>
            ) : null}
            <Pressable onPress={() => setSelectedCashLine(null)} style={({ pressed }) => [styles.detailCloseButton, pressed && !isReducedMotionEnabled ? styles.intervalTabPressed : undefined]}>
              <Text style={styles.detailCloseButtonText}>Close</Text>
            </Pressable>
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

function HistoricalValueChart({ points, interval }: { points: HistoryPoint[]; interval: ChartInterval }) {
  if (points.length < 2 || points.every((point) => point.value <= 0)) {
    return (
      <View style={styles.emptyChart}>
        <Text style={styles.emptyChartText}>No historical line data yet.</Text>
      </View>
    );
  }

  const width = 320;
  const height = 88;
  const minValue = Math.min(...points.map((point) => point.value));
  const maxValue = Math.max(...points.map((point) => point.value));
  const range = Math.max(maxValue - minValue, 1);
  const midValue = minValue + range / 2;
  const xAxisLabels = getChartXAxisLabels(interval);
  const polylinePoints = points
    .map((point, index) => {
      const x = (index / Math.max(points.length - 1, 1)) * width;
      const y = height - ((point.value - minValue) / range) * (height - 12) - 6;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <View style={styles.chartShell}>
      <View style={styles.chartYAxis}>
        <Text style={styles.chartAxisValue}>{formatAxisValue(maxValue)}</Text>
        <Text style={styles.chartAxisValue}>{formatAxisValue(midValue)}</Text>
        <Text style={styles.chartAxisValue}>{formatAxisValue(minValue)}</Text>
      </View>
      <View style={styles.chartMain}>
        <View style={styles.chartTrack} accessibilityRole="image" accessibilityLabel="Historical line chart with price and time reference labels for the selected interval.">
          <View style={styles.chartGridOverlay} pointerEvents="none">
            <View style={styles.chartGridLine} />
            <View style={styles.chartGridLine} />
            <View style={styles.chartGridLine} />
          </View>
          <Svg width="100%" height={96} viewBox={`0 0 ${width} ${height}`}>
            <Polyline
              points={polylinePoints}
              fill="none"
              stroke={colors.primaryAction}
              strokeWidth={3}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </Svg>
        </View>
        <View style={styles.chartXAxis}>
          <Text style={styles.chartAxisLabel}>{xAxisLabels.start}</Text>
          <Text style={styles.chartAxisLabel}>{xAxisLabels.end}</Text>
        </View>
      </View>
    </View>
  );
}

function getChartXAxisLabels(interval: ChartInterval) {
  switch (interval) {
    case "YTD":
      return { start: "Jan", end: "Now" };
    case "1Y":
      return { start: "1Y ago", end: "Now" };
    case "3Y":
      return { start: "3Y ago", end: "Now" };
    case "5Y":
      return { start: "5Y ago", end: "Now" };
    case "10Y":
      return { start: "10Y ago", end: "Now" };
    default:
      return { start: "Start", end: "Now" };
  }
}

function formatAxisValue(value: number) {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(1)}B`;
  }

  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(value >= 100_000_000 ? 0 : 1)}M`;
  }

  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1)}K`;
  }

  return value.toFixed(0);
}

function Metric({
  label,
  value,
  tone = "default",
  compact = false,
  featured = false,
  onPress,
  accessibilityHint,
  meta
}: {
  label: string;
  value: string;
  tone?: "default" | "gain" | "loss";
  compact?: boolean;
  featured?: boolean;
  onPress?: () => void;
  accessibilityHint?: string;
  meta?: string;
}) {
  const content = (
    <>
      <Text style={styles.metricLabel}>{label}</Text>
      <MoneyText
        tone={tone}
        variant="small"
        style={[styles.metricValue, compact && styles.metricValueCompact, featured && styles.metricValueFeatured]}
        numberOfLines={2}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {renderMetricValue(value)}
      </MoneyText>
      {meta ? <Text style={styles.metricMeta}>{meta}</Text> : null}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.metric,
          compact && styles.metricCompact,
          featured && styles.metricFeatured,
          styles.metricInteractive,
          pressed ? styles.intervalTabPressed : undefined
        ]}
        accessibilityRole="button"
        accessibilityLabel={`${label} ${value}`}
        accessibilityHint={accessibilityHint}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View style={[styles.metric, compact && styles.metricCompact, featured && styles.metricFeatured]} accessibilityLabel={`${label} ${value}`}>
      {content}
    </View>
  );
}

function formatDisplayDate(value: string) {
  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("vi-VN");
}

function getCycleStartDate(maturityDate: string, termMonths: number) {
  const date = new Date(`${maturityDate}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return maturityDate;
  }

  date.setMonth(date.getMonth() - Math.max(0, Math.floor(termMonths)));
  return date.toISOString().slice(0, 10);
}

function formatValueTime(value?: string | null) {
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

function getValueTimeLabel(assetLabel: string, value?: string | null) {
  return `${assetLabel} value time: ${formatValueTime(value)}`;
}

function renderMetricValue(value: string) {
  const match = value.match(/^(.*?)(\s₫)(.*)?$/);

  if (!match) {
    return value;
  }

  const [, amount, currency, trailing] = match;

  return (
    <>
      {amount}
      <Text style={styles.metricCurrency}>{currency}</Text>
      {trailing ?? ""}
    </>
  );
}

function normalizeHoldingPriceForDisplay(symbol: string, value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  const normalizedSymbol = symbol.trim().toUpperCase();

  if (normalizedSymbol === "VN100" && value > 0 && value < 1000) {
    return value * 1000;
  }

  return value;
}

function formatCurrencyValue(value: number, options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }) {
  return `${value.toLocaleString("vi-VN", {
    minimumFractionDigits: options?.minimumFractionDigits ?? 0,
    maximumFractionDigits: options?.maximumFractionDigits ?? 0
  })} ₫`;
}

function formatCurrencySigned(value: number, options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }) {
  const sign = value >= 0 ? "+" : "-";
  return `${sign}${formatCurrencyValue(Math.abs(value), options)}`;
}

function formatPercentSigned(value: number) {
  const sign = value >= 0 ? "+" : "-";
  return `${sign}${Math.abs(value).toFixed(2)}%`;
}

function getPricingStatusLabel(status?: "live" | "delayed" | "unavailable" | "cached") {
  switch (status) {
    case "live":
      return "Live";
    case "delayed":
      return "Delayed";
    case "unavailable":
      return "Unavailable";
    default:
      return "Cached";
  }
}

function getPricingBadgeTone(status?: "live" | "delayed" | "unavailable" | "cached") {
  switch (status) {
    case "live":
      return {
        badge: styles.pricingBadgeLive,
        text: styles.pricingBadgeLiveText
      };
    case "delayed":
      return {
        badge: styles.pricingBadgeDelayed,
        text: styles.pricingBadgeDelayedText
      };
    case "unavailable":
      return {
        badge: styles.pricingBadgeUnavailable,
        text: styles.pricingBadgeUnavailableText
      };
    default:
      return {
        badge: styles.pricingBadgeCached,
        text: styles.pricingBadgeCachedText
      };
  }
}

function formatGoldPricingNote(note?: string | null, price?: number) {
  const numericMatches = note?.match(/\d{1,3}(?:\.\d{3})*(?:,\d+)?/g) ?? [];
  const fallbackBuy = Number.isFinite(price) && (price as number) > 0
    ? `${(price as number).toLocaleString("vi-VN", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} ₫/lượng`
    : "--";
  const buy = numericMatches[0] ? `${numericMatches[0]} ₫/lượng` : fallbackBuy;
  const sell = numericMatches[1] ? `${numericMatches[1]} ₫/lượng` : "--";

  return `Doji Hưng Thịnh Vượng\nBuy: ${buy}\nSell: ${sell}`;
}

function getSymbolSeed(symbol: string) {
  return symbol.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

function buildHistoricalSeriesBySymbol(
  holdings: ReturnType<typeof usePortfolioStore.getState>["holdings"],
  interval: ChartInterval
): Record<string, HistoryPoint[]> {
  const meta = INTERVAL_META[interval];
  const valueSeriesBySymbol: Record<string, number[]> = {};

  for (const holding of holdings) {
    const points: number[] = [];
    const seed = getSymbolSeed(holding.symbol);
    const trendDirection = (seed % 2 === 0 ? 1 : -1) * ((seed % 7) / 10 + 0.35);
    const waveDirection = seed % 3 === 0 ? -1 : 1;

      if (!Number.isFinite(holding.price) || holding.price <= 0) {
        valueSeriesBySymbol[holding.symbol] = [];
        continue;
      }

      for (let index = 0; index < meta.points; index += 1) {
        const progress = meta.points > 1 ? index / (meta.points - 1) : 1;
        const trendOffset = trendDirection * meta.trendScale * (progress - 1);
        const waveOffset = Math.sin(progress * Math.PI * 3 + seed) * meta.waveScale * waveDirection;
        const multiplier = holding.symbol === "CASH" ? 1 : Math.max(0.72, 1 + trendOffset + waveOffset);
        const displayPrice = normalizeHoldingPriceForDisplay(holding.symbol, holding.price);
        const value = Math.max(0, displayPrice * multiplier);

      points.push(value);
    }

    valueSeriesBySymbol[holding.symbol] = points;
  }

  const pointsCount = meta.points;
  const totalSeries = Array.from({ length: pointsCount }, (_, index) =>
    holdings.reduce((sum, holding) => sum + (valueSeriesBySymbol[holding.symbol]?.[index] ?? 0), 0)
  );

  return holdings.reduce<Record<string, HistoryPoint[]>>((accumulator, holding) => {
    const symbolValues = valueSeriesBySymbol[holding.symbol] ?? [];

    accumulator[holding.symbol] = symbolValues.map((value) => ({ value }));

    return accumulator;
  }, {});
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
    paddingBottom: spacing.xxl
  },
  pageHeader: {
    marginBottom: spacing.sm
  },
  pageEyebrow: {
    color: colors.primaryAction,
    marginBottom: spacing.sm,
    ...typography.eyebrow
  },
  pageTitle: {
    color: colors.text,
    marginBottom: spacing.sm,
    ...typography.title
  },
  pageSubtitle: {
    color: colors.textMuted,
    maxWidth: 360,
    ...typography.body
  },
  intervalCard: {
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceElevated,
    padding: spacing.md
  },
  intervalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: spacing.sm
  },
  intervalTitle: {
    color: colors.text,
    ...typography.label
  },
  intervalTabs: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap"
  },
  refreshButton: {
    width: touchTargets.comfortable,
    minHeight: touchTargets.comfortable,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    alignItems: "center",
    justifyContent: "center"
  },
  refreshButtonDisabled: {
    opacity: 0.7
  },
  refreshButtonText: {
    color: colors.primaryActionText,
    ...typography.label
  },
  refreshButtonGlyph: {
    color: colors.primaryActionText,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 20
  },
  refreshStatus: {
    color: colors.textMuted,
    marginTop: spacing.sm,
    ...typography.body
  },
  refreshStatusError: {
    color: colors.loss
  },
  debugCard: {
    gap: spacing.xs
  },
  debugTitle: {
    color: colors.text,
    ...typography.label
  },
  debugTestButton: {
    minHeight: touchTargets.comfortable,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.xs,
    alignSelf: "flex-start",
    marginTop: spacing.xs
  },
  debugTestButtonText: {
    color: colors.primaryActionText,
    ...typography.label
  },
  debugItem: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border
  },
  debugSymbol: {
    color: colors.text,
    ...typography.label
  },
  debugText: {
    color: colors.textMuted,
    ...typography.caption
  },
  intervalTab: {
    minHeight: touchTargets.comfortable,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center"
  },
  intervalTabSelected: {
    borderColor: colors.primaryAction,
    backgroundColor: colors.primaryAction
  },
  intervalTabPressed: {
    transform: [{ scale: 0.98 }]
  },
  intervalTabText: {
    color: colors.textMuted,
    ...typography.label
  },
  intervalTabTextSelected: {
    color: colors.primaryActionText
  },
  contentExpanded: {
    paddingBottom: spacing.xxxl
  },
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceElevated,
    borderColor: "rgba(246, 250, 255, 0.16)",
    marginBottom: spacing.sm
  },
  cardTablet: {
    padding: spacing.xl
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: spacing.md
  },
  symbol: {
    color: colors.text,
    ...typography.section
  },
  name: {
    color: colors.textMuted,
    marginTop: spacing.xs,
    ...typography.body
  },
  pricingBadge: {
    borderRadius: radius.pill,
    alignSelf: "flex-start",
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs
  },
  pricingBadgeText: {
    ...typography.label
  },
  pricingBadgeLive: {
    backgroundColor: "rgba(124, 255, 138, 0.18)"
  },
  pricingBadgeLiveText: {
    color: colors.gain
  },
  pricingBadgeDelayed: {
    backgroundColor: "rgba(200, 255, 46, 0.2)"
  },
  pricingBadgeDelayedText: {
    color: colors.primaryAction
  },
  pricingBadgeUnavailable: {
    backgroundColor: "rgba(255, 107, 122, 0.18)"
  },
  pricingBadgeUnavailableText: {
    color: colors.loss
  },
  pricingBadgeCached: {
    backgroundColor: "rgba(148, 163, 184, 0.2)"
  },
  pricingBadgeCachedText: {
    color: colors.textMuted
  },
  pricingNote: {
    color: colors.textMuted,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
    ...typography.body
  },
  historySection: {
    marginBottom: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    gap: spacing.sm
  },
  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm
  },
  historyTitle: {
    color: colors.text,
    ...typography.label
  },
  historyDrift: {
    ...typography.valueSmall
  },
  chartShell: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: spacing.xs
  },
  chartYAxis: {
    justifyContent: "space-between",
    paddingVertical: spacing.xs,
    minWidth: 36
  },
  chartAxisValue: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 14
  },
  chartMain: {
    flex: 1,
    gap: spacing.xs
  },
  chartTrack: {
    minHeight: 96,
    borderRadius: radius.md,
    backgroundColor: "rgba(200, 255, 46, 0.06)",
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
    justifyContent: "center",
    overflow: "hidden"
  },
  chartGridOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs
  },
  chartGridLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255, 255, 255, 0.12)"
  },
  chartXAxis: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  chartAxisLabel: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 14
  },
  emptyChart: {
    minHeight: 64,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    alignItems: "center",
    justifyContent: "center"
  },
  emptyChartText: {
    color: colors.textMuted,
    ...typography.label
  },
  driftLabel: {
    color: colors.textMuted,
    ...typography.body
  },
  driftValue: {
    ...typography.valueSmall
  },
  allocation: {
    color: colors.primaryAction,
    ...typography.valueSmall
  },
  metricsStack: {
    gap: spacing.md,
    marginTop: spacing.sm
  },
  metricsRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  metricsRowTablet: {
    gap: spacing.md
  },
  metric: {
    flex: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
    minHeight: touchTargets.comfortable,
    justifyContent: "center",
    minWidth: 0
  },
  metricFeatured: {
    flexBasis: "100%",
    marginBottom: spacing.xs
  },
  metricCompact: {
    minWidth: 0
  },
  metricInteractive: {
    borderWidth: 1,
    borderColor: colors.gain
  },
  metricLabel: {
    color: colors.textMuted,
    marginBottom: spacing.xs,
    ...typography.label
  },
  metricValue: {
    color: colors.text,
    ...typography.valueSmall
  },
  metricCurrency: {
    color: colors.textMuted
  },
  metricValueFeatured: {
    flexShrink: 1
  },
  metricValueCompact: {
    flexShrink: 1
  },
  metricMeta: {
    color: colors.textMuted,
    marginTop: spacing.xs,
    ...typography.caption
  },
  goldUnitPickerFloating: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xl
  },
  goldUnitPickerCard: {
    gap: spacing.md,
    borderColor: colors.primaryAction
  },
  goldUnitPickerRow: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap"
  },
  goldUnitOption: {
    minHeight: touchTargets.comfortable,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center"
  },
  goldUnitOptionSelected: {
    borderColor: colors.primaryAction,
    backgroundColor: colors.primaryAction
  },
  goldUnitOptionText: {
    color: colors.text,
    ...typography.label
  },
  goldUnitOptionTextSelected: {
    color: colors.primaryActionText
  },
  detailOverlay: {
    flex: 1,
    backgroundColor: "rgba(3, 8, 24, 0.78)",
    justifyContent: "center",
    padding: spacing.lg
  },
  detailDialog: {
    borderRadius: radius.lg,
    gap: spacing.md
  },
  detailTitle: {
    color: colors.text,
    ...typography.section
  },
  detailStack: {
    gap: spacing.sm
  },
  detailItem: {
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
    gap: spacing.xs
  },
  detailLabel: {
    color: colors.textMuted,
    ...typography.label
  },
  detailValue: {
    color: colors.text,
    ...typography.body
  },
  detailCloseButton: {
    minHeight: touchTargets.comfortable,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    alignSelf: "flex-end"
  },
  detailCloseButtonText: {
    color: colors.primaryActionText,
    ...typography.label
  }
} satisfies Record<string, ViewStyle | TextStyle | ImageStyle>);