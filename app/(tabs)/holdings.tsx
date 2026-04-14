import { Screen } from "@/src/components/screen";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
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

          return (
            <View key={holding.symbol} style={styles.card}>
              <View style={styles.cardHeader}>
                <View>
                  <Text style={styles.symbol}>{holding.symbol}</Text>
                  <Text style={styles.name}>{holding.name}</Text>
                </View>
                <Text style={styles.allocation}>{holding.allocation.toFixed(1)}%</Text>
              </View>

              <View style={styles.metricsRow}>
                <Metric label="Shares" value={holding.shares.toFixed(2)} />
                <Metric label="Value" value={`$${marketValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} />
                <Metric label="P/L" value={`${gainLoss >= 0 ? "+" : ""}$${gainLoss.toLocaleString(undefined, { minimumFractionDigits: 2 })}`} />
              </View>
            </View>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 14,
    paddingBottom: 28
  },
  card: {
    borderRadius: 24,
    backgroundColor: "#ffffff",
    padding: 18,
    borderWidth: 1,
    borderColor: "#dbe3ee"
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 14
  },
  symbol: {
    color: "#0f172a",
    fontSize: 22,
    fontWeight: "800"
  },
  name: {
    color: "#64748b",
    fontSize: 14,
    marginTop: 2
  },
  allocation: {
    color: "#0f766e",
    fontSize: 14,
    fontWeight: "700"
  },
  metricsRow: {
    flexDirection: "row",
    gap: 10
  },
  metric: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: "#f8fafc",
    padding: 12
  },
  metricLabel: {
    color: "#64748b",
    fontSize: 12,
    marginBottom: 6
  },
  metricValue: {
    color: "#0f172a",
    fontSize: 13,
    fontWeight: "700"
  }
});