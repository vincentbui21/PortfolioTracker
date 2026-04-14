import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { MoneyText } from "@/src/components/money-text";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, typography } from "@/src/theme/design-tokens";
import { ScrollView, StyleSheet, Text, View } from "react-native";

export default function HoldingsScreen() {
  const holdings = usePortfolioStore((state) => state.holdings);

  return (
    <Screen
      eyebrow="Holdings"
      title="Positions"
      subtitle="A starter view for tracking allocations, cost basis, and live valuation."
    >
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {holdings.map((holding) => {
          const marketValue = holding.shares * holding.price;
          const gainLoss = marketValue - holding.costBasis;
          const gainLossTone = gainLoss >= 0 ? "gain" : "loss";

          return (
            <GlassCard key={holding.symbol} style={styles.card}>
              <View style={styles.cardHeader}>
                <View>
                  <Text style={styles.symbol}>{holding.symbol}</Text>
                  <Text style={styles.name}>{holding.name}</Text>
                </View>
                <MoneyText tone="primary" variant="small" style={styles.allocation}>
                  {holding.allocation.toFixed(1)}%
                </MoneyText>
              </View>

              <View style={styles.metricsRow}>
                <Metric label="Shares" value={holding.shares.toFixed(2)} />
                <Metric label="Value" value={`$${marketValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} tone="default" />
                <Metric label="P/L" value={`${gainLoss >= 0 ? "+" : ""}$${gainLoss.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} tone={gainLossTone} />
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
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <MoneyText tone={tone} variant="small" style={styles.metricValue}>
        {value}
      </MoneyText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl
  },
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface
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
  allocation: {
    color: colors.primaryAction,
    ...typography.valueSmall
  },
  metricsRow: {
    flexDirection: "row",
    gap: spacing.sm
  },
  metric: {
    flex: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md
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