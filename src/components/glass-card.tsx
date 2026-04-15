import { ReactNode } from "react";
import { Platform, StyleProp, StyleSheet, View, ViewProps, ViewStyle } from "react-native";

import { colors, elevation, radius, spacing } from "@/src/theme/design-tokens";

type GlassCardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
} & ViewProps;

export function GlassCard({ children, style, accessible, accessibilityHint, ...rest }: GlassCardProps) {
  const forwardedProps: ViewProps & Record<string, unknown> = { ...rest };

  if (Platform.OS === "web") {
    if (typeof accessibilityHint === "string" && accessibilityHint.length > 0) {
      forwardedProps["aria-description"] = accessibilityHint;
    }
  } else {
    forwardedProps.accessible = accessible;
    forwardedProps.accessibilityHint = accessibilityHint;
  }

  return <View {...forwardedProps} style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    ...elevation.glass
  }
});