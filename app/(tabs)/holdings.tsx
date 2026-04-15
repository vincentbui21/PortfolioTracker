import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { HoldingsSkeleton } from "@/src/components/loading-states";
import { MoneyText } from "@/src/components/money-text";
import { TrustStrip } from "@/src/components/trust-strip";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { breakpoints } from "@/src/theme/design-tokens";

type ChartInterval = "1W" | "1M" | "3M" | "1Y";

type HistoryPoint = {
  value: number;
  allocation: number;
};

const SUPPORTED_INTERVALS: ChartInterval[] = ["1W", "1M", "3M", "1Y"];

const INTERVAL_META: Record<ChartInterval, { label: string; points: number; trendScale: number; waveScale: number }> = {
  "1W": {
    label: "1W",
    points: 7,
    trendScale: 0.03,
    waveScale: 0.006
  },
  "1M": {
    label: "1M",
    points: 12,
    trendScale: 0.06,
    waveScale: 0.012
  },
  "3M": {
    label: "3M",
    points: 14,
    trendScale: 0.11,
    waveScale: 0.02
  },
  "1Y": {
    label: "1Y",
    points: 16,
    trendScale: 0.18,
    waveScale: 0.03
  }
};

export default function HoldingsScreen() {
  const holdings = usePortfolioStore((state) => state.holdings);
  const unrealizedGainLossBySymbol = usePortfolioStore((state) => state.unrealizedGainLossBySymbol);
  const realizedGainLossBySymbol = usePortfolioStore((state) => state.realizedGainLossBySymbol);
  const combinedGainLossBySymbol = usePortfolioStore((state) => state.combinedGainLossBySymbol);
  const isLoading = usePortfolioStore((state) => state.isLoading);
  const [selectedInterval, setSelectedInterval] = useState<ChartInterval>("1M");
  const { width } = useWindowDimensions();
  const isTablet = width >= breakpoints.tablet;
  const isExpanded = width >= breakpoints.expanded;
  const historicalSeriesBySymbol = useMemo(() => buildHistoricalSeriesBySymbol(holdings, selectedInterval), [holdings, selectedInterval]);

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
    >
      <ScrollView contentContainerStyle={[styles.content, isExpanded && styles.contentExpanded]} showsVerticalScrollIndicator={false}>
        <TrustStrip />
        <GlassCard style={styles.intervalCard} accessible accessibilityRole="tablist" accessibilityLabel="Chart interval selector" accessibilityHint="Choose a historical window for asset value and allocation drift.">
          <Text style={styles.intervalTitle}>Historical interval</Text>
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
                  style={({ pressed }) => [styles.intervalTab, selected && styles.intervalTabSelected, pressed && styles.intervalTabPressed]}
                >
                  <Text style={[styles.intervalTabText, selected && styles.intervalTabTextSelected]}>{INTERVAL_META[interval].label}</Text>
                </Pressable>
              );
            })}
          </View>
        </GlassCard>

        {holdings.map((holding) => {
          const marketValue = holding.shares * holding.price;
          const unrealizedGainLoss = unrealizedGainLossBySymbol[holding.symbol] ?? marketValue - holding.costBasis;
          const unrealizedTone = unrealizedGainLoss >= 0 ? "gain" : "loss";
          const realizedGainLoss = realizedGainLossBySymbol[holding.symbol] ?? 0;
          const realizedTone = realizedGainLoss >= 0 ? "gain" : "loss";
          const combinedGainLoss = combinedGainLossBySymbol[holding.symbol] ?? unrealizedGainLoss + realizedGainLoss;
          const combinedTone = combinedGainLoss >= 0 ? "gain" : "loss";
          const pricingStatusLabel = getPricingStatusLabel(holding.pricingStatus);
          const pricingBadgeTone = getPricingBadgeTone(holding.pricingStatus);
          const showPricingNote = (holding.pricingStatus === "delayed" || holding.pricingStatus === "unavailable") && Boolean(holding.pricingNote);
          const history = historicalSeriesBySymbol[holding.symbol] ?? [];
          const allocationDrift = history.length > 1 ? history[history.length - 1].allocation - history[0].allocation : 0;
          const valueDrift = history.length > 1 ? history[history.length - 1].value - history[0].value : 0;
          const driftTone = allocationDrift >= 0 ? "gain" : "loss";

          return (
            <GlassCard
              key={holding.symbol}
              style={[styles.card, isTablet && styles.cardTablet]}
              accessible
              accessibilityRole="summary"
              accessibilityLabel={`${holding.symbol} ${holding.name}. ${pricingStatusLabel} pricing.${showPricingNote ? ` ${holding.pricingNote}` : ""} Allocation ${holding.allocation.toFixed(1)} percent. Market value ${marketValue.toFixed(2)} dollars. Unrealized profit or loss ${unrealizedGainLoss >= 0 ? "gain" : "loss"} ${Math.abs(unrealizedGainLoss).toFixed(2)} dollars. Realized profit or loss ${realizedGainLoss >= 0 ? "gain" : "loss"} ${Math.abs(realizedGainLoss).toFixed(2)} dollars. Combined performance ${combinedGainLoss >= 0 ? "gain" : "loss"} ${Math.abs(combinedGainLoss).toFixed(2)} dollars.`}
              accessibilityHint="Holding summary card with valuation, allocation, and position metrics."
            >
              <View style={styles.cardHeader}>
                <View>
                  <Text style={styles.symbol}>{holding.symbol}</Text>
                  <Text style={styles.name}>{holding.name}</Text>
                  <View style={[styles.pricingBadge, pricingBadgeTone.badge]}>
                    <Text style={[styles.pricingBadgeText, pricingBadgeTone.text]}>{pricingStatusLabel} pricing</Text>
                  </View>
                </View>
                <MoneyText tone="primary" variant="small" style={styles.allocation}>
                  {holding.allocation.toFixed(1)}%
                </MoneyText>
              </View>

              {showPricingNote ? <Text style={styles.pricingNote}>{holding.pricingNote}</Text> : null}

              <View style={styles.historySection}>
                <View style={styles.historyHeader}>
                  <Text style={styles.historyTitle}>{INTERVAL_META[selectedInterval].label} value history</Text>
                  <MoneyText tone={driftTone} variant="small" style={styles.historyDrift}>
                    {`${valueDrift >= 0 ? "+" : "-"}$${Math.abs(valueDrift).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                  </MoneyText>
                </View>

                <HistoricalValueChart points={history} />

                <Text style={styles.driftLabel}>
                  Allocation drift ({INTERVAL_META[selectedInterval].label}):
                  <MoneyText tone={driftTone} variant="small" style={styles.driftValue}>{` ${allocationDrift >= 0 ? "+" : "-"}${Math.abs(allocationDrift).toFixed(2)}%`}</MoneyText>
                </Text>
              </View>

              <View style={[styles.metricsRow, isTablet && styles.metricsRowTablet]}>
                <Metric label="Shares" value={holding.shares.toFixed(2)} />
                <Metric label="Value" value={`$${marketValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} tone="default" />
                <Metric label="Unrealized" value={`${unrealizedGainLoss >= 0 ? "+" : ""}$${unrealizedGainLoss.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} tone={unrealizedTone} />
                <Metric label="Realized" value={`${realizedGainLoss >= 0 ? "+" : ""}$${realizedGainLoss.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} tone={realizedTone} />
                <Metric label="Combined" value={`${combinedGainLoss >= 0 ? "+" : ""}$${combinedGainLoss.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} tone={combinedTone} />
              </View>
            </GlassCard>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

function HistoricalValueChart({ points }: { points: HistoryPoint[] }) {
  if (points.length === 0) {
    return (
      <View style={styles.emptyChart}>
        <Text style={styles.emptyChartText}>Historical values unavailable.</Text>
      </View>
    );
  }

  const maxValue = Math.max(...points.map((point) => point.value), 1);

  return (
    <View style={styles.chartTrack} accessibilityRole="image" accessibilityLabel="Historical value bar chart for selected interval.">
      {points.map((point, index) => {
        const heightRatio = point.value / maxValue;

        return <View key={`${index}-${point.value}`} style={[styles.chartBar, { height: `${Math.max(heightRatio * 100, 8)}%` }]} />;
      })}
    </View>
  );
}

function Metric({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "gain" | "loss" }) {
  return (
    <View style={styles.metric} accessibilityLabel={`${label} ${value}`}>
      <Text style={styles.metricLabel}>{label}</Text>
      <MoneyText tone={tone} variant="small" style={styles.metricValue}>
        {value}
      </MoneyText>
    </View>
  );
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

    for (let index = 0; index < meta.points; index += 1) {
      const progress = meta.points > 1 ? index / (meta.points - 1) : 1;
      const trendOffset = trendDirection * meta.trendScale * (progress - 1);
      const waveOffset = Math.sin(progress * Math.PI * 3 + seed) * meta.waveScale * waveDirection;
      const multiplier = holding.symbol === "CASH" ? 1 : Math.max(0.72, 1 + trendOffset + waveOffset);
      const price = holding.price * multiplier;
      const value = Math.max(0, holding.shares * price);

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

    accumulator[holding.symbol] = symbolValues.map((value, index) => {
      const totalAtPoint = totalSeries[index] ?? 0;

      return {
        value,
        allocation: totalAtPoint > 0 ? (value / totalAtPoint) * 100 : 0
      };
    });

    return accumulator;
  }, {});
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl
  },
  intervalCard: {
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceElevated,
    padding: spacing.md
  },
  intervalTitle: {
    color: colors.text,
    marginBottom: spacing.sm,
    ...typography.label
  },
  intervalTabs: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap"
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
    backgroundColor: colors.surface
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
  chartTrack: {
    minHeight: 74,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
    paddingTop: spacing.sm
  },
  chartBar: {
    flex: 1,
    borderRadius: radius.sm,
    backgroundColor: colors.chartGlow,
    borderWidth: 1,
    borderColor: colors.primaryAction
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
  metricsRow: {
    flexDirection: "row",
    gap: spacing.sm
  },
  metricsRowTablet: {
    gap: spacing.md
  },
  metric: {
    flex: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
    minHeight: touchTargets.comfortable
  },
  metricLabel: {
    color: colors.textMuted,
    marginBottom: spacing.xs,
    ...typography.label
  },
  metricValue: {
    color: colors.text,
    ...typography.valueSmall
  }
});