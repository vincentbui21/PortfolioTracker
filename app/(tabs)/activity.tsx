import { Screen } from "@/src/components/screen";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { ScrollView, StyleSheet, Text, View } from "react-native";

export default function ActivityScreen() {
  const activities = usePortfolioStore((state) => state.activities);

  return (
    <Screen
      eyebrow="Activity"
      title="Recent events"
      subtitle="A baseline feed for trades, sync events, and portfolio milestones."
    >
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {activities.map((activity) => (
          <View key={activity.id} style={styles.card}>
            <View style={styles.row}>
              <View style={styles.dot} />
              <View style={styles.textBlock}>
                <Text style={styles.title}>{activity.title}</Text>
                <Text style={styles.detail}>{activity.detail}</Text>
              </View>
              <Text style={styles.timestamp}>{activity.timestamp}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 12,
    paddingBottom: 28
  },
  card: {
    borderRadius: 20,
    backgroundColor: "#ffffff",
    padding: 16,
    borderWidth: 1,
    borderColor: "#dbe3ee"
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 999,
    backgroundColor: "#0f766e",
    marginTop: 5
  },
  textBlock: {
    flex: 1
  },
  title: {
    color: "#0f172a",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4
  },
  detail: {
    color: "#64748b",
    fontSize: 14,
    lineHeight: 20
  },
  timestamp: {
    color: "#94a3b8",
    fontSize: 12,
    fontWeight: "600"
  }
});