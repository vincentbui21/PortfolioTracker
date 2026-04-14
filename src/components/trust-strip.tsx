import { StyleSheet, Text, View } from "react-native";

import { GlassCard } from "@/src/components/glass-card";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";

type TrustState = "fresh" | "stale" | "loading" | "offline";

const trustStateMeta: Record<TrustState, { label: string; helper: string; toneStyle: keyof typeof styles }> = {
  fresh: {
    label: "Fresh data",
    helper: "Synced recently and ready for use.",
    toneStyle: "freshState"
  },
  stale: {
    label: "Stale data",
    helper: "Showing cached values until a refresh completes.",
    toneStyle: "staleState"
  },
  loading: {
    label: "Loading data",
    helper: "Portfolio content is still being prepared.",
    toneStyle: "loadingState"
  },
  offline: {
    label: "Offline mode",
    helper: "Using cached portfolio data while network access is unavailable.",
    toneStyle: "offlineState"
  }
};

export function TrustStrip() {
  const isLoading = usePortfolioStore((state) => state.isLoading);
  const isOffline = usePortfolioStore((state) => state.isOffline);
  const isDataStale = usePortfolioStore((state) => state.isDataStale);
  const pendingSyncCount = usePortfolioStore((state) => state.pendingSyncCount);
  const pricingStatusMessage = usePortfolioStore((state) => state.pricingStatusMessage);

  const state: TrustState = isLoading ? "loading" : isOffline || pendingSyncCount > 0 ? "offline" : isDataStale ? "stale" : "fresh";
  const meta = trustStateMeta[state];
  const syncMessage = state === "offline" && pendingSyncCount > 0
    ? `${pendingSyncCount} queued write${pendingSyncCount === 1 ? "" : "s"} will sync after reconnect.`
    : null;
  const helper = [meta.helper, pricingStatusMessage, syncMessage].filter(Boolean).join(" ");

  return (
    <GlassCard
      style={styles.strip}
      accessible
      accessibilityRole="status"
      accessibilityLiveRegion="polite"
      accessibilityLabel={`Trust strip. ${meta.label}. ${helper}`}
      accessibilityHint="Communicates freshness, network, and loading state across portfolio surfaces."
    >
      <View style={styles.headerRow}>
        <Text style={styles.title}>Portfolio trust</Text>
        <View style={[styles.stateBadge, styles[meta.toneStyle]]}>
          <Text style={styles.stateBadgeText}>{meta.label}</Text>
        </View>
      </View>

      <View style={styles.pillRow}>
        {(Object.keys(trustStateMeta) as TrustState[]).map((key) => {
          const active = key === state;
          const item = trustStateMeta[key];

          return (
            <View key={key} style={[styles.pill, active ? styles.pillActive : styles.pillInactive]} accessible accessibilityRole="text" accessibilityLabel={item.label}>
              <Text style={[styles.pillText, active ? styles.pillTextActive : styles.pillTextInactive]}>{item.label}</Text>
            </View>
          );
        })}
      </View>

      <Text style={styles.helper}>{helper}</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  strip: {
    marginBottom: spacing.lg,
    padding: spacing.md
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  title: {
    color: colors.text,
    ...typography.section
  },
  stateBadge: {
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1
  },
  stateBadgeText: {
    color: colors.text,
    ...typography.label
  },
  freshState: {
    backgroundColor: colors.chartGlow,
    borderColor: colors.primaryAction
  },
  staleState: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.divider
  },
  loadingState: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.divider
  },
  offlineState: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.lossText
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  pill: {
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1
  },
  pillActive: {
    backgroundColor: colors.primaryAction,
    borderColor: colors.primaryAction
  },
  pillInactive: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.divider
  },
  pillText: {
    ...typography.label
  },
  pillTextActive: {
    color: colors.primaryActionText
  },
  pillTextInactive: {
    color: colors.textMuted
  },
  helper: {
    color: colors.textMuted,
    ...typography.body
  }
});