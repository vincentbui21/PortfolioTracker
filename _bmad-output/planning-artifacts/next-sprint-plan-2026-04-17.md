# Next Sprint Plan - Phase 2 Growth

**Project:** PortfolioTracker  
**Date:** 2026-04-17  
**Status:** Proposed and ready for kickoff

---

## Sprint Goal
Add a personal spending tracker inside the existing app so monthly allowance, expense logging, category allocation, and month-to-month comparison become part of the daily finance workflow.

## Why This Sprint
This add-on is more immediately useful and still fits the app's finance-management direction without changing the core product.

## Proposed Story Order

### 7.1 Monthly Allowance Setup and Remaining Balance
**Goal:** Let the user set a monthly allowance and always see how much remains.

**Acceptance focus:**
- Allowance can be created or updated for a selected month.
- Remaining balance updates after expenses are logged.
- Empty state clearly prompts the user to set a budget first.

### 7.2 Tagged Expense Entry Composer
**Goal:** Capture what was spent, when, and for what occasion.

**Acceptance focus:**
- Expense entry supports amount, date, note or occasion, and category tag.
- Records can be edited or deleted safely.
- Validation blocks incomplete submissions.

### 7.3 Spending Allocation Chart by Tag
**Goal:** Visualize how spending is distributed across categories.

**Acceptance focus:**
- Chart groups expenses by tag.
- Totals and percentages are visible and readable.
- Selection preserves month context.

### 7.4 Month-to-Month Spending Comparison
**Goal:** Compare spending patterns between months.

**Acceptance focus:**
- Month totals can be compared side by side or in a trend view.
- Change direction is obvious without relying only on color.
- The user can review the underlying entries for the selected month.

## Out of Scope
- New asset classes
- Complex automation chains
- Multi-provider pricing failover redesign
- Major sync architecture changes

## Recommended First Story
Begin with **7.1 Monthly Allowance Setup and Remaining Balance**.

This gives the spending add-on a clear starting point and makes the rest of the analytics meaningful.
