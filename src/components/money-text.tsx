import { Text, TextProps } from "react-native";

import { colors, typography } from "@/src/theme/design-tokens";

type MoneyTextProps = TextProps & {
  tone?: "default" | "gain" | "loss" | "muted" | "primary";
  variant?: "large" | "medium" | "small";
};

const variantStyles = {
  large: typography.valueLarge,
  medium: typography.valueMedium,
  small: typography.valueSmall
} as const;

const toneColors = {
  default: colors.text,
  gain: colors.gainText,
  loss: colors.lossText,
  muted: colors.textMuted,
  primary: colors.primaryAction
} as const;

export function MoneyText({ tone = "default", variant = "medium", style, ...props }: MoneyTextProps) {
  return <Text {...props} style={[variantStyles[variant], { color: toneColors[tone] }, style]} />;
}