import { useMemo } from "react";
import { useWindowDimensions } from "react-native";

import { breakpoints } from "@/src/theme/design-tokens";
import { useReducedMotion } from "@/src/hooks/use-reduced-motion";

export type LayoutDensity = "compact" | "tablet" | "expanded";

export function useResponsiveLayout() {
  const { width } = useWindowDimensions();
  const isReducedMotionEnabled = useReducedMotion();

  return useMemo(() => {
    const layout: LayoutDensity = width >= breakpoints.expanded ? "expanded" : width >= breakpoints.tablet ? "tablet" : "compact";

    return {
      layout,
      isCompact: layout === "compact",
      isTablet: layout === "tablet",
      isExpanded: layout === "expanded",
      contentWidth: layout === "expanded" ? 1100 : layout === "tablet" ? 840 : "100%",
      isReducedMotionEnabled
    };
  }, [isReducedMotionEnabled, width]);
}