import { useEffect, useRef } from "react";
import { Animated, Platform, StyleProp, StyleSheet, View, ViewStyle } from "react-native";

import { colors, motion, radius } from "@/src/theme/design-tokens";
import { useReducedMotion } from "@/src/hooks/use-reduced-motion";

type SkeletonProps = {
  style?: StyleProp<ViewStyle>;
};

export function Skeleton({ style }: SkeletonProps) {
  const opacity = useRef(new Animated.Value(0.45)).current;
  const isReducedMotionEnabled = useReducedMotion();

  useEffect(() => {
    if (isReducedMotionEnabled) {
      return;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.85,
          duration: motion.slow,
          useNativeDriver: Platform.OS !== "web"
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: motion.slow,
          useNativeDriver: Platform.OS !== "web"
        })
      ])
    );

    animation.start();

    return () => animation.stop();
  }, [isReducedMotionEnabled, opacity]);

  return <Animated.View style={[styles.base, styles.noPointerEvents, !isReducedMotionEnabled && { opacity }, style]} />;
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md
  },
  noPointerEvents: {
    pointerEvents: "none"
  }
});