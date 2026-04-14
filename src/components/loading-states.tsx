import { StyleSheet, View } from "react-native";

import { GlassCard } from "@/src/components/glass-card";
import { Skeleton } from "@/src/components/skeleton";
import { colors, radius, spacing } from "@/src/theme/design-tokens";

export function DashboardSkeleton() {
  return (
    <View style={styles.stack} accessible accessibilityLabel="Loading portfolio overview">
      <GlassCard style={styles.heroCard}>
        <Skeleton style={styles.lineSm} />
        <Skeleton style={styles.lineLg} />
        <Skeleton style={styles.lineMd} />
      </GlassCard>

      <View style={styles.summaryRow}>
        <GlassCard style={styles.summaryCard}>
          <Skeleton style={styles.lineSm} />
          <Skeleton style={styles.lineMd} />
        </GlassCard>
        <GlassCard style={styles.summaryCard}>
          <Skeleton style={styles.lineSm} />
          <Skeleton style={styles.lineMd} />
        </GlassCard>
      </View>

      <GlassCard>
        <Skeleton style={styles.chartTitle} />
        <Skeleton style={styles.chartBar} />
        <Skeleton style={styles.chartBarShort} />
        <Skeleton style={styles.chartBarMed} />
      </GlassCard>

      <Skeleton style={styles.button} />
    </View>
  );
}

export function HoldingsSkeleton() {
  return (
    <View style={styles.stack} accessible accessibilityLabel="Loading holdings list">
      {[0, 1, 2].map((index) => (
        <GlassCard key={index} style={styles.holdingCard}>
          <Skeleton style={styles.lineMd} />
          <Skeleton style={styles.lineSm} />
          <View style={styles.metricRow}>
            <Skeleton style={styles.metricSkeleton} />
            <Skeleton style={styles.metricSkeleton} />
            <Skeleton style={styles.metricSkeleton} />
          </View>
        </GlassCard>
      ))}
    </View>
  );
}

export function ActivitySkeleton() {
  return (
    <View style={styles.stack} accessible accessibilityLabel="Loading recent activity">
      {[0, 1, 2].map((index) => (
        <GlassCard key={index} style={styles.activityCard}>
          <View style={styles.activityRow}>
            <Skeleton style={styles.dot} />
            <View style={{ flex: 1 }}>
              <Skeleton style={styles.lineMd} />
              <Skeleton style={styles.lineSm} />
            </View>
            <Skeleton style={styles.timeSkeleton} />
          </View>
        </GlassCard>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing.md
  },
  heroCard: {
    minHeight: 154,
    gap: spacing.md
  },
  summaryRow: {
    flexDirection: "row",
    gap: spacing.md
  },
  summaryCard: {
    flex: 1,
    minHeight: 104,
    gap: spacing.sm
  },
  holdingCard: {
    minHeight: 128,
    gap: spacing.sm
  },
  activityCard: {
    minHeight: 104
  },
  metricRow: {
    flexDirection: "row",
    gap: spacing.sm
  },
  metricSkeleton: {
    flex: 1,
    height: 56
  },
  lineSm: {
    height: 14,
    width: "40%",
    borderRadius: radius.pill
  },
  lineMd: {
    height: 18,
    width: "68%",
    borderRadius: radius.pill
  },
  lineLg: {
    height: 34,
    width: "82%",
    borderRadius: radius.pill
  },
  chartTitle: {
    height: 16,
    width: "34%",
    marginBottom: spacing.lg
  },
  chartBar: {
    height: 18,
    width: "100%",
    marginBottom: spacing.sm
  },
  chartBarShort: {
    height: 18,
    width: "78%",
    marginBottom: spacing.sm
  },
  chartBarMed: {
    height: 18,
    width: "90%"
  },
  button: {
    height: 48,
    width: "100%",
    borderRadius: radius.md
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: radius.pill
  },
  timeSkeleton: {
    height: 16,
    width: 56,
    marginLeft: spacing.sm
  },
  activityRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md
  }
});