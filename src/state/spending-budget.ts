export type MonthlyAllowanceMap = Record<string, number>;

export type SpendingEntry = {
  id: string;
  amount: number;
  date: string;
  note: string;
  tag: string;
};

export const DEFAULT_SPENDING_TAGS = [
  "Food",
  "Transport",
  "Bills",
  "Shopping",
  "Family",
  "Health",
  "Fun",
  "Other"
] as const;

function roundCurrency(value: number) {
  return Number(value.toFixed(2));
}

function formatLocalMonthKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function formatLocalDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeSpendingDate(value: string) {
  const trimmed = value.trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T00:00:00.000Z`);
    return isFinite(d.getTime()) && d.toISOString().slice(0, 10) === trimmed ? trimmed : null;
  }

  const displayMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (displayMatch) {
    const [, day, month, year] = displayMatch;
    const isoValue = `${year}-${month}-${day}`;
    const d = new Date(`${isoValue}T00:00:00.000Z`);
    return isFinite(d.getTime()) && d.toISOString().slice(0, 10) === isoValue ? isoValue : null;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : formatLocalDateKey(parsed);
}

export function toBudgetMonthKey(value: string | Date) {
  if (value instanceof Date) {
    return formatLocalMonthKey(value);
  }

  const trimmed = value.trim();

  if (/^\d{4}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 7);
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? formatLocalMonthKey(new Date()) : formatLocalMonthKey(parsed);
}

export function shiftBudgetMonthKey(monthKey: string, offset: number) {
  const [yearValue, monthValue] = monthKey.split("-").map(Number);

  if (!yearValue || !monthValue) {
    return toBudgetMonthKey(new Date());
  }

  const shifted = new Date(yearValue, monthValue - 1 + offset, 1);
  return formatLocalMonthKey(shifted);
}

export function formatBudgetMonthLabel(monthKey: string, locale = "en-US") {
  const normalizedKey = /^\d{4}-\d{2}$/.test(monthKey) ? monthKey : toBudgetMonthKey(monthKey);
  const parsed = new Date(`${normalizedKey}-01T00:00:00.000Z`);

  return parsed.toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  });
}

export function normalizeMonthlyAllowanceInput(input: string | number) {
  const numericValue = typeof input === "number"
    ? input
    : Number(input.replace(/[^\d.-]/g, ""));

  if (!Number.isFinite(numericValue)) {
    return {
      valid: false as const,
      value: 0,
      error: "Enter a valid monthly allowance amount."
    };
  }

  const roundedValue = Math.round(numericValue);

  if (roundedValue <= 0) {
    return {
      valid: false as const,
      value: 0,
      error: "Allowance must be greater than zero."
    };
  }

  return {
    valid: true as const,
    value: roundedValue,
    error: null
  };
}

export function normalizeSpendingEntryInput(input: {
  amount: string | number;
  date: string;
  note: string;
  tag: string;
}) {
  const numericValue = typeof input.amount === "number"
    ? input.amount
    : Number(String(input.amount).replace(/[^\d.-]/g, ""));
  const amount = Math.round(numericValue);
  const date = normalizeSpendingDate(input.date);
  const note = input.note.trim();
  const tag = input.tag.trim();

  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      valid: false as const,
      value: null,
      error: "Enter a valid spending amount greater than zero."
    };
  }

  if (!date) {
    return {
      valid: false as const,
      value: null,
      error: "Enter a valid spending date in DD/MM/YYYY format."
    };
  }

  if (!note) {
    return {
      valid: false as const,
      value: null,
      error: "Add a short note or occasion for this expense."
    };
  }

  if (!tag) {
    return {
      valid: false as const,
      value: null,
      error: "Choose a spending tag before saving."
    };
  }

  return {
    valid: true as const,
    value: { amount, date, note, tag },
    error: null
  };
}

export function resolveMonthlyAllowance(monthlyAllowances: MonthlyAllowanceMap, monthKey: string) {
  const allowance = monthlyAllowances[monthKey];
  return Number.isFinite(allowance) ? allowance : null;
}

export function getSpendingEntriesForMonth(entries: SpendingEntry[], monthKey: string) {
  return entries
    .filter((entry) => toBudgetMonthKey(entry.date) === monthKey)
    .slice()
    .sort((left, right) => {
      const dateComparison = right.date.localeCompare(left.date);
      return dateComparison !== 0 ? dateComparison : right.id.localeCompare(left.id);
    });
}

export function calculateSpentForMonth(entries: SpendingEntry[], monthKey: string) {
  return roundCurrency(
    entries.reduce((total, entry) => (
      toBudgetMonthKey(entry.date) === monthKey ? total + Math.max(0, entry.amount) : total
    ), 0)
  );
}

export function calculateRemainingAllowance({
  monthlyAllowances,
  monthKey,
  spentAmount
}: {
  monthlyAllowances: MonthlyAllowanceMap;
  monthKey: string;
  spentAmount: number;
}) {
  const allowance = resolveMonthlyAllowance(monthlyAllowances, monthKey);
  const spent = roundCurrency(Math.max(0, spentAmount));

  return {
    allowance,
    spent,
    remaining: allowance === null ? null : roundCurrency(allowance - spent)
  };
}

export type SpendingAllocationBreakdownItem = {
  tag: string;
  amount: number;
  percent: number;
};

export function normalizeSpendingTag(tag: string) {
  const trimmed = tag.trim();

  if (!trimmed) {
    return "Other";
  }

  const canonicalTag = DEFAULT_SPENDING_TAGS.find((option) => option.toLowerCase() === trimmed.toLowerCase());

  if (canonicalTag) {
    return canonicalTag;
  }

  return trimmed
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function buildSpendingAllocationBreakdown(entries: SpendingEntry[]): SpendingAllocationBreakdownItem[] {
  const totalsByTag = entries.reduce<Record<string, number>>((accumulator, entry) => {
    const amount = Math.max(0, entry.amount);

    if (amount <= 0) {
      return accumulator;
    }

    const normalizedTag = normalizeSpendingTag(entry.tag);
    accumulator[normalizedTag] = roundCurrency((accumulator[normalizedTag] ?? 0) + amount);
    return accumulator;
  }, {});

  const sortedEntries = Object.entries(totalsByTag)
    .map(([tag, amount]) => ({ tag, amount }))
    .sort((left, right) => right.amount - left.amount || left.tag.localeCompare(right.tag));

  const totalAmount = sortedEntries.reduce((sum, entry) => sum + entry.amount, 0);

  if (totalAmount <= 0) {
    return [];
  }

  const percentSeed = sortedEntries.map((entry) => {
    const rawPercent = (entry.amount / totalAmount) * 100;
    const percent = Math.floor(rawPercent);

    return {
      ...entry,
      percent,
      remainder: rawPercent - percent
    };
  });

  let remainingPercent = 100 - percentSeed.reduce((sum, entry) => sum + entry.percent, 0);

  for (const entry of [...percentSeed].sort((left, right) => right.remainder - left.remainder || right.amount - left.amount)) {
    if (remainingPercent <= 0) {
      break;
    }

    entry.percent += 1;
    remainingPercent -= 1;
  }

  return percentSeed
    .sort((left, right) => right.amount - left.amount || left.tag.localeCompare(right.tag))
    .map(({ tag, amount, percent }) => ({ tag, amount, percent }));
}
