import { useIsFocused } from "@react-navigation/native";
import { useEffect, useMemo, type ReactNode } from "react";

import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { ActivitySkeleton } from "@/src/components/loading-states";
import { TrustStrip } from "@/src/components/trust-strip";
import { useReducedMotion } from "@/src/hooks/use-reduced-motion";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";
import { Animated, Easing, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { breakpoints } from "@/src/theme/design-tokens";

export default function ActivityScreen() {
  const activities = usePortfolioStore((state) => state.activities);
  const isLoading = usePortfolioStore((state) => state.isLoading);
  const { width } = useWindowDimensions();
  const isTablet = width >= breakpoints.tablet;
  const isExpanded = width >= breakpoints.expanded;
  const isReducedMotionEnabled = useReducedMotion();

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
      showHeader={false}
    >
      <ScrollView contentContainerStyle={[styles.content, isExpanded && styles.contentExpanded]} showsVerticalScrollIndicator={false}>
        <AnimatedSection trigger={`trust-${activities.length}`} isReducedMotionEnabled={isReducedMotionEnabled}>
          <TrustStrip />
        </AnimatedSection>
        <AnimatedSection trigger={`header-${activities.length}`} delayMs={60} isReducedMotionEnabled={isReducedMotionEnabled}>
          <View style={styles.pageHeader}>
            <Text style={styles.pageEyebrow}>Activity</Text>
            <Text style={styles.pageTitle}>Recent events</Text>
            <Text style={styles.pageSubtitle}>A baseline feed for trades, sync events, and portfolio milestones.</Text>
          </View>
        </AnimatedSection>
        {activities.map((activity, index) => (
          <AnimatedSection key={activity.id} trigger={`${activity.id}-${activity.timestamp}`} delayMs={120 + Math.min(index * 45, 240)} isReducedMotionEnabled={isReducedMotionEnabled}>
            <GlassCard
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
          </AnimatedSection>
        ))}
      </ScrollView>
    </Screen>
  );
}

function AnimatedSection({
  children,
  trigger,
  delayMs = 0,
  durationMs = 520,
  isReducedMotionEnabled
}: {
  children: ReactNode;
  trigger: string | number;
  delayMs?: number;
  durationMs?: number;
  isReducedMotionEnabled: boolean;
}) {
  const progress = useSettleMotion(trigger, isReducedMotionEnabled, {
    delayMs,
    durationMs,
    fromValue: 0
  });

  return <Animated.View style={getSectionRevealStyle(progress)}>{children}</Animated.View>;
}

function useSettleMotion(
  trigger: string | number,
  isReducedMotionEnabled: boolean,
  options?: {
    delayMs?: number;
    durationMs?: number;
    fromValue?: number;
  }
) {
  const isFocused = useIsFocused();
  const progress = useMemo(() => new Animated.Value(1), []);
  const delayMs = options?.delayMs ?? 0;
  const durationMs = options?.durationMs ?? 420;
  const fromValue = options?.fromValue ?? 0;

  useEffect(() => {
    if (!isFocused) {
      return;
    }

    if (isReducedMotionEnabled) {
      progress.setValue(1);
      return;
    }

    progress.stopAnimation();
    progress.setValue(fromValue);
    Animated.timing(progress, {
      toValue: 1,
      duration: durationMs,
      delay: delayMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web"
    }).start();

    return () => {
      progress.stopAnimation();
    };
  }, [delayMs, durationMs, fromValue, isFocused, isReducedMotionEnabled, progress, trigger]);

  return progress;
}

function getSectionRevealStyle(progress: Animated.Value) {
  return {
    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }),
    transform: [
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) }
    ]
  };
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl
  },
  pageHeader: {
    gap: spacing.xs
  },
  pageEyebrow: {
    color: colors.primaryAction,
    ...typography.eyebrow
  },
  pageTitle: {
    color: colors.text,
    ...typography.title
  },
  pageSubtitle: {
    color: colors.textMuted,
    maxWidth: 360,
    ...typography.body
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