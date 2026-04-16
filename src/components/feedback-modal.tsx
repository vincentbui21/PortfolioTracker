import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { GlassCard } from "@/src/components/glass-card";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";

type FeedbackModalProps = {
  visible: boolean;
  title: string;
  message?: string | null;
  guidance?: string | null;
  actionLabel?: string;
  onClose: () => void;
};

export function FeedbackModal({
  visible,
  title,
  message,
  guidance,
  actionLabel = "Done",
  onClose
}: FeedbackModalProps) {
  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <GlassCard
          style={styles.card}
          accessible
          accessibilityRole="alert"
          accessibilityLabel={title}
        >
          <Text style={styles.title}>{title}</Text>
          {message ? <Text style={styles.body}>{message}</Text> : null}
          {guidance ? <Text style={styles.body}>{guidance}</Text> : null}
          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              style={styles.primaryAction}
              accessibilityRole="button"
              accessibilityLabel={actionLabel}
            >
              <Text style={styles.primaryActionText}>{actionLabel}</Text>
            </Pressable>
          </View>
        </GlassCard>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(7, 10, 18, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl
  },
  card: {
    width: "100%",
    maxWidth: 520,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.primaryAction,
    backgroundColor: "rgba(12, 20, 39, 0.98)",
    padding: spacing.lg,
    gap: spacing.md,
    alignSelf: "center"
  },
  title: {
    color: colors.text,
    ...typography.section
  },
  body: {
    color: colors.textMuted,
    ...typography.body
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap",
    marginTop: spacing.xs
  },
  primaryAction: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center"
  },
  primaryActionText: {
    color: colors.primaryActionText,
    ...typography.label
  }
});
