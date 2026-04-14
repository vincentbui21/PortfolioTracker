import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { HoldingsSkeleton } from "@/src/components/loading-states";
import { MoneyText } from "@/src/components/money-text";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { breakpoints } from "@/src/theme/design-tokens";

export default function HoldingsScreen() {
  const holdings = usePortfolioStore((state) => state.holdings);
  const realizedGainLossBySymbol = usePortfolioStore((state) => state.realizedGainLossBySymbol);
  const isLoading = usePortfolioStore((state) => state.isLoading);
  const { width } = useWindowDimensions();
  const isTablet = width >= breakpoints.tablet;
  const isExpanded = width >= breakpoints.expanded;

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
        {holdings.map((holding) => {
          const marketValue = holding.shares * holding.price;
          const gainLoss = marketValue - holding.costBasis;
          const gainLossTone = gainLoss >= 0 ? "gain" : "loss";
          const realizedGainLoss = realizedGainLossBySymbol[holding.symbol] ?? 0;
          const realizedTone = realizedGainLoss >= 0 ? "gain" : "loss";
          const pricingStatusLabel = getPricingStatusLabel(holding.pricingStatus);
          const pricingBadgeTone = getPricingBadgeTone(holding.pricingStatus);
          const showPricingNote = (holding.pricingStatus === "delayed" || holding.pricingStatus === "unavailable") && Boolean(holding.pricingNote);

          return (
            <GlassCard
              key={holding.symbol}
              style={[styles.card, isTablet && styles.cardTablet]}
              accessible
              accessibilityRole="summary"
              accessibilityLabel={`${holding.symbol} ${holding.name}. ${pricingStatusLabel} pricing.${showPricingNote ? ` ${holding.pricingNote}` : ""} Allocation ${holding.allocation.toFixed(1)} percent. Market value ${marketValue.toFixed(2)} dollars. Unrealized profit or loss ${gainLoss >= 0 ? "gain" : "loss"} ${Math.abs(gainLoss).toFixed(2)} dollars. Realized profit or loss ${realizedGainLoss >= 0 ? "gain" : "loss"} ${Math.abs(realizedGainLoss).toFixed(2)} dollars.`}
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

              <View style={[styles.metricsRow, isTablet && styles.metricsRowTablet]}>
                <Metric label="Shares" value={holding.shares.toFixed(2)} />
                <Metric label="Value" value={`$${marketValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} tone="default" />
                <Metric label="P/L" value={`${gainLoss >= 0 ? "+" : ""}$${gainLoss.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} tone={gainLossTone} />
                <Metric label="Realized" value={`${realizedGainLoss >= 0 ? "+" : ""}$${realizedGainLoss.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} tone={realizedTone} />
              </View>
            </GlassCard>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

function Metric({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "gain" | "loss" }) {
  return (
    <View style={styles.metric} accessible accessibilityLabel={`${label} ${value}`}>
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

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl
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