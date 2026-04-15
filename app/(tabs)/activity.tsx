import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { ActivitySkeleton } from "@/src/components/loading-states";
import { TrustStrip } from "@/src/components/trust-strip";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { breakpoints } from "@/src/theme/design-tokens";

export default function ActivityScreen() {
  const activities = usePortfolioStore((state) => state.activities);
  const isLoading = usePortfolioStore((state) => state.isLoading);
  const { width } = useWindowDimensions();
  const isTablet = width >= breakpoints.tablet;
  const isExpanded = width >= breakpoints.expanded;

  if (isLoading) {
    return (
      <Screen eyebrow="Activity" title="Recent events" subtitle="A baseline feed for trades, sync events, and portfolio milestones.">
        <ActivitySkeleton />
      </Screen>
    );
  }

  return (
    <Screen
      eyebrow="Activity"
      title="Recent events"
      subtitle="A baseline feed for trades, sync events, and portfolio milestones."
    >
      <ScrollView contentContainerStyle={[styles.content, isExpanded && styles.contentExpanded]} showsVerticalScrollIndicator={false}>
        <TrustStrip />
        {activities.map((activity) => (
          <GlassCard
            key={activity.id}
            style={[styles.card, isTablet && styles.cardTablet]}
            accessible
            accessibilityRole="summary"
            accessibilityLabel={`${activity.title}. ${activity.detail}. ${activity.timestamp}.`}
            accessibilityHint="Activity feed item with current portfolio event details."
          >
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
    ...typography.valueSmall,
    minHeight: touchTargets.minimum
  }
});