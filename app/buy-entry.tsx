import { useEffect, useMemo, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { GlassCard } from "@/src/components/glass-card";
import { Screen } from "@/src/components/screen";
import { getDefaultQuantityUnit, getQuantityUnitLabel, getQuantityUnitOptions, type QuantityUnit } from "@/src/data/asset-units";
import { EARLY_WITHDRAWAL_ANNUAL_RATE_PERCENT } from "@/src/data/cash-interest";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";

export default function BuyEntryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ symbol?: string | string[] }>();
  const holdings = usePortfolioStore((state) => state.holdings);
  const addBuyTransaction = usePortfolioStore((state) => state.addBuyTransaction);
  const requestedSymbol = normalizeRouteParam(params.symbol)?.toUpperCase();

  const buySymbols = useMemo(() => {
    const uniqueSymbols = new Set(holdings.map((holding) => holding.symbol).filter(Boolean));
    if (!uniqueSymbols.has("CASH")) {
      uniqueSymbols.add("CASH");
    }

    return [...uniqueSymbols];
  }, [holdings]);

  const resolvedDefaultSymbol = useMemo(() => {
    if (requestedSymbol && buySymbols.includes(requestedSymbol)) {
      return requestedSymbol;
    }

    return buySymbols[0] ?? "CASH";
  }, [buySymbols, requestedSymbol]);

  const [buySymbol, setBuySymbol] = useState(resolvedDefaultSymbol);
  const [buyQuantityUnit, setBuyQuantityUnit] = useState<QuantityUnit>(getDefaultQuantityUnit(resolvedDefaultSymbol || "DCDS"));
  const [buyQuantity, setBuyQuantity] = useState("");
  const [buyInvestedAmount, setBuyInvestedAmount] = useState("");
  const [buyTradeDate, setBuyTradeDate] = useState(formatDateForInput(getTodayDateIso()));
  const [buyAcquisitionFees, setBuyAcquisitionFees] = useState("0");
  const [buyCashInterestRate, setBuyCashInterestRate] = useState("");
  const [buyCashTermMonths, setBuyCashTermMonths] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackIsError, setFeedbackIsError] = useState(false);
  const [isDatePickerVisible, setDatePickerVisible] = useState(false);
  const [isUnitPickerVisible, setUnitPickerVisible] = useState(false);
  const [draftDate, setDraftDate] = useState(() => parseDisplayDateToDate(formatDateForInput(getTodayDateIso())) ?? new Date());
  const scrollViewRef = useRef<ScrollView | null>(null);
  const isBuyCashSelected = buySymbol === "CASH";
  const quantityUnitOptions = useMemo(() => getQuantityUnitOptions(buySymbol || "DCDS"), [buySymbol]);
  const isQuantityUnitFixed = quantityUnitOptions.length <= 1;
  const quantityUnitHelperText = buySymbol === "GOLD"
    ? "Gold is quoted by lượng/cây. The quantity will be converted automatically from the unit you choose."
    : `This asset uses a fixed unit: ${getQuantityUnitLabel(buySymbol || "DCDS", buyQuantityUnit)}.`;
  const calendarDays = useMemo(() => buildCalendarDays(draftDate), [draftDate]);

  const cashBuyEstimate = useMemo(() => {
    if (!isBuyCashSelected) {
      return null;
    }

    const principal = parseCurrencyInput(buyInvestedAmount);
    const annualInterestRate = Number(buyCashInterestRate);
    const termMonths = Number(buyCashTermMonths);

    if (!principal || !annualInterestRate || !termMonths) {
      return null;
    }

    return estimateCashDepositProjection({ principal, annualInterestRate, termMonths });
  }, [buyCashInterestRate, buyCashTermMonths, buyInvestedAmount, isBuyCashSelected]);

  useEffect(() => {
    setBuySymbol(resolvedDefaultSymbol);
  }, [resolvedDefaultSymbol]);

  useEffect(() => {
    if (buySymbol) {
      setBuyQuantityUnit(getDefaultQuantityUnit(buySymbol));
    }
  }, [buySymbol]);

  function scrollToFocusedField() {
    requestAnimationFrame(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    });
  }

  function handleOpenDatePicker() {
    setDraftDate(parseDisplayDateToDate(buyTradeDate) ?? parseDisplayDateToDate(formatDateForInput(getTodayDateIso())) ?? new Date());
    setDatePickerVisible(true);
  }

  function handleShiftPickerMonth(offset: number) {
    setDraftDate((currentValue) => shiftUtcMonth(currentValue, offset));
  }

  function handlePickCalendarDay(day: number) {
    setDraftDate((currentValue) => createUtcDate(currentValue.getUTCFullYear(), currentValue.getUTCMonth(), day));
  }

  function handleConfirmDateSelection() {
    setBuyTradeDate(formatDateForInput(toIsoDateKey(draftDate)));
    setDatePickerVisible(false);

    if (feedback) {
      setFeedback(null);
    }
  }

  async function handleSave() {
    const isCashDeposit = buySymbol === "CASH";
    const investedAmount = parseCurrencyInput(buyInvestedAmount);
    const quantity = isCashDeposit ? investedAmount : Number(buyQuantity);
    const acquisitionFees = isCashDeposit ? 0 : parseCurrencyInput(buyAcquisitionFees);
    const cashAnnualInterestRate = Number(buyCashInterestRate);
    const cashTermMonths = Number(buyCashTermMonths);
    const normalizedTradeDate = normalizeFormDateForSave(buyTradeDate);

    if (!buySymbol) {
      setFeedback("Choose an asset before saving.");
      setFeedbackIsError(true);
      return;
    }

    if (!normalizedTradeDate) {
      setFeedback("Choose a valid trade date.");
      setFeedbackIsError(true);
      return;
    }

    if (isCashDeposit) {
      if (!buyInvestedAmount || !buyTradeDate || !buyCashInterestRate || !buyCashTermMonths) {
        setFeedback("Complete deposit amount, annual interest, term, and date.");
        setFeedbackIsError(true);
        return;
      }
    } else if (!buyQuantity || !buyInvestedAmount || !buyTradeDate || !buyAcquisitionFees) {
      setFeedback("Complete quantity, invested amount, date, and acquisition fees.");
      setFeedbackIsError(true);
      return;
    }

    const result = await addBuyTransaction({
      symbol: buySymbol,
      quantity,
      quantityUnit: buyQuantityUnit,
      investedAmount,
      tradeDate: normalizedTradeDate,
      acquisitionFees,
      cashAnnualInterestRate: isCashDeposit ? cashAnnualInterestRate : undefined,
      cashTermMonths: isCashDeposit ? cashTermMonths : undefined
    });

    setFeedback(result.success ? result.message : result.error);
    setFeedbackIsError(!result.success);

    if (result.success) {
      router.back();
    }
  }

  return (
    <Screen
      eyebrow="Transactions"
      title="Add buy transaction"
      subtitle="Record a buy or cash deposit on a dedicated page."
      showHeader={false}
    >
      <KeyboardAvoidingView
        style={styles.keyboardAvoider}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? spacing.lg : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topBar}>
            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [styles.backButton, pressed ? styles.actionPressed : undefined]}
              accessibilityRole="button"
              accessibilityLabel="Go back to dashboard"
            >
              <Text style={styles.backButtonText}>←</Text>
            </Pressable>

            <View style={styles.headerTextWrap}>
              <Text style={styles.pageEyebrow}>Transactions</Text>
              <Text style={styles.pageTitle}>Add buy transaction</Text>
              <Text style={styles.pageSubtitle}>Buy history stays in the Audit tab.</Text>
            </View>
          </View>

          <GlassCard style={styles.formCard}>
            <Text style={styles.fieldLabel}>Asset symbol</Text>
            <View style={styles.symbolRow}>
              {buySymbols.map((symbol) => {
                const selected = symbol === buySymbol;

                return (
                  <Pressable
                    key={symbol}
                    onPress={() => {
                      setBuySymbol(symbol);
                      if (feedback) {
                        setFeedback(null);
                      }
                    }}
                    style={({ pressed }) => [
                      styles.symbolPill,
                      selected ? styles.symbolPillSelected : undefined,
                      pressed ? styles.actionPressed : undefined
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Select ${symbol}`}
                    accessibilityState={{ selected }}
                  >
                    <Text style={[styles.symbolPillText, selected ? styles.symbolPillTextSelected : undefined]}>{symbol}</Text>
                  </Pressable>
                );
              })}
            </View>

            {isBuyCashSelected ? (
              <>
                <FormField
                  label="Deposit amount (₫)"
                  value={buyInvestedAmount}
                  onChangeText={(value) => {
                    const formatted = formatCurrencyInput(value);
                    setBuyInvestedAmount(formatted);
                    setBuyQuantity(formatted);
                    if (feedback) {
                      setFeedback(null);
                    }
                  }}
                  placeholder="0"
                  keyboardType="decimal-pad"
                />

                <FormField
                  label="Annual interest (%/year)"
                  value={buyCashInterestRate}
                  onChangeText={(value) => {
                    setBuyCashInterestRate(value);
                    if (feedback) {
                      setFeedback(null);
                    }
                  }}
                  onFocus={scrollToFocusedField}
                  placeholder="6.0"
                  keyboardType="decimal-pad"
                />

                <FormField
                  label="Term (months)"
                  value={buyCashTermMonths}
                  onChangeText={(value) => {
                    setBuyCashTermMonths(value);
                    if (feedback) {
                      setFeedback(null);
                    }
                  }}
                  onFocus={scrollToFocusedField}
                  placeholder="6"
                  keyboardType="decimal-pad"
                />

                <DateField
                  label="Deposit date"
                  value={buyTradeDate}
                  onPress={handleOpenDatePicker}
                />

                <Text style={styles.helperText}>
                  Bank cash tracks estimated interest over the chosen term. Early withdrawal uses {EARLY_WITHDRAWAL_ANNUAL_RATE_PERCENT}%/year only on the withdrawn amount.
                </Text>

                {cashBuyEstimate ? (
                  <Text style={styles.feedbackText}>
                    Estimated maturity value: {formatCurrencyNumber(cashBuyEstimate.maturityValue)} ₫ • Estimated profit: {formatCurrencyNumber(cashBuyEstimate.estimatedProfit)} ₫
                  </Text>
                ) : null}
              </>
            ) : (
              <>
                <SelectionField
                  label="Quantity unit"
                  value={getQuantityUnitLabel(buySymbol || "DCDS", buyQuantityUnit)}
                  helperText={quantityUnitHelperText}
                  fixed={isQuantityUnitFixed}
                  onPress={() => {
                    if (!isQuantityUnitFixed) {
                      setUnitPickerVisible(true);
                    }
                  }}
                />

                <FormField
                  label={`Quantity (${getQuantityUnitLabel(buySymbol || "DCDS", buyQuantityUnit)})`}
                  value={buyQuantity}
                  onChangeText={(value) => {
                    setBuyQuantity(value);
                    if (feedback) {
                      setFeedback(null);
                    }
                  }}
                  placeholder="0.0000"
                  keyboardType="decimal-pad"
                />

                <FormField
                  label="Invested amount (₫)"
                  value={buyInvestedAmount}
                  onChangeText={(value) => {
                    setBuyInvestedAmount(formatCurrencyInput(value));
                    if (feedback) {
                      setFeedback(null);
                    }
                  }}
                  onFocus={scrollToFocusedField}
                  placeholder="0"
                  keyboardType="decimal-pad"
                />

                <DateField
                  label="Trade date"
                  value={buyTradeDate}
                  onPress={handleOpenDatePicker}
                />

                <FormField
                  label="Acquisition fees (₫)"
                  value={buyAcquisitionFees}
                  onChangeText={(value) => {
                    setBuyAcquisitionFees(formatCurrencyInput(value));
                    if (feedback) {
                      setFeedback(null);
                    }
                  }}
                  onFocus={scrollToFocusedField}
                  placeholder="0"
                  keyboardType="decimal-pad"
                />
              </>
            )}

            {feedback ? <Text style={[styles.feedbackText, feedbackIsError ? styles.feedbackError : undefined]}>{feedback}</Text> : null}

            <View style={styles.actionsRow}>
              <Pressable
                onPress={() => {
                  void handleSave();
                }}
                style={({ pressed }) => [styles.primaryAction, pressed ? styles.actionPressed : undefined]}
                accessibilityRole="button"
                accessibilityLabel={isBuyCashSelected ? "Save cash deposit" : "Save buy transaction"}
              >
                <Text style={styles.primaryActionText}>{isBuyCashSelected ? "Save cash deposit" : "Save buy transaction"}</Text>
              </Pressable>

              <Pressable
                onPress={() => router.back()}
                style={({ pressed }) => [styles.secondaryAction, pressed ? styles.actionPressed : undefined]}
                accessibilityRole="button"
                accessibilityLabel="Cancel buy entry"
              >
                <Text style={styles.secondaryActionText}>Cancel</Text>
              </Pressable>
            </View>
          </GlassCard>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal animationType="fade" transparent visible={isUnitPickerVisible} onRequestClose={() => setUnitPickerVisible(false)}>
        <View style={styles.modalOverlay}>
          <GlassCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Choose quantity unit</Text>
            <View style={styles.modalOptionList}>
              {quantityUnitOptions.map((option) => {
                const isSelected = option.value === buyQuantityUnit;

                return (
                  <Pressable
                    key={option.value}
                    onPress={() => {
                      setBuyQuantityUnit(option.value);
                      setUnitPickerVisible(false);
                      if (feedback) {
                        setFeedback(null);
                      }
                    }}
                    style={({ pressed }) => [styles.modalOption, isSelected ? styles.modalOptionSelected : undefined, pressed ? styles.actionPressed : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel={`Choose ${option.label}`}
                  >
                    <Text style={[styles.modalOptionText, isSelected ? styles.modalOptionTextSelected : undefined]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => setUnitPickerVisible(false)}
              style={({ pressed }) => [styles.secondaryAction, pressed ? styles.actionPressed : undefined]}
              accessibilityRole="button"
              accessibilityLabel="Close quantity unit picker"
            >
              <Text style={styles.secondaryActionText}>Cancel</Text>
            </Pressable>
          </GlassCard>
        </View>
      </Modal>

      <Modal animationType="fade" transparent visible={isDatePickerVisible} onRequestClose={() => setDatePickerVisible(false)}>
        <View style={styles.modalOverlay}>
          <GlassCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Choose trade date</Text>

            <View style={styles.calendarMonthRow}>
              <Pressable
                onPress={() => handleShiftPickerMonth(-1)}
                style={({ pressed }) => [styles.calendarNavButton, pressed ? styles.actionPressed : undefined]}
                accessibilityRole="button"
                accessibilityLabel="Show previous month"
              >
                <Text style={styles.secondaryActionText}>←</Text>
              </Pressable>

              <Text style={styles.calendarMonthLabel}>{formatCalendarMonthLabel(draftDate)}</Text>

              <Pressable
                onPress={() => handleShiftPickerMonth(1)}
                style={({ pressed }) => [styles.calendarNavButton, pressed ? styles.actionPressed : undefined]}
                accessibilityRole="button"
                accessibilityLabel="Show next month"
              >
                <Text style={styles.secondaryActionText}>→</Text>
              </Pressable>
            </View>

            <View style={styles.calendarWeekdayRow}>
              {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((label) => (
                <Text key={label} style={styles.calendarWeekdayLabel}>{label}</Text>
              ))}
            </View>

            <View style={styles.calendarGrid}>
              {calendarDays.map((item, index) => {
                if (!item) {
                  return <View key={`empty-${index}`} style={styles.calendarDayPlaceholder} />;
                }

                const isSelected = isSameUtcDate(draftDate, item);
                return (
                  <Pressable
                    key={toIsoDateKey(item)}
                    onPress={() => handlePickCalendarDay(item.getUTCDate())}
                    style={({ pressed }) => [styles.calendarDay, isSelected ? styles.calendarDaySelected : undefined, pressed ? styles.actionPressed : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel={`Choose day ${item.getUTCDate()}`}
                  >
                    <Text style={[styles.calendarDayText, isSelected ? styles.calendarDayTextSelected : undefined]}>{item.getUTCDate()}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.modalFooterRow}>
              <Pressable
                onPress={() => setDatePickerVisible(false)}
                style={({ pressed }) => [styles.secondaryAction, pressed ? styles.actionPressed : undefined]}
                accessibilityRole="button"
                accessibilityLabel="Cancel date picker"
              >
                <Text style={styles.secondaryActionText}>Cancel</Text>
              </Pressable>

              <Pressable
                onPress={handleConfirmDateSelection}
                style={({ pressed }) => [styles.primaryAction, pressed ? styles.actionPressed : undefined]}
                accessibilityRole="button"
                accessibilityLabel="Confirm selected date"
              >
                <Text style={styles.primaryActionText}>Done</Text>
              </Pressable>
            </View>
          </GlassCard>
        </View>
      </Modal>
    </Screen>
  );
}

function normalizeRouteParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

function FieldLabel({ label }: { label: string }) {
  return <Text style={styles.fieldLabel}>{label}</Text>;
}

function FormField({
  label,
  value,
  onChangeText,
  onFocus,
  placeholder,
  keyboardType
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onFocus?: () => void;
  placeholder: string;
  keyboardType: "decimal-pad" | "numbers-and-punctuation" | "default";
}) {
  return (
    <View style={styles.formField}>
      <FieldLabel label={label} />
      <TextInput
        value={value}
        onFocus={onFocus}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSubtle}
        keyboardType={keyboardType}
        autoCorrect={false}
        autoCapitalize="none"
        style={styles.formInput}
      />
    </View>
  );
}

function DateField({
  label,
  value,
  onPress
}: {
  label: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.formField}>
      <FieldLabel label={label} />
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.datePickerField, pressed ? styles.actionPressed : undefined]}
        accessibilityRole="button"
        accessibilityLabel={`Choose ${label.toLowerCase()}`}
      >
        <Text style={styles.datePickerValue}>{value}</Text>
        <Text style={styles.dropdownIcon}>📅</Text>
      </Pressable>
    </View>
  );
}

function SelectionField({
  label,
  value,
  helperText,
  fixed,
  onPress
}: {
  label: string;
  value: string;
  helperText: string;
  fixed: boolean;
  onPress: () => void;
}) {
  return (
    <View style={styles.formField}>
      <FieldLabel label={label} />
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.dropdownField, pressed && !fixed ? styles.actionPressed : undefined]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        accessibilityState={{ disabled: fixed }}
        disabled={fixed}
      >
        <Text style={styles.dropdownValue}>{value}</Text>
        <Text style={styles.dropdownIcon}>{fixed ? "Fixed" : "▼"}</Text>
      </Pressable>
      <Text style={styles.helperText}>{helperText}</Text>
    </View>
  );
}

function getTodayDateIso() {
  return new Date().toISOString().slice(0, 10);
}

function createUtcDate(year: number, monthIndex: number, day: number) {
  return new Date(Date.UTC(year, monthIndex, day));
}

function toIsoDateKey(value: Date) {
  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, "0");
  const day = String(value.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDisplayDateToDate(value: string) {
  const normalizedValue = normalizeFormDateForSave(value);

  if (!normalizedValue) {
    return null;
  }

  const [year, month, day] = normalizedValue.split("-").map(Number);
  return createUtcDate(year, month - 1, day);
}

function shiftUtcMonth(value: Date, offset: number) {
  const targetYear = value.getUTCFullYear();
  const targetMonthIndex = value.getUTCMonth() + offset;
  const firstOfTargetMonth = createUtcDate(targetYear, targetMonthIndex, 1);
  const daysInTargetMonth = createUtcDate(firstOfTargetMonth.getUTCFullYear(), firstOfTargetMonth.getUTCMonth() + 1, 0).getUTCDate();
  return createUtcDate(firstOfTargetMonth.getUTCFullYear(), firstOfTargetMonth.getUTCMonth(), Math.min(value.getUTCDate(), daysInTargetMonth));
}

function buildCalendarDays(value: Date) {
  const firstOfMonth = createUtcDate(value.getUTCFullYear(), value.getUTCMonth(), 1);
  const daysInMonth = createUtcDate(value.getUTCFullYear(), value.getUTCMonth() + 1, 0).getUTCDate();
  const leadingEmptyDays = (firstOfMonth.getUTCDay() + 6) % 7;
  const days: Array<Date | null> = [];

  for (let index = 0; index < leadingEmptyDays; index += 1) {
    days.push(null);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    days.push(createUtcDate(value.getUTCFullYear(), value.getUTCMonth(), day));
  }

  return days;
}

function isSameUtcDate(left: Date, right: Date) {
  return toIsoDateKey(left) === toIsoDateKey(right);
}

function formatCalendarMonthLabel(value: Date) {
  return value.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  });
}

function formatDateForInput(value: string) {
  const isoMatch = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!isoMatch) {
    return value;
  }

  const [, year, month, day] = isoMatch;
  return `${day}/${month}/${year}`;
}

function normalizeFormDateForSave(value: string) {
  const trimmed = value.trim();
  const displayMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

  if (displayMatch) {
    const [, day, month, year] = displayMatch;
    const isoValue = `${year}-${month}-${day}`;
    const parsed = new Date(`${isoValue}T00:00:00.000Z`);

    return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== isoValue
      ? null
      : isoValue;
  }

  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return trimmed;
  }

  return null;
}

function formatCurrencyNumber(value: number, options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }) {
  return value.toLocaleString("vi-VN", {
    minimumFractionDigits: options?.minimumFractionDigits ?? 0,
    maximumFractionDigits: options?.maximumFractionDigits ?? 0
  });
}

function estimateCashDepositProjection({
  principal,
  annualInterestRate,
  termMonths
}: {
  principal: number;
  annualInterestRate: number;
  termMonths: number;
}) {
  const estimatedProfit = principal * (annualInterestRate / 100) * (termMonths / 12);

  return {
    estimatedProfit,
    maturityValue: principal + estimatedProfit
  };
}

function parseCurrencyInput(value: string) {
  const sanitized = value.replace(/[^\d.]/g, "");

  if (!sanitized) {
    return 0;
  }

  const [wholePart = "0", fractionalPart] = sanitized.split(".");
  const normalized = fractionalPart !== undefined
    ? `${wholePart}.${fractionalPart.slice(0, 2)}`
    : wholePart;
  const parsed = Number(normalized);

  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCurrencyInput(value: string | number) {
  const normalizedValue = typeof value === "number"
    ? value.toFixed(2).replace(/\.00$/, "")
    : value;
  const sanitized = normalizedValue.replace(/[^\d.]/g, "");

  if (!sanitized) {
    return "";
  }

  const [wholePartRaw = "0", fractionalPart] = sanitized.split(".");
  const wholePart = wholePartRaw.replace(/^0+(?=\d)/, "") || "0";
  const formattedWholePart = wholePart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  return fractionalPart !== undefined
    ? `${formattedWholePart}.${fractionalPart.slice(0, 2)}`
    : formattedWholePart;
}

const styles = StyleSheet.create({
  keyboardAvoider: {
    flex: 1
  },
  content: {
    flexGrow: 1,
    paddingBottom: spacing.xxl + touchTargets.minimum * 4,
    gap: spacing.md
  },
  topBar: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "center"
  },
  backButton: {
    minWidth: touchTargets.minimum,
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center"
  },
  backButtonText: {
    color: colors.text,
    fontSize: 24,
    lineHeight: 24,
    fontWeight: "700"
  },
  headerTextWrap: {
    flex: 1,
    gap: spacing.xs
  },
  pageEyebrow: {
    color: colors.primaryAction,
    ...typography.eyebrow
  },
  pageTitle: {
    color: colors.text,
    ...typography.title
  },
  pageSubtitle: {
    color: colors.textMuted,
    ...typography.body
  },
  formCard: {
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceElevated
  },
  formField: {
    gap: spacing.xs
  },
  fieldLabel: {
    color: colors.textMuted,
    ...typography.label
  },
  formInput: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    color: colors.text,
    paddingHorizontal: spacing.md,
    ...typography.body
  },
  datePickerField: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm
  },
  datePickerValue: {
    color: colors.text,
    ...typography.body
  },
  dropdownField: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm
  },
  dropdownValue: {
    color: colors.text,
    ...typography.body
  },
  dropdownIcon: {
    color: colors.textMuted,
    ...typography.label
  },
  symbolRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  symbolPill: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center"
  },
  symbolPillSelected: {
    borderColor: colors.primaryAction,
    backgroundColor: colors.primaryAction
  },
  symbolPillText: {
    color: colors.text,
    ...typography.label
  },
  symbolPillTextSelected: {
    color: colors.primaryActionText
  },
  helperText: {
    color: colors.textMuted,
    ...typography.body
  },
  feedbackText: {
    color: colors.textMuted,
    ...typography.body
  },
  feedbackError: {
    color: colors.loss
  },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  primaryAction: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.primaryAction,
    alignItems: "center",
    justifyContent: "center"
  },
  primaryActionText: {
    color: colors.primaryActionText,
    ...typography.label
  },
  secondaryAction: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center"
  },
  secondaryActionText: {
    color: colors.text,
    ...typography.label
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(7, 10, 18, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl
  },
  modalCard: {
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
  modalTitle: {
    color: colors.text,
    ...typography.section
  },
  modalOptionList: {
    gap: spacing.xs
  },
  modalOption: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  modalOptionSelected: {
    borderColor: colors.primaryAction,
    backgroundColor: "rgba(200, 255, 46, 0.10)"
  },
  modalOptionText: {
    color: colors.text,
    ...typography.label
  },
  modalOptionTextSelected: {
    color: colors.primaryAction
  },
  calendarMonthRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm
  },
  calendarNavButton: {
    minHeight: touchTargets.minimum,
    minWidth: touchTargets.minimum,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center"
  },
  calendarMonthLabel: {
    flex: 1,
    textAlign: "center",
    color: colors.text,
    ...typography.label
  },
  calendarWeekdayRow: {
    flexDirection: "row",
    gap: spacing.xs
  },
  calendarWeekdayLabel: {
    flex: 1,
    textAlign: "center",
    color: colors.textMuted,
    ...typography.valueSmall
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs
  },
  calendarDayPlaceholder: {
    width: "13.3%",
    aspectRatio: 1
  },
  calendarDay: {
    width: "13.3%",
    aspectRatio: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center"
  },
  calendarDaySelected: {
    borderColor: colors.primaryAction,
    backgroundColor: colors.primaryAction
  },
  calendarDayText: {
    color: colors.text,
    ...typography.label
  },
  calendarDayTextSelected: {
    color: colors.primaryActionText
  },
  modalFooterRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
    flexWrap: "wrap"
  },
  actionPressed: {
    opacity: 0.84
  }
});
