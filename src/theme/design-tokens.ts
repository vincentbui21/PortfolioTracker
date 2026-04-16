import { Platform, type TextStyle } from "react-native";

export const colors = {
  background: "#050816",
  surface: "rgba(8, 15, 31, 0.82)",
  surfaceElevated: "rgba(12, 20, 39, 0.9)",
  surfaceMuted: "rgba(18, 27, 49, 0.7)",
  border: "rgba(154, 171, 202, 0.18)",
  divider: "rgba(154, 171, 202, 0.14)",
  text: "#F8FAFC",
  textMuted: "#94A3B8",
  textSubtle: "#64748B",
  primaryAction: "#C8FF2E",
  primaryActionText: "#071011",
  gain: "#7CFF8A",
  loss: "#FF6B7A",
  danger: "#FF6B7A",
  gainText: "#A7FFB2",
  lossText: "#FF9AA6",
  gainSurface: "rgba(124, 255, 138, 0.14)",
  shadow: "#000000",
  chartGlow: "rgba(200, 255, 46, 0.24)",
  backdrop: "#08111F"
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32
} as const;

export const breakpoints = {
  tablet: 768,
  expanded: 1024
} as const;

export const touchTargets = {
  minimum: 44,
  comfortable: 48
} as const;

export const radius = {
  sm: 14,
  md: 18,
  lg: 24,
  xl: 28,
  pill: 999
} as const;

const tabularNumbers: NonNullable<TextStyle["fontVariant"]> = ["tabular-nums"];

export const typography = {
  eyebrow: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.4,
    textTransform: "uppercase" as const,
    fontWeight: "800" as const
  },
  title: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800" as const
  },
  section: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700" as const
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "400" as const
  },
  bodyStrong: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "700" as const
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600" as const
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500" as const
  },
  numeric: {
    fontVariant: tabularNumbers,
    letterSpacing: Platform.OS === "android" ? 0.15 : 0
  },
  valueLarge: {
    fontSize: 34,
    lineHeight: 42,
    fontWeight: "800" as const,
    fontVariant: tabularNumbers,
    letterSpacing: Platform.OS === "android" ? -0.15 : -0.2
  },
  valueMedium: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700" as const,
    fontVariant: tabularNumbers
  },
  valueSmall: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700" as const,
    fontVariant: tabularNumbers
  }
} as const;

export const elevation = {
  glass: {
    boxShadow: Platform.OS === "web" ? "0px 14px 20px rgba(0, 0, 0, 0.35)" : undefined,
    elevation: Platform.OS === "web" ? undefined : 8
  },
  subtle: {
    boxShadow: Platform.OS === "web" ? "0px 8px 12px rgba(0, 0, 0, 0.18)" : undefined,
    elevation: Platform.OS === "web" ? undefined : 4
  }
} as const;

export const motion = {
  fast: 120,
  medium: 180,
  slow: 240
} as const;

export const surfaces = {
  page: colors.background,
  pageTint: "#0A1222",
  card: colors.surface,
  cardElevated: colors.surfaceElevated,
  cardMuted: colors.surfaceMuted
} as const;