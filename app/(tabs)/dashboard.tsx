import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { DashboardSkeleton } from "@/src/components/loading-states";
import { MoneyText } from "@/src/components/money-text";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { breakpoints } from "@/src/theme/design-tokens";
import { useReducedMotion } from "@/src/hooks/use-reduced-motion";
import { AssetClassKey } from "@/src/data/portfolio-fixtures";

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
  const isLocalActionPending = usePortfolioStore((state) => state.isLocalActionPending);
  const selectedAssetClass = usePortfolioStore((state) => state.selectedAssetClass);
  const setSelectedAssetClass = usePortfolioStore((state) => state.setSelectedAssetClass);
  const assetClassSummaries = usePortfolioStore((state) => state.assetClassSummaries);
  const isReducedMotionEnabled = useReducedMotion();
  const isTablet = width >= breakpoints.tablet;
  const isExpanded = width >= breakpoints.expanded;
  const selectedAssetClassSummary = assetClassSummaries.find((summary) => summary.key === selectedAssetClass) ?? assetClassSummaries[0];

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
                  {overallGainLoss >= 0 ? "+" : ""}${overallGainLoss.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </MoneyText>
                <Text style={styles.kpiMeta}>
                  <MoneyText tone={overallGainLoss >= 0 ? "gain" : "loss"} variant="small">
                    {overallGainLossPercent.toFixed(2)}%
                  </MoneyText>{" "}
                  lifetime return
                </Text>
              </GlassCard>
            </View>

            <GlassCard
              style={styles.trustCard}
              accessible
              accessibilityRole="summary"
              accessibilityLabel="Trust state. Market data is live. Offline queue is ready. Last sync occurred recently."
              accessibilityHint="Compact status strip for data freshness and offline safety."
            >
              <View style={styles.trustRow}>
                <TrustPill label="Live data" tone="good" />
                <TrustPill label="Offline safe" tone="neutral" />
                <TrustPill label="Last sync 2h" tone="neutral" />
              </View>
            </GlassCard>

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
                  {dayChange >= 0 ? "+" : ""}
                  {dayChange.toFixed(2)}
                </MoneyText>{" "}
                today • <MoneyText tone="muted" variant="small">{dayChangePercent.toFixed(2)}%</MoneyText>
              </Text>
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
                      {selectedAssetClassSummary.gainLoss >= 0 ? "+" : ""}${selectedAssetClassSummary.gainLoss.toLocaleString(undefined, { minimumFractionDigits: 2 })}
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

function TrustPill({ label, tone }: { label: string; tone: "good" | "neutral" }) {
  return (
    <View style={[styles.trustPill, tone === "good" ? styles.trustPillGood : styles.trustPillNeutral]} accessible accessibilityRole="text" accessibilityLabel={label}>
      <Text style={styles.trustPillText}>{label}</Text>
    </View>
  );
}

function AssetTab({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      accessibilityHint="Changes the asset-class summary shown below the tab strip."
      hitSlop={8}
      style={({ pressed }) => [styles.assetTab, selected && styles.assetTabSelected, pressed && styles.assetTabPressed]}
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
  trustCard: {
    padding: spacing.md,
    marginBottom: spacing.lg
  },
  trustRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  trustPill: {
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    justifyContent: "center"
  },
  trustPillGood: {
    backgroundColor: colors.chartGlow,
    borderWidth: 1,
    borderColor: colors.primaryAction
  },
  trustPillNeutral: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.divider
  },
  trustPillText: {
    color: colors.text,
    ...typography.label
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