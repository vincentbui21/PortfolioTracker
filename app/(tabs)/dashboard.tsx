import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { DashboardSkeleton } from "@/src/components/loading-states";
import { MoneyText } from "@/src/components/money-text";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { breakpoints } from "@/src/theme/design-tokens";
import { useReducedMotion } from "@/src/hooks/use-reduced-motion";

export default function DashboardScreen() {
  const { width } = useWindowDimensions();
  const holdings = usePortfolioStore((state) => state.holdings);
  const portfolioName = usePortfolioStore((state) => state.portfolioName);
  const totalValue = usePortfolioStore((state) => state.totalValue);
  const overallGainLoss = usePortfolioStore((state) => state.overallGainLoss);
  const overallGainLossPercent = usePortfolioStore((state) => state.overallGainLossPercent);
  const dayChange = usePortfolioStore((state) => state.dayChange);
  const dayChangePercent = usePortfolioStore((state) => state.dayChangePercent);
  const holdingsCount = usePortfolioStore((state) => state.holdings.length);
  const isLoading = usePortfolioStore((state) => state.isLoading);
  const isRefreshing = usePortfolioStore((state) => state.isRefreshing);
  const isLocalActionPending = usePortfolioStore((state) => state.isLocalActionPending);
  const isDataStale = usePortfolioStore((state) => state.isDataStale);
  const refreshError = usePortfolioStore((state) => state.refreshError);
  const lastUpdatedAt = usePortfolioStore((state) => state.lastUpdatedAt);
  const refreshPortfolio = usePortfolioStore((state) => state.refreshPortfolio);
  const selectedAssetClass = usePortfolioStore((state) => state.selectedAssetClass);
  const setSelectedAssetClass = usePortfolioStore((state) => state.setSelectedAssetClass);
  const assetClassSummaries = usePortfolioStore((state) => state.assetClassSummaries);
  const isReducedMotionEnabled = useReducedMotion();
  const isTablet = width >= breakpoints.tablet;
  const isExpanded = width >= breakpoints.expanded;
  const selectedAssetClassSummary = assetClassSummaries.find((summary) => summary.key === selectedAssetClass) ?? assetClassSummaries[0];
  const freshnessLabel = lastUpdatedAt ? formatRefreshTime(lastUpdatedAt) : "No refresh completed yet";
  const refreshStatusMessage = getRefreshStatusMessage({
    isRefreshing,
    isDataStale,
    refreshError,
    isReducedMotionEnabled
  });

  if (isLoading) {
    return (
      <Screen eyebrow="Portfolio overview" title={portfolioName} subtitle="Baseline tabs scaffold with a ready state layer and Android build config.">
        <DashboardSkeleton />
      </Screen>
    );
  }

  return (
    <Screen
      eyebrow="Portfolio overview"
      title={portfolioName}
      subtitle="Baseline tabs scaffold with a ready state layer and Android build config."
    >
      <View style={styles.rootGrid}>
        <View style={[styles.primaryColumn, isExpanded && styles.primaryColumnExpanded]}>
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={[styles.kpiRow, isTablet && styles.kpiRowTablet]}>
              <GlassCard style={styles.kpiCard} accessible accessibilityRole="summary" accessibilityLabel={`Total portfolio value ${totalValue.toFixed(2)} dollars.`} accessibilityHint="Current combined market value across all holdings.">
                <Text style={styles.kpiLabel}>Total value</Text>
                <MoneyText variant="large" style={styles.kpiValue}>
                  ${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </MoneyText>
                <Text style={styles.kpiMeta}>Across {holdingsCount} holdings</Text>
              </GlassCard>

              <GlassCard style={styles.kpiCard} accessible accessibilityRole="summary" accessibilityLabel={`Overall profit or loss ${overallGainLoss >= 0 ? "gain" : "loss"} ${Math.abs(overallGainLoss).toFixed(2)} dollars, ${overallGainLossPercent.toFixed(2)} percent.`} accessibilityHint="Combined gain or loss across the portfolio.">
                <Text style={styles.kpiLabel}>Overall P/L</Text>
                <MoneyText variant="large" tone={overallGainLoss >= 0 ? "gain" : "loss"} style={styles.kpiValue}>
                  {formatTrendLabel(overallGainLoss)} {formatCurrencySigned(overallGainLoss)}
                </MoneyText>
                <Text style={styles.kpiMeta}>
                  <MoneyText tone={overallGainLoss >= 0 ? "gain" : "loss"} variant="small">
                    {formatTrendLabel(overallGainLossPercent)} {formatPercentSigned(overallGainLossPercent)}
                  </MoneyText>{" "}
                  lifetime return
                </Text>
              </GlassCard>
            </View>

            <GlassCard
              style={styles.heroCard}
              accessible
              accessibilityRole="summary"
              accessibilityLabel={`Portfolio value ${totalValue.toFixed(2)} dollars. ${dayChange >= 0 ? "Gain" : "Loss"} ${Math.abs(dayChange).toFixed(2)} dollars today.`}
              accessibilityHint="Primary valuation card with the latest portfolio total and daily change."
            >
              <Text style={styles.heroLabel}>Total value</Text>
              <MoneyText variant="large" style={styles.heroValue}>
                ${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </MoneyText>
              <Text style={styles.heroMeta}>
                <MoneyText tone={dayChange >= 0 ? "gain" : "loss"} variant="small">
                  {formatTrendLabel(dayChange)} {formatCurrencySigned(dayChange)}
                </MoneyText>{" "}
                today • <MoneyText tone="muted" variant="small">{formatPercentSigned(dayChangePercent)}</MoneyText>
              </Text>

              <Text
                style={styles.transitionStatus}
                accessibilityRole="status"
                accessibilityLiveRegion="polite"
              >
                {refreshStatusMessage}
              </Text>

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
                  accessibilityHint="Fetches latest prices. If refresh fails, your last cached values stay visible."
                  hitSlop={8}
                >
                  {isRefreshing && !isReducedMotionEnabled ? <ActivityIndicator size="small" color={colors.primaryActionText} /> : null}
                  <Text style={styles.refreshActionText}>{isRefreshing ? "Refreshing..." : "Refresh values"}</Text>
                </Pressable>
              </View>

              {refreshError ? (
                <Text
                  style={styles.retryHint}
                  accessibilityRole="status"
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

              <View style={styles.assetSelectedBlock} accessible accessibilityRole="summary" accessibilityLabel={`${selectedAssetClassSummary.label} value ${selectedAssetClassSummary.value.toFixed(2)} dollars. Profit or loss ${selectedAssetClassSummary.gainLoss >= 0 ? "gain" : "loss"} ${Math.abs(selectedAssetClassSummary.gainLoss).toFixed(2)} dollars.`} accessibilityHint="Selected asset-class summary for value and P/L context.">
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
            </GlassCard>

            <View style={[styles.summaryRow, isTablet && styles.summaryRowTablet]}>
              <SummaryCard label="Holdings" value={`${holdingsCount}`} numeric accessibilityHint="Count of tracked holdings in the portfolio." />
              <SummaryCard label="Tracked risk" value="Moderate" accessibilityHint="Current portfolio risk posture."
              />
            </View>

            <GlassCard
              accessible
              accessibilityRole="image"
              accessibilityLabel="Allocation preview chart showing relative weight across core holdings."
              accessibilityHint="Visual allocation chart with stable order for screen readers."
            >
              <Text style={styles.chartTitle}>Allocation preview</Text>
              <View style={styles.chartList}>
                {holdings.map((holding) => (
                  <View key={holding.symbol} style={styles.chartRow} accessible accessibilityLabel={`${holding.symbol} allocation ${holding.allocation.toFixed(1)} percent`}>
                    <Text style={styles.chartLabel}>{holding.symbol}</Text>
                    <View style={styles.chartTrack}>
                      <View style={[styles.chartFill, { width: `${holding.allocation}%` }]} />
                    </View>
                    <Text style={styles.chartValue}>{holding.allocation.toFixed(1)}%</Text>
                  </View>
                ))}
              </View>
            </GlassCard>

            <Pressable
              style={({ pressed }) => [styles.primaryAction, pressed && !isReducedMotionEnabled ? styles.primaryActionPressed : undefined]}
              accessibilityRole="button"
              accessibilityLabel="Add first transaction"
              accessibilityHint="Opens the transaction flow to record a buy or sell."
              hitSlop={8}
            >
              {isLocalActionPending ? <ActivityIndicator color={colors.primaryActionText} /> : null}
              <Text style={styles.primaryActionText}>{isLocalActionPending ? "Adding transaction..." : "Add first transaction"}</Text>
            </Pressable>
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

function AssetTab({ label, selected, onPress, disablePressMotion = false }: { label: string; selected: boolean; onPress: () => void; disablePressMotion?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      accessibilityHint="Changes the asset-class summary shown below the tab strip."
      hitSlop={8}
      style={({ pressed }) => [styles.assetTab, selected && styles.assetTabSelected, pressed && !disablePressMotion ? styles.assetTabPressed : undefined]}
    >
      <Text style={[styles.assetTabText, selected && styles.assetTabTextSelected]}>{label}</Text>
    </Pressable>
  );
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
  kpiRow: {
    gap: spacing.md
  },
  kpiRowTablet: {
    flexDirection: "row"
  },
  kpiCard: {
    flex: 1,
    padding: spacing.lg,
    borderRadius: radius.lg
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
  primaryActionPressed: {
    transform: [{ scale: 0.99 }]
  },
  primaryActionText: {
    color: colors.primaryActionText,
    ...typography.section
  },
  chartTitle: {
    color: colors.text,
    marginBottom: spacing.md,
    ...typography.section
  },
  chartList: {
    gap: spacing.sm
  },
  chartRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: touchTargets.minimum
  },
  chartLabel: {
    color: colors.text,
    width: 42,
    ...typography.label
  },
  chartTrack: {
    flex: 1,
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: "hidden"
  },
  chartFill: {
    height: "100%",
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction
  },
  chartValue: {
    color: colors.textMuted,
    width: 52,
    textAlign: "right",
    ...typography.valueSmall
  }
});