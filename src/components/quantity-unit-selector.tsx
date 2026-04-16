import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View, type ImageStyle, type TextStyle, type ViewStyle } from "react-native";

import { getQuantityUnitLabel, getQuantityUnitOptions, type QuantityUnit } from "@/src/data/asset-units";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";

export function QuantityUnitSelector({
  label,
  symbol,
  selectedUnit,
  onSelect,
  disabled = false
}: {
  label: string;
  symbol: string;
  selectedUnit?: QuantityUnit;
  onSelect: (unit: QuantityUnit) => void;
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const options = useMemo(() => getQuantityUnitOptions(symbol), [symbol]);
  const isFixed = options.length <= 1;
  const helperText = symbol === "GOLD"
    ? "Gold is quoted by lượng/cây. The quantity will be converted automatically from the unit you choose."
    : `This asset uses a fixed unit: ${getQuantityUnitLabel(symbol, selectedUnit)}.`;

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={() => {
          if (!isFixed && !disabled) {
            setIsOpen((current) => !current);
          }
        }}
        style={({ pressed }) => [styles.trigger, (pressed || isOpen) && !disabled ? styles.triggerPressed : undefined, disabled ? styles.triggerDisabled : undefined]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${getQuantityUnitLabel(symbol, selectedUnit)}`}
        accessibilityState={{ expanded: isOpen, disabled }}
        disabled={disabled}
      >
        <Text style={styles.triggerText}>{getQuantityUnitLabel(symbol, selectedUnit)}</Text>
        <Text style={styles.triggerMeta}>{isFixed ? "Fixed" : isOpen ? "▲" : "▼"}</Text>
      </Pressable>

      {isOpen ? (
        <View style={styles.menu}>
          {options.map((option) => {
            const selected = option.value === selectedUnit;

            return (
              <Pressable
                key={option.value}
                onPress={() => {
                  onSelect(option.value);
                  setIsOpen(false);
                }}
                style={({ pressed }) => [styles.option, selected ? styles.optionSelected : undefined, pressed ? styles.optionPressed : undefined]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`Select ${option.label}`}
              >
                <Text style={[styles.optionText, selected ? styles.optionTextSelected : undefined]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <Text style={styles.helperText}>{helperText}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.xs
  },
  label: {
    color: colors.textMuted,
    ...typography.label
  },
  trigger: {
    minHeight: touchTargets.comfortable,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md
  },
  triggerPressed: {
    borderColor: colors.primaryAction
  },
  triggerDisabled: {
    opacity: 0.9
  },
  triggerText: {
    color: colors.text,
    ...typography.body
  },
  triggerMeta: {
    color: colors.textMuted,
    ...typography.label
  },
  menu: {
    gap: spacing.xs
  },
  option: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceElevated,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  optionSelected: {
    borderColor: colors.primaryAction,
    backgroundColor: "rgba(200, 255, 46, 0.10)"
  },
  optionPressed: {
    opacity: 0.9
  },
  optionText: {
    color: colors.text,
    ...typography.label
  },
  optionTextSelected: {
    color: colors.primaryAction
  },
  helperText: {
    color: colors.textMuted,
    ...typography.valueSmall
  }
} satisfies Record<string, ViewStyle | TextStyle | ImageStyle>);
