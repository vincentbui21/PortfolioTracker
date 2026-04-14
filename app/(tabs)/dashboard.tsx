import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { MoneyText } from "@/src/components/money-text";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, typography } from "@/src/theme/design-tokens";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

export default function DashboardScreen() {
  const portfolioName = usePortfolioStore((state) => state.portfolioName);
  const totalValue = usePortfolioStore((state) => state.totalValue);
  const dayChange = usePortfolioStore((state) => state.dayChange);
  const dayChangePercent = usePortfolioStore((state) => state.dayChangePercent);
  const holdingsCount = usePortfolioStore((state) => state.holdings.length);

  return (
    <Screen
      eyebrow="Portfolio overview"
      title={portfolioName}
      subtitle="Baseline tabs scaffold with a ready state layer and Android build config."
    >
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <GlassCard style={styles.heroCard}>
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

        <View style={styles.summaryRow}>
          <SummaryCard label="Holdings" value={`${holdingsCount}`} numeric />
          <SummaryCard label="Tracked risk" value="Moderate" />
        </View>

        <Pressable style={styles.primaryAction}>
          <Text style={styles.primaryActionText}>Add first transaction</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

function SummaryCard({ label, value, numeric = false }: { label: string; value: string; numeric?: boolean }) {
  return (
    <GlassCard style={styles.summaryCard}>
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

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.xxl,
    gap: spacing.lg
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
  summaryRow: {
    flexDirection: "row",
    gap: spacing.md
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
    paddingVertical: spacing.lg,
    marginTop: spacing.xs
  },
  primaryActionText: {
    color: colors.primaryActionText,
    ...typography.section
  }
});