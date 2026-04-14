import { useEffect, useRef } from "react";
import { Animated, StyleProp, StyleSheet, View, ViewStyle } from "react-native";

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
          useNativeDriver: true
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: motion.slow,
          useNativeDriver: true
        })
      ])
    );

    animation.start();

    return () => animation.stop();
  }, [isReducedMotionEnabled, opacity]);

  return <Animated.View pointerEvents="none" style={[styles.base, !isReducedMotionEnabled && { opacity }, style]} />;
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md
  }
});