import { useIsFocused } from "@react-navigation/native";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { FeedbackModal } from "@/src/components/feedback-modal";
import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { TrustStrip } from "@/src/components/trust-strip";
import { useReducedMotion } from "@/src/hooks/use-reduced-motion";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { breakpoints, colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";


export default function SettingsScreen() {
  const { width } = useWindowDimensions();
  const isExpanded = width >= breakpoints.expanded;
  const isReducedMotionEnabled = useReducedMotion();
  const authSession = usePortfolioStore((state) => state.authSession);
  const sessionGuardMessage = usePortfolioStore((state) => state.sessionGuardMessage);
  const backupAccountSyncArtifacts = usePortfolioStore((state) => state.backupAccountSyncArtifacts);
  const restoreAccountSyncArtifacts = usePortfolioStore((state) => state.restoreAccountSyncArtifacts);

  const [cloudBackupFeedback, setCloudBackupFeedback] = useState<string | null>(null);
  const [cloudActionDialog, setCloudActionDialog] = useState<{ title: string; message: string; guidance?: string | null } | null>(null);
  const [pendingCloudAction, setPendingCloudAction] = useState<"backup" | "restore" | null>(null);
  const settingsScrollRef = useRef<ScrollView | null>(null);

  const isCloudBackupConfigured = Boolean(
    (process.env.EXPO_PUBLIC_BACKUP_API_URL ?? "").trim() &&
    (process.env.EXPO_PUBLIC_BACKUP_SECRET ?? "").trim()
  );
  const isCloudActionPending = pendingCloudAction !== null;
  const cloudPendingMessage = pendingCloudAction === "backup"
    ? "Syncing your portfolio to the cloud..."
    : pendingCloudAction === "restore"
      ? "Restoring your portfolio from the cloud..."
      : null;

  async function handleBackupNow() {
    setPendingCloudAction("backup");
    setCloudBackupFeedback("Syncing your portfolio to the cloud...");

    try {
      const result = await backupAccountSyncArtifacts();
      setCloudBackupFeedback(result.message);
      setCloudActionDialog({
        title: result.success ? "Cloud backup" : "Backup issue",
        message: result.message,
        guidance: result.success
          ? "Your latest portfolio snapshot is now synced to your Google Sheet backup."
          : "The Google Sheet sync did not finish. Retry after checking your connection and backup settings."
      });
    } finally {
      setPendingCloudAction(null);
    }
  }

  async function handleRestoreCloudBackup() {
    setPendingCloudAction("restore");
    setCloudBackupFeedback("Restoring your portfolio from the cloud...");

    try {
      const result = await restoreAccountSyncArtifacts();
      setCloudBackupFeedback(result.message);
      setCloudActionDialog({
        title: result.success ? "Cloud restore" : "Restore issue",
        message: result.message,
        guidance: result.success
          ? "The latest Google Sheet backup has been restored on this device."
          : "The restore did not finish. Retry after confirming the Google Sheet backup is reachable."
      });
    } finally {
      setPendingCloudAction(null);
    }
  }

  return (
    <Screen
      eyebrow="Settings"
      title="Controls"
      subtitle="Manage cloud backup preferences."
      showHeader={false}
    >
      <ScrollView
        ref={settingsScrollRef}
        contentContainerStyle={[styles.content, isExpanded && styles.contentExpanded]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <AnimatedSection trigger={`trust-${authSession?.accountId ?? "guest"}`} isReducedMotionEnabled={isReducedMotionEnabled}>
          <TrustStrip />
        </AnimatedSection>
        <AnimatedSection trigger={`header-${authSession?.accountId ?? "guest"}`} delayMs={60} isReducedMotionEnabled={isReducedMotionEnabled}>
          <View style={styles.pageHeader}>
            <Text style={styles.pageEyebrow}>Settings</Text>
            <Text style={styles.pageTitle}>Controls</Text>
            <Text style={styles.pageSubtitle}>Manage cloud backup preferences.</Text>
          </View>
        </AnimatedSection>

        <AnimatedSection trigger={`cloud-${pendingCloudAction ?? "idle"}-${authSession?.accountId ?? "guest"}`} delayMs={140} isReducedMotionEnabled={isReducedMotionEnabled}>
          <GlassCard
          style={styles.card}
          accessible
          accessibilityRole="summary"
          accessibilityLabel={`Cloud backup settings. ${authSession ? `Backup slot ${authSession.accountId}.` : "No backup slot active."}`}
          accessibilityHint="Sync your portfolio to your Google Sheet and restore it on another device."
        >
          <Text style={styles.cardTitle}>Cloud backup</Text>
          <Text style={styles.cardBody}>Sync your portfolio to your private Google Sheet so you can restore it on another phone.</Text>
          <Text style={styles.hintText}>
            Provider: Google Sheets • Status: {isCloudBackupConfigured ? (authSession ? `Ready for ${authSession.accountId}` : "Ready") : "Setup required"}
          </Text>
          <Text style={styles.hintText}>
            {isCloudBackupConfigured
              ? "Your backup uses the Apps Script endpoint you configured in the environment file. Nothing is uploaded on app open; cloud backup runs only when you tap Sync to cloud."
              : "Add your Apps Script URL and secret in the environment file, then rebuild and reinstall the APK to enable cloud backup."}
          </Text>
          <Text style={styles.hintText}>
            For safe testing, point the environment to a separate sheet or use a separate backup account slot so sandbox data stays isolated from your main records.
          </Text>

          {cloudPendingMessage ? (
            <View
              style={styles.loadingNotice}
              accessible
              accessibilityLabel={cloudPendingMessage}
              accessibilityLiveRegion="polite"
            >
              <ActivityIndicator color={colors.primaryAction} size="small" />
              <Text style={styles.loadingNoticeText}>{cloudPendingMessage}</Text>
            </View>
          ) : null}

          <View style={styles.cloudActionRow}>
            <Pressable
              onPress={() => {
                void handleBackupNow();
              }}
              style={({ pressed }) => [styles.primaryAction, pressed ? styles.actionPressed : undefined, (!isCloudBackupConfigured || isCloudActionPending) ? styles.actionDisabled : undefined]}
              disabled={!isCloudBackupConfigured || isCloudActionPending}
              accessibilityRole="button"
              accessibilityLabel="Sync portfolio to cloud backup"
            >
              {pendingCloudAction === "backup" ? <ActivityIndicator color={colors.primaryActionText} size="small" /> : null}
              <Text style={styles.primaryActionText}>{pendingCloudAction === "backup" ? "Syncing..." : "Sync to cloud"}</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                void handleRestoreCloudBackup();
              }}
              style={({ pressed }) => [styles.secondaryAction, pressed ? styles.actionPressed : undefined, (!isCloudBackupConfigured || isCloudActionPending) ? styles.actionDisabled : undefined]}
              disabled={!isCloudBackupConfigured || isCloudActionPending}
              accessibilityRole="button"
              accessibilityLabel="Restore portfolio from cloud backup"
            >
              {pendingCloudAction === "restore" ? <ActivityIndicator color={colors.text} size="small" /> : null}
              <Text style={styles.secondaryActionText}>{pendingCloudAction === "restore" ? "Restoring..." : "Restore from cloud"}</Text>
            </Pressable>
          </View>

          {cloudBackupFeedback ? <Text style={styles.feedbackText}>{cloudBackupFeedback}</Text> : null}
          {sessionGuardMessage ? <Text style={styles.feedbackText}>{sessionGuardMessage}</Text> : null}
          </GlassCard>
        </AnimatedSection>

        <FeedbackModal
          visible={Boolean(cloudActionDialog)}
          title={cloudActionDialog?.title ?? "Cloud backup"}
          message={cloudActionDialog?.message}
          guidance={cloudActionDialog?.guidance}
          actionLabel="Done"
          onClose={() => setCloudActionDialog(null)}
        />
      </ScrollView>
    </Screen>
  );
}

// ─── Animated Section ────────────────────────────────────────────────────────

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
  flexFill: {
    flex: 1
  },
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
    borderRadius: radius.lg
  },
  cardTitle: {
    color: colors.text,
    marginBottom: spacing.xs,
    ...typography.section
  },
  cardBody: {
    color: colors.textMuted,
    marginBottom: spacing.md,
    ...typography.body
  },
  formField: {
    marginBottom: spacing.md,
    gap: spacing.xs
  },
  fieldLabel: {
    color: colors.text,
    ...typography.label
  },
  formInput: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...typography.body
  },
  inlineOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  chip: {
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted
  },
  chipSelected: {
    backgroundColor: colors.primaryAction,
    borderColor: colors.primaryAction
  },
  chipPressed: {
    opacity: 0.88
  },
  chipText: {
    color: colors.text,
    ...typography.label
  },
  chipTextSelected: {
    color: colors.primaryActionText
  },
  toggle: {
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted
  },
  toggleEnabled: {
    borderColor: colors.primaryAction,
    backgroundColor: "rgba(200, 255, 46, 0.15)"
  },
  togglePressed: {
    opacity: 0.88
  },
  toggleText: {
    color: colors.text,
    ...typography.label
  },
  toggleTextEnabled: {
    color: colors.primaryAction
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.sm
  },
  cloudActionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.md,
    marginBottom: spacing.sm
  },
  primaryAction: {
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs
  },
  primaryActionText: {
    color: colors.primaryActionText,
    ...typography.label
  },
  secondaryAction: {
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs
  },
  secondaryActionText: {
    color: colors.text,
    ...typography.label
  },
  dangerAction: {
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.loss,
    backgroundColor: "rgba(255, 107, 122, 0.16)",
    justifyContent: "center"
  },
  dangerActionText: {
    color: colors.loss,
    ...typography.label
  },
  actionPressed: {
    opacity: 0.88
  },
  actionDisabled: {
    opacity: 0.5
  },
  hintText: {
    color: colors.textMuted,
    ...typography.body
  },
  loadingNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primaryAction,
    backgroundColor: colors.surfaceMuted,
    marginTop: spacing.md
  },
  loadingNoticeText: {
    color: colors.text,
    flex: 1,
    ...typography.body
  },
  feedbackText: {
    marginTop: spacing.xs,
    color: colors.text,
    ...typography.body
  },
  confirmCard: {
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted
  },
  toggleGroup: {
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.md,
    padding: spacing.sm,
    backgroundColor: colors.surfaceMuted
  },
  toggleMeta: {
    flex: 1,
    gap: spacing.xs
  },
  channelList: {
    gap: spacing.sm
  },
  channelRow: {
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.md,
    padding: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm
  },
  channelMeta: {
    flex: 1,
    gap: spacing.xs
  },
  channelTitle: {
    color: colors.text,
    ...typography.label
  },
  channelDetail: {
    color: colors.textMuted,
    ...typography.body
  },
  timeDisplayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.md,
    padding: spacing.sm,
    backgroundColor: colors.surfaceMuted
  },
  timeInputMeta: {
    flex: 1,
    gap: spacing.xs
  },
  timeDisplayBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primaryAction,
    backgroundColor: "rgba(200,255,46,0.1)"
  },
  timeDisplayText: {
    color: colors.primaryAction,
    fontSize: 18,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    letterSpacing: 1
  }
});
