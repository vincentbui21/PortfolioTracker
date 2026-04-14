import { Screen } from "@/src/components/screen";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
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
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>Total value</Text>
          <Text style={styles.heroValue}>${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Text>
          <Text style={styles.heroMeta}>
            {dayChange >= 0 ? "+" : ""}
            {dayChange.toFixed(2)} today • {dayChangePercent.toFixed(2)}%
          </Text>
        </View>

        <View style={styles.summaryRow}>
          <SummaryCard label="Holdings" value={`${holdingsCount}`} />
          <SummaryCard label="Tracked risk" value="Moderate" />
        </View>

        <Pressable style={styles.primaryAction}>
          <Text style={styles.primaryActionText}>Add first transaction</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryCard}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 28,
    gap: 16
  },
  heroCard: {
    borderRadius: 28,
    backgroundColor: "#0f172a",
    padding: 24,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4
  },
  heroLabel: {
    color: "#94a3b8",
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 1.2,
    marginBottom: 10
  },
  heroValue: {
    color: "#f8fafc",
    fontSize: 34,
    fontWeight: "800",
    lineHeight: 42
  },
  heroMeta: {
    color: "#cbd5e1",
    marginTop: 10,
    fontSize: 14
  },
  summaryRow: {
    flexDirection: "row",
    gap: 12
  },
  summaryCard: {
    flex: 1,
    borderRadius: 20,
    backgroundColor: "#ffffff",
    padding: 16,
    borderWidth: 1,
    borderColor: "#dbe3ee"
  },
  summaryLabel: {
    color: "#64748b",
    fontSize: 13,
    marginBottom: 6
  },
  summaryValue: {
    color: "#0f172a",
    fontSize: 18,
    fontWeight: "700"
  },
  primaryAction: {
    borderRadius: 18,
    backgroundColor: "#0f766e",
    alignItems: "center",
    paddingVertical: 16
  },
  primaryActionText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700"
  }
});