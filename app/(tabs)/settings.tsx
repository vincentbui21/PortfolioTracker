import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";

import { Screen } from "@/src/components/screen";
import { GlassCard } from "@/src/components/glass-card";
import { TrustStrip } from "@/src/components/trust-strip";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { breakpoints, colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";

type LockTimeout = 1 | 5 | 15;

const LOCK_TIMEOUT_OPTIONS: LockTimeout[] = [1, 5, 15];

export default function SettingsScreen() {
  const { width } = useWindowDimensions();
  const isExpanded = width >= breakpoints.expanded;
  const authSession = usePortfolioStore((state) => state.authSession);
  const sessionGuardMessage = usePortfolioStore((state) => state.sessionGuardMessage);
  const notificationPreferences = usePortfolioStore((state) => state.notificationPreferences);
  const startAuthenticatedSession = usePortfolioStore((state) => state.startAuthenticatedSession);
  const endAuthenticatedSession = usePortfolioStore((state) => state.endAuthenticatedSession);
  const restoreAccountSyncArtifacts = usePortfolioStore((state) => state.restoreAccountSyncArtifacts);
  const setNotificationPermission = usePortfolioStore((state) => state.setNotificationPermission);
  const setNotificationPreferenceEnabled = usePortfolioStore((state) => state.setNotificationPreferenceEnabled);
  const setNotificationChannelEnabled = usePortfolioStore((state) => state.setNotificationChannelEnabled);

  const [sessionAccountId, setSessionAccountId] = useState("primary-account");
  const [sessionToken, setSessionToken] = useState("demo-session-token");
  const [authFeedback, setAuthFeedback] = useState<string | null>(null);
  const [notificationFeedback, setNotificationFeedback] = useState<string | null>(null);
  const [pendingPermissionConfirm, setPendingPermissionConfirm] = useState<"unknown" | "granted" | "denied" | null>(null);

  const [lockTimeoutMinutes, setLockTimeoutMinutes] = useState<LockTimeout>(5);
  const [autoLockEnabled, setAutoLockEnabled] = useState(true);
  const [protectCriticalActions, setProtectCriticalActions] = useState(true);

  async function handleStartAuthenticatedSession() {
    setAuthFeedback(null);
    const result = await startAuthenticatedSession({
      accountId: sessionAccountId,
      sessionToken
    });
    setAuthFeedback(result.message);
  }

  async function handleEndAuthenticatedSession() {
    await endAuthenticatedSession();
    setAuthFeedback("Authenticated sync session ended.");
  }

  async function handleRestoreAccountSyncArtifacts() {
    setAuthFeedback(null);
    const result = await restoreAccountSyncArtifacts();
    setAuthFeedback(result.message);
  }

  async function handleSetNotificationPermission(permission: "unknown" | "granted" | "denied", offlineGuardAcknowledged = false) {
    setNotificationFeedback(null);
    const result = await setNotificationPermission({ permission, offlineGuardAcknowledged });

    if (!result.success && result.guardrail?.class === "guarded" && result.guardrail.requiresConfirmation) {
      setPendingPermissionConfirm(permission);
      setNotificationFeedback(result.error);
      return;
    }

    if (!result.success) {
      setNotificationFeedback(result.error);
      return;
    }

    setPendingPermissionConfirm(null);
    setNotificationFeedback(result.message);
  }

  async function handleSetNotificationPreferenceEnabled(enabled: boolean) {
    setNotificationFeedback(null);
    const result = await setNotificationPreferenceEnabled({ enabled });

    if (!result.success) {
      setNotificationFeedback(result.error);
      return;
    }

    setNotificationFeedback(result.message);
  }

  async function handleSetNotificationChannelEnabled(channelId: "price-alerts" | "sync-digest", enabled: boolean) {
    setNotificationFeedback(null);
    const result = await setNotificationChannelEnabled({ channelId, enabled });

    if (!result.success) {
      setNotificationFeedback(result.error);
      return;
    }

    setNotificationFeedback(result.message);
  }

  return (
    <Screen
      eyebrow="Settings"
      title="Controls"
      subtitle="Manage session guard behavior and notification preferences."
    >
      <ScrollView contentContainerStyle={[styles.content, isExpanded && styles.contentExpanded]} showsVerticalScrollIndicator={false}>
        <TrustStrip />
        <GlassCard
          style={styles.card}
          accessible
          accessibilityRole="summary"
          accessibilityLabel="Session guard settings"
          accessibilityHint="Configure lock timeout and protection behavior for session-sensitive actions."
        >
          <Text style={styles.cardTitle}>Session guard</Text>
          <Text style={styles.cardBody}>Control lock timeout and protection behavior for account-scoped sync operations.</Text>

          <View style={styles.formField}>
            <Text style={styles.fieldLabel}>Account id</Text>
            <TextInput
              value={sessionAccountId}
              onChangeText={setSessionAccountId}
              placeholder="account-id"
              placeholderTextColor={colors.textSubtle}
              autoCorrect={false}
              autoCapitalize="none"
              style={styles.formInput}
            />
          </View>

          <View style={styles.formField}>
            <Text style={styles.fieldLabel}>Session token</Text>
            <TextInput
              value={sessionToken}
              onChangeText={setSessionToken}
              placeholder="token"
              placeholderTextColor={colors.textSubtle}
              autoCorrect={false}
              autoCapitalize="none"
              secureTextEntry
              style={styles.formInput}
            />
          </View>

          <View style={styles.formField}>
            <Text style={styles.fieldLabel}>Lock timeout</Text>
            <View style={styles.inlineOptions}>
              {LOCK_TIMEOUT_OPTIONS.map((minutes) => {
                const selected = minutes === lockTimeoutMinutes;

                return (
                  <Pressable
                    key={minutes}
                    onPress={() => setLockTimeoutMinutes(minutes)}
                    style={({ pressed }) => [styles.chip, selected ? styles.chipSelected : undefined, pressed ? styles.chipPressed : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel={`Lock timeout ${minutes} minutes`}
                    accessibilityState={{ selected }}
                  >
                    <Text style={[styles.chipText, selected ? styles.chipTextSelected : undefined]}>{minutes}m</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.formField}>
            <Text style={styles.fieldLabel}>Protection behavior</Text>
            <View style={styles.inlineOptions}>
              <Pressable
                onPress={() => setAutoLockEnabled((value) => !value)}
                style={({ pressed }) => [styles.toggle, autoLockEnabled ? styles.toggleEnabled : undefined, pressed ? styles.togglePressed : undefined]}
                accessibilityRole="switch"
                accessibilityState={{ checked: autoLockEnabled }}
                accessibilityLabel="Auto lock session"
              >
                <Text style={[styles.toggleText, autoLockEnabled ? styles.toggleTextEnabled : undefined]}>{autoLockEnabled ? "Auto lock on" : "Auto lock off"}</Text>
              </Pressable>

              <Pressable
                onPress={() => setProtectCriticalActions((value) => !value)}
                style={({ pressed }) => [styles.toggle, protectCriticalActions ? styles.toggleEnabled : undefined, pressed ? styles.togglePressed : undefined]}
                accessibilityRole="switch"
                accessibilityState={{ checked: protectCriticalActions }}
                accessibilityLabel="Protect critical sync actions"
              >
                <Text style={[styles.toggleText, protectCriticalActions ? styles.toggleTextEnabled : undefined]}>{protectCriticalActions ? "Critical action protection on" : "Critical action protection off"}</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.actionRow}>
            <Pressable
              onPress={() => {
                void handleStartAuthenticatedSession();
              }}
              style={({ pressed }) => [styles.primaryAction, pressed ? styles.actionPressed : undefined]}
              accessibilityRole="button"
              accessibilityLabel="Authenticate sync session"
            >
              <Text style={styles.primaryActionText}>Authenticate session</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                void handleRestoreAccountSyncArtifacts();
              }}
              style={({ pressed }) => [styles.secondaryAction, pressed ? styles.actionPressed : undefined, !authSession ? styles.actionDisabled : undefined]}
              disabled={!authSession}
              accessibilityRole="button"
              accessibilityLabel="Restore account sync data"
            >
              <Text style={styles.secondaryActionText}>Restore sync data</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                void handleEndAuthenticatedSession();
              }}
              style={({ pressed }) => [styles.dangerAction, pressed ? styles.actionPressed : undefined, !authSession ? styles.actionDisabled : undefined]}
              disabled={!authSession}
              accessibilityRole="button"
              accessibilityLabel="End sync session"
            >
              <Text style={styles.dangerActionText}>End session</Text>
            </Pressable>
          </View>

          <Text style={styles.hintText}>Active account: {authSession ? authSession.accountId : "none"} • Timeout: {lockTimeoutMinutes}m • Auto lock: {autoLockEnabled ? "on" : "off"} • Critical protection: {protectCriticalActions ? "on" : "off"}</Text>
          {sessionGuardMessage ? <Text style={styles.feedbackText}>{sessionGuardMessage}</Text> : null}
          {authFeedback ? <Text style={styles.feedbackText}>{authFeedback}</Text> : null}
        </GlassCard>

        <GlassCard
          style={styles.card}
          accessible
          accessibilityRole="summary"
          accessibilityLabel={`Notification settings. Permission ${notificationPreferences.permission}.`}
          accessibilityHint="Manage notification permission, preference state, and channels."
        >
          <Text style={styles.cardTitle}>Notification settings</Text>
          <Text style={styles.cardBody}>
            Permission: {notificationPreferences.permission} • Preferences: {notificationPreferences.preferenceEnabled ? "enabled" : "disabled"}
          </Text>
          <Text style={styles.hintText}>{notificationPreferences.statusMessage ?? "Notification status is idle."}</Text>

          <View style={styles.actionRow}>
            <Pressable
              onPress={() => {
                void handleSetNotificationPermission("granted");
              }}
              style={({ pressed }) => [styles.secondaryAction, pressed ? styles.actionPressed : undefined, !authSession ? styles.actionDisabled : undefined]}
              disabled={!authSession}
              accessibilityRole="button"
              accessibilityLabel="Grant notification permission"
            >
              <Text style={styles.secondaryActionText}>Grant</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                void handleSetNotificationPermission("denied");
              }}
              style={({ pressed }) => [styles.dangerAction, pressed ? styles.actionPressed : undefined, !authSession ? styles.actionDisabled : undefined]}
              disabled={!authSession}
              accessibilityRole="button"
              accessibilityLabel="Deny notification permission"
            >
              <Text style={styles.dangerActionText}>Deny</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                void handleSetNotificationPreferenceEnabled(!notificationPreferences.preferenceEnabled);
              }}
              style={({ pressed }) => [styles.primaryAction, pressed ? styles.actionPressed : undefined, !authSession ? styles.actionDisabled : undefined]}
              disabled={!authSession}
              accessibilityRole="button"
              accessibilityLabel={notificationPreferences.preferenceEnabled ? "Disable notification preferences" : "Enable notification preferences"}
            >
              <Text style={styles.primaryActionText}>{notificationPreferences.preferenceEnabled ? "Disable" : "Enable"}</Text>
            </Pressable>
          </View>

          {pendingPermissionConfirm ? (
            <View style={styles.confirmCard}>
              <Text style={styles.hintText}>Offline guarded change pending confirmation for {pendingPermissionConfirm} permission.</Text>
              <Pressable
                onPress={() => {
                  void handleSetNotificationPermission(pendingPermissionConfirm, true);
                }}
                style={({ pressed }) => [styles.primaryAction, pressed ? styles.actionPressed : undefined]}
                accessibilityRole="button"
                accessibilityLabel="Confirm offline notification permission change"
              >
                <Text style={styles.primaryActionText}>Confirm offline change</Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.channelList}>
            {(["price-alerts", "sync-digest"] as const).map((channelId) => {
              const enabled = notificationPreferences.channels[channelId];
              const registration = notificationPreferences.channelRegistrations[channelId];

              return (
                <View key={channelId} style={styles.channelRow}>
                  <View style={styles.channelMeta}>
                    <Text style={styles.channelTitle}>{channelId}</Text>
                    <Text style={styles.channelDetail}>{enabled ? "Enabled" : "Disabled"} • {registration.registered ? "Registered" : registration.status === "pending" ? "Pending" : "Not registered"}</Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      void handleSetNotificationChannelEnabled(channelId, !enabled);
                    }}
                    style={({ pressed }) => [styles.secondaryAction, pressed ? styles.actionPressed : undefined, !authSession ? styles.actionDisabled : undefined]}
                    disabled={!authSession}
                    accessibilityRole="button"
                    accessibilityLabel={`${enabled ? "Disable" : "Enable"} ${channelId} channel`}
                  >
                    <Text style={styles.secondaryActionText}>{enabled ? "Disable" : "Enable"}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>

          {notificationFeedback ? <Text style={styles.feedbackText}>{notificationFeedback}</Text> : null}
        </GlassCard>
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
  primaryAction: {
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    justifyContent: "center"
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
    justifyContent: "center"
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
  }
});
