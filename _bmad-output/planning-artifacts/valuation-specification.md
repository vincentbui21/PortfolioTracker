# Valuation Specification

**Project:** PortfolioTracker  
**Date:** 2026-04-15

## Purpose

Define canonical formulas and rules for unrealized, realized, and combined P/L with fixed-precision handling.

## Data Rules

1. Persist money and quantity as fixed-precision strings.
2. Never persist floating-point values for financial fields.
3. Apply one canonical formula path across dashboard and detail views.

## Definitions

- `costBasis`: total invested amount plus acquisition fees for current open position.
- `liveValue`: current market value of open position.
- `realizedPL`: cumulative profit/loss from completed sell transactions.
- `unrealizedPL`: open-position profit/loss.
- `combinedPL`: `realizedPL + unrealizedPL`.

## Canonical Formulas

Let:
- `Q_open` = remaining open quantity
- `P_live` = live unit price
- `C_open` = current open-position cost basis
- `S_proceeds` = sum of sell proceeds over period
- `C_released` = sum of cost basis released by sold quantities

Then:

- `liveValue = Q_open * P_live`
- `unrealizedPL = liveValue - C_open`
- `realizedPL = S_proceeds - C_released`
- `combinedPL = realizedPL + unrealizedPL`

## Sell Lifecycle Rules

When a sell transaction is recorded:

1. Validate sell quantity does not exceed open quantity.
2. Determine released cost basis by configured method (MVP default: weighted average).
3. Update open quantity and open cost basis:
   - `Q_open_new = Q_open_old - Q_sold`
   - `C_open_new = C_open_old - C_released_this_sell`
4. Add realized P/L delta:
   - `realizedPL_delta = proceeds_sell - C_released_this_sell`

## Precision and Rounding

- Internal arithmetic precision: minimum 8 decimal places.
- Display precision:
  - currency: 2 decimal places
  - quantity: asset-specific scale (default 4)
- Rounding mode: half-up for display only; storage keeps full fixed precision.

## Validation Constraints

- Quantity and amount must be non-negative.
- Sell quantity must be greater than zero and less than or equal to open quantity.
- Combined P/L must equal realized plus unrealized within precision tolerance.

## Consistency Checks

1. After each transaction, recompute portfolio totals from canonical formulas.
2. During restore, recompute and compare against stored projections.
3. If mismatch exceeds tolerance, mark valuation as inconsistent and trigger recovery workflow.

## Ownership

- Architecture: canonical formula governance.
- Developer: valuation engine implementation.
- QA: golden test fixtures for buy/sell sequences.
