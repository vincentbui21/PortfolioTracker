import { ReactNode } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { TrustStrip } from "@/src/components/trust-strip";
import { colors, spacing, surfaces, typography, breakpoints } from "@/src/theme/design-tokens";

type ScreenProps = {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  showHeader?: boolean;
};

export function Screen({ eyebrow, title, subtitle, children, showHeader = true }: ScreenProps) {
  const { width } = useWindowDimensions();
  const contentWidth = width >= breakpoints.expanded ? 1100 : width >= breakpoints.tablet ? 840 : undefined;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <View style={styles.container}>
        <View style={[styles.inner, contentWidth ? { maxWidth: contentWidth } : undefined]}>
          <TrustStrip />
          {showHeader ? (
            <View style={styles.header}>
              <Text style={styles.eyebrow}>{eyebrow}</Text>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
            </View>
          ) : null}

          <View style={styles.content}>{children}</View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: surfaces.page
  },
  container: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md
  },
  inner: {
    flex: 1,
    width: "100%"
  },
  header: {
    marginBottom: spacing.xl
  },
  eyebrow: {
    color: colors.primaryAction,
    marginBottom: spacing.sm,
    ...typography.eyebrow
  },
  title: {
    color: colors.text,
    marginBottom: spacing.sm,
    ...typography.title
  },
  subtitle: {
    color: colors.textMuted,
    ...typography.body,
    maxWidth: 360
  },
  content: {
    flex: 1
  }
});