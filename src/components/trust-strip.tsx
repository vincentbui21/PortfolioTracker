import { StyleSheet, Text, View } from "react-native";

import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";

type TrustState = "online" | "offline";
type TrustToneStyle = "onlineState" | "offlineState";

const trustStateMeta: Record<TrustState, { label: string; toneStyle: TrustToneStyle }> = {
  online: {
    label: "Online",
    toneStyle: "onlineState"
  },
  offline: {
    label: "Offline",
    toneStyle: "offlineState"
  }
};

export function TrustStrip() {
  const isOffline = usePortfolioStore((state) => state.isOffline);

  const state: TrustState = isOffline ? "offline" : "online";
  const meta = trustStateMeta[state];

  return (
    <View
      style={styles.stripContainer}
      accessible
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      accessibilityLabel={`Portfolio trust status: ${meta.label}`}
      accessibilityHint="Communicates network connectivity status for the portfolio."
    >
      <View style={styles.strip}>
        <View pointerEvents="none" style={styles.liquidGlow} />
        <View pointerEvents="none" style={styles.liquidHighlight} />
        <View style={styles.headerRow}>
          <Text style={styles.title}>Portfolio trust</Text>
          <View style={[styles.stateBadge, styles[meta.toneStyle]]}>
            <Text style={styles.stateBadgeText}>{meta.label}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stripContainer: {
    marginBottom: spacing.lg,
    backgroundColor: "transparent"
  },
  strip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: "rgba(246, 250, 255, 0.26)",
    backgroundColor: "rgba(137, 164, 206, 0.18)",
    overflow: "hidden",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    minHeight: touchTargets.comfortable,
    boxShadow: "0px 10px 24px rgba(0, 0, 0, 0.28)",
    elevation: 7
  },
  liquidGlow: {
    position: "absolute",
    width: "55%",
    height: "190%",
    top: "-50%",
    left: "-8%",
    backgroundColor: "rgba(214, 233, 255, 0.25)",
    borderRadius: radius.pill,
    transform: [{ rotate: "-8deg" }]
  },
  liquidHighlight: {
    position: "absolute",
    width: "42%",
    height: "130%",
    top: "-20%",
    right: "-4%",
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: radius.pill,
    transform: [{ rotate: "10deg" }]
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm
  },
  title: {
    color: colors.text,
    ...typography.label,
    fontWeight: "700",
    letterSpacing: 0.35
  },
  stateBadge: {
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    boxShadow: "0px 2px 10px rgba(1, 0, 0, 0.2)",
    elevation: 2
  },
  onlineState: {
    backgroundColor: "rgba(124, 255, 138, 0.92)",
    borderColor: "rgba(52, 219, 104, 0.98)"
  },
  offlineState: {
    backgroundColor: "rgba(255, 107, 122, 0.95)",
    borderColor: "rgba(247, 72, 91, 1)"
  },
  stateBadgeText: {
    color: colors.primaryActionText,
    ...typography.label,
    fontWeight: "800"
  }
});