import { useEffect, useMemo, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { GlassCard } from "@/src/components/glass-card";
import { Screen } from "@/src/components/screen";
import { DEFAULT_SPENDING_TAGS, formatBudgetMonthLabel } from "@/src/state/spending-budget";
import { usePortfolioStore } from "@/src/state/use-portfolio-store";
import { colors, radius, spacing, touchTargets, typography } from "@/src/theme/design-tokens";

export default function ExpenseEntryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ monthKey?: string | string[]; entryId?: string | string[] }>();
  const selectedBudgetMonth = usePortfolioStore((state) => state.selectedBudgetMonth);
  const spendingEntries = usePortfolioStore((state) => state.spendingEntries);
  const addSpendingEntry = usePortfolioStore((state) => state.addSpendingEntry);
  const updateSpendingEntry = usePortfolioStore((state) => state.updateSpendingEntry);

  const monthKey = normalizeRouteParam(params.monthKey) ?? selectedBudgetMonth;
  const entryId = normalizeRouteParam(params.entryId);
  const existingEntry = useMemo(
    () => (entryId ? spendingEntries.find((entry) => entry.id === entryId) ?? null : null),
    [entryId, spendingEntries]
  );
  const isEditing = existingEntry !== null;
  const monthLabel = formatBudgetMonthLabel(monthKey);

  const scrollViewRef = useRef<ScrollView | null>(null);
  const amountInputRef = useRef<TextInput | null>(null);
  const noteInputRef = useRef<TextInput | null>(null);

  const [amountInput, setAmountInput] = useState("");
  const [dateInput, setDateInput] = useState(buildDefaultExpenseDate(monthKey));
  const [tagInput, setTagInput] = useState<string>(DEFAULT_SPENDING_TAGS[0]);
  const [noteInput, setNoteInput] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackIsError, setFeedbackIsError] = useState(false);
  const [isTagPickerVisible, setTagPickerVisible] = useState(false);
  const [isDatePickerVisible, setDatePickerVisible] = useState(false);
  const [draftDate, setDraftDate] = useState(() => parseDisplayDateToDate(buildDefaultExpenseDate(monthKey)) ?? new Date());
  const calendarDays = useMemo(() => buildCalendarDays(draftDate), [draftDate]);

  useEffect(() => {
    if (existingEntry) {
      setAmountInput(formatCurrencyInput(existingEntry.amount));
      setDateInput(formatDateForInput(existingEntry.date));
      setTagInput(existingEntry.tag);
      setNoteInput(existingEntry.note);
      setTagPickerVisible(false);
      setDatePickerVisible(false);
      setDraftDate(parseDisplayDateToDate(existingEntry.date) ?? new Date());
      return;
    }

    const defaultDate = buildDefaultExpenseDate(monthKey);
    setAmountInput("");
    setDateInput(defaultDate);
    setTagInput(DEFAULT_SPENDING_TAGS[0]);
    setNoteInput("");
    setTagPickerVisible(false);
    setDatePickerVisible(false);
    setDraftDate(parseDisplayDateToDate(defaultDate) ?? new Date());
  }, [existingEntry, monthKey]);

  function handleOpenDatePicker() {
    setTagPickerVisible(false);
    setDraftDate(parseDisplayDateToDate(dateInput) ?? parseDisplayDateToDate(buildDefaultExpenseDate(monthKey)) ?? new Date());
    setDatePickerVisible(true);
  }

  function handleShiftPickerMonth(offset: number) {
    setDraftDate((currentValue) => shiftUtcMonth(currentValue, offset));
  }

  function handlePickCalendarDay(day: number) {
    setDraftDate((currentValue) => createUtcDate(currentValue.getUTCFullYear(), currentValue.getUTCMonth(), day));
  }

  function handleConfirmDateSelection() {
    setDateInput(formatDateForInput(toIsoDateKey(draftDate)));
    setDatePickerVisible(false);

    if (feedback) {
      setFeedback(null);
    }
  }

  async function handleSave() {
    const normalizedAmount = parseCurrencyInput(amountInput);
    const normalizedDate = normalizeExpenseDateForSave(dateInput);

    if (!normalizedDate) {
      setFeedback("Enter a valid spending date in DD/MM/YYYY format.");
      setFeedbackIsError(true);
      return;
    }

    const result = isEditing && existingEntry
      ? await updateSpendingEntry({
        id: existingEntry.id,
        amount: normalizedAmount,
        date: normalizedDate,
        note: noteInput,
        tag: tagInput
      })
      : await addSpendingEntry({
        amount: normalizedAmount,
        date: normalizedDate,
        note: noteInput,
        tag: tagInput
      });

    setFeedback(result.message);
    setFeedbackIsError(!result.success);

    if (result.success) {
      router.back();
    }
  }

  return (
    <Screen
      eyebrow="Spending"
      title={isEditing ? "Edit expense" : "Add expense"}
      subtitle={`For ${monthLabel}`}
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
              accessibilityLabel="Go back to spending"
            >
              <Text style={styles.backButtonText}>←</Text>
            </Pressable>

            <View style={styles.headerTextWrap}>
              <Text style={styles.pageEyebrow}>Spending</Text>
              <Text style={styles.pageTitle}>{isEditing ? "Edit expense" : "Add expense"}</Text>
              <Text style={styles.pageSubtitle}>For {monthLabel}</Text>
            </View>
          </View>

          <GlassCard style={styles.amountCard}>
          <Text style={styles.fieldLabel}>Amount</Text>
          <Pressable
            onPress={() => amountInputRef.current?.focus()}
            style={({ pressed }) => [styles.amountRow, pressed ? styles.actionPressed : undefined]}
            accessibilityRole="button"
            accessibilityLabel="Edit expense amount"
          >
            <View style={styles.amountValueGroup}>
              <TextInput
                ref={amountInputRef}
                value={amountInput}
                onFocus={() => {
                  if (amountInput === "0") {
                    setAmountInput("");
                  }
                }}
                onChangeText={(value) => {
                  setAmountInput(formatCurrencyInput(value));
                  if (feedback) {
                    setFeedback(null);
                  }
                }}
                placeholder="0"
                placeholderTextColor={colors.textSubtle}
                keyboardType={Platform.OS === "ios" ? "number-pad" : "numeric"}
                style={[styles.amountInput, { width: Math.min(160, Math.max(28, Math.max(amountInput.length, 1) * 20 + 2)) }]}
                accessibilityLabel="Expense amount"
              />
              {parseAmountShortcutDigits(amountInput) > 0 ? <Text style={styles.amountSuffix}>.000</Text> : null}
            </View>
            <Text style={styles.amountCurrency}>₫</Text>
          </Pressable>
        </GlassCard>

        <GlassCard style={styles.formCard}>
          <Text style={styles.fieldLabel}>Expense made for</Text>
          <Pressable
            onPress={() => setTagPickerVisible(true)}
            style={({ pressed }) => [styles.dropdownField, pressed ? styles.actionPressed : undefined]}
            accessibilityRole="button"
            accessibilityLabel="Choose spending tag"
          >
            <Text style={styles.dropdownValue}>{tagInput}</Text>
            <Text style={styles.dropdownIcon}>▼</Text>
          </Pressable>

          <Text style={styles.fieldLabel}>Date</Text>
          <Pressable
            onPress={handleOpenDatePicker}
            style={({ pressed }) => [styles.datePickerField, pressed ? styles.actionPressed : undefined]}
            accessibilityRole="button"
            accessibilityLabel="Choose expense date"
          >
            <Text style={styles.datePickerValue}>{dateInput}</Text>
            <Text style={styles.dropdownIcon}>📅</Text>
          </Pressable>

          <Text style={styles.fieldLabel}>Description</Text>
          <TextInput
            ref={noteInputRef}
            value={noteInput}
            onFocus={() => {
              requestAnimationFrame(() => {
                scrollViewRef.current?.scrollToEnd({ animated: true });
              });
            }}
            onChangeText={(value) => {
              setNoteInput(value);
              if (feedback) {
                setFeedback(null);
              }
            }}
            placeholder="Occasion or note"
            placeholderTextColor={colors.textSubtle}
            style={[styles.input, styles.noteInput]}
            multiline
            accessibilityLabel="Expense note or occasion"
          />

          {feedback ? <Text style={[styles.feedbackText, feedbackIsError && styles.feedbackError]}>{feedback}</Text> : null}

          <View style={styles.actionsRow}>
            <Pressable
              onPress={() => {
                void handleSave();
              }}
              style={({ pressed }) => [styles.primaryAction, pressed ? styles.actionPressed : undefined]}
              accessibilityRole="button"
              accessibilityLabel={isEditing ? "Update expense" : "Save expense"}
            >
              <Text style={styles.primaryActionText}>{isEditing ? "Save changes" : "Save expense"}</Text>
            </Pressable>

            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [styles.secondaryAction, styles.cancelAction, pressed ? styles.actionPressed : undefined]}
              accessibilityRole="button"
              accessibilityLabel="Cancel expense entry"
            >
              <Text style={styles.secondaryActionText}>Cancel</Text>
            </Pressable>
          </View>
        </GlassCard>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal animationType="fade" transparent visible={isTagPickerVisible} onRequestClose={() => setTagPickerVisible(false)}>
        <View style={styles.modalOverlay}>
          <GlassCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Choose a spending tag</Text>
            <View style={styles.modalOptionList}>
              {DEFAULT_SPENDING_TAGS.map((tag) => {
                const isSelected = tagInput.trim().toLowerCase() === tag.toLowerCase();
                return (
                  <Pressable
                    key={tag}
                    onPress={() => {
                      setTagInput(tag);
                      setTagPickerVisible(false);
                      if (feedback) {
                        setFeedback(null);
                      }
                    }}
                    style={({ pressed }) => [styles.modalOption, isSelected ? styles.modalOptionSelected : undefined, pressed ? styles.actionPressed : undefined]}
                    accessibilityRole="button"
                    accessibilityLabel={`Choose ${tag} as the spending tag`}
                  >
                    <Text style={[styles.modalOptionText, isSelected ? styles.modalOptionTextSelected : undefined]}>{tag}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => setTagPickerVisible(false)}
              style={({ pressed }) => [styles.secondaryAction, styles.modalCancelAction, pressed ? styles.actionPressed : undefined]}
              accessibilityRole="button"
              accessibilityLabel="Close spending tag picker"
            >
              <Text style={styles.secondaryActionText}>Cancel</Text>
            </Pressable>
          </GlassCard>
        </View>
      </Modal>

      <Modal animationType="fade" transparent visible={isDatePickerVisible} onRequestClose={() => setDatePickerVisible(false)}>
        <View style={styles.modalOverlay}>
          <GlassCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Choose expense date</Text>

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

function parseAmountShortcutDigits(value: string) {
  const digitsOnly = value.replace(/[^\d]/g, "");

  if (!digitsOnly) {
    return 0;
  }

  const parsed = Number(digitsOnly);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCurrencyInput(value: string | number) {
  const normalizedValue = typeof value === "number"
    ? String(Math.max(0, Math.round(value / 1000)))
    : value;
  const digitsOnly = normalizedValue.replace(/[^\d]/g, "");

  if (!digitsOnly) {
    return "0";
  }

  const wholePart = digitsOnly.replace(/^0+(?=\d)/, "") || "0";
  return Number(wholePart).toLocaleString("vi-VN", { maximumFractionDigits: 0 });
}

function parseCurrencyInput(value: string) {
  const parsedShortcutDigits = parseAmountShortcutDigits(value);
  return parsedShortcutDigits > 0 ? parsedShortcutDigits * 1000 : 0;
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
  const normalizedValue = normalizeExpenseDateForSave(value);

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

function formatDateInput(value: string) {
  const digitsOnly = value.replace(/[^\d]/g, "").slice(0, 8);

  if (digitsOnly.length <= 2) {
    return digitsOnly;
  }

  if (digitsOnly.length <= 4) {
    return `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2)}`;
  }

  return `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2, 4)}/${digitsOnly.slice(4, 8)}`;
}

function formatDateForInput(value: string) {
  const isoMatch = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!isoMatch) {
    return formatDateInput(value);
  }

  const [, year, month, day] = isoMatch;
  return `${day}/${month}/${year}`;
}

function normalizeExpenseDateForSave(value: string) {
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

function buildDefaultExpenseDate(monthKey: string) {
  const today = new Date();
  const todayMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;

  if (monthKey === todayMonthKey) {
    return formatDateForInput(`${todayMonthKey}-${String(today.getDate()).padStart(2, "0")}`);
  }

  return formatDateForInput(`${monthKey}-01`);
}

const styles = StyleSheet.create({
  keyboardAvoider: {
    flex: 1
  },
  content: {
    flexGrow: 1,
    paddingBottom: spacing.xxl + touchTargets.minimum,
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
  amountCard: {
    padding: spacing.lg,
    gap: spacing.sm,
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceElevated
  },
  formCard: {
    padding: spacing.lg,
    gap: spacing.sm,
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceElevated
  },
  fieldLabel: {
    color: colors.textMuted,
    ...typography.label
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    paddingBottom: spacing.sm,
    gap: spacing.sm
  },
  amountValueGroup: {
    flexDirection: "row",
    alignItems: "baseline",
    flexShrink: 1,
    minWidth: 0
  },
  amountCurrency: {
    color: colors.text,
    fontSize: 28,
    fontWeight: "700",
    marginLeft: spacing.md,
    lineHeight: 36
  },
  amountInput: {
    flexGrow: 0,
    flexShrink: 0,
    color: colors.text,
    fontSize: 34,
    lineHeight: 42,
    fontWeight: "800",
    paddingVertical: spacing.xs,
    paddingHorizontal: 0,
    textAlign: "right"
  },
  amountSuffix: {
    color: colors.text,
    fontSize: 34,
    lineHeight: 42,
    fontWeight: "800",
    marginLeft: -1
  },
  input: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    color: colors.text,
    paddingHorizontal: spacing.md,
    ...typography.body
  },
  dateInput: {
    width: "100%"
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
    gap: spacing.sm,
    position: "relative",
    zIndex: 2
  },
  dropdownValue: {
    color: colors.text,
    ...typography.body
  },
  dropdownIcon: {
    color: colors.textMuted,
    ...typography.label
  },
  noteInput: {
    minHeight: 120,
    paddingVertical: spacing.sm,
    textAlignVertical: "top"
  },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.sm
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
  cancelAction: {
    minWidth: 120
  },
  secondaryActionText: {
    color: colors.text,
    ...typography.label
  },
  feedbackText: {
    color: colors.textMuted,
    ...typography.body
  },
  feedbackError: {
    color: colors.loss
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
    ...typography.bodyStrong
  },
  calendarWeekdayRow: {
    flexDirection: "row",
    gap: spacing.xs
  },
  calendarWeekdayLabel: {
    flex: 1,
    textAlign: "center",
    color: colors.textMuted,
    ...typography.label
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs
  },
  calendarDay: {
    width: "13.4%",
    minHeight: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center"
  },
  calendarDayPlaceholder: {
    width: "13.4%",
    minHeight: 42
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
  modalOption: {
    minHeight: touchTargets.minimum,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.divider
  },
  modalOptionSelected: {
    backgroundColor: colors.primaryAction,
    borderColor: colors.primaryAction
  },
  modalOptionText: {
    color: colors.text,
    ...typography.body
  },
  modalOptionTextSelected: {
    color: colors.primaryActionText,
    ...typography.bodyStrong
  },
  modalCancelAction: {
    alignSelf: "flex-end"
  },
  modalFooterRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
    flexWrap: "wrap"
  },
  actionPressed: {
    transform: [{ scale: 0.98 }]
  }
});