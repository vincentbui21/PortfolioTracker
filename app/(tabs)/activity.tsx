import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, typography } from "@/src/theme/design-tokens";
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
          <GlassCard key={activity.id} style={styles.card}>
            <View style={styles.row}>
              <View style={styles.dot} />
              <View style={styles.textBlock}>
                <Text style={styles.title}>{activity.title}</Text>
                <Text style={styles.detail}>{activity.detail}</Text>
              </View>
              <Text style={styles.timestamp}>{activity.timestamp}</Text>
            </View>
          </GlassCard>
        ))}
      </ScrollView>
    </Screen>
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
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    marginTop: 5
  },
  textBlock: {
    flex: 1
  },
  title: {
    color: colors.text,
    marginBottom: spacing.xs,
    ...typography.section
  },
  detail: {
    color: colors.textMuted,
    ...typography.body
  },
  timestamp: {
    color: colors.textMuted,
    ...typography.valueSmall
  }
});