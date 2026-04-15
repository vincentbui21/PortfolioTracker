"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EARLY_WITHDRAWAL_ANNUAL_RATE_PERCENT = void 0;
exports.deriveCashPosition = deriveCashPosition;
exports.estimateCashWithdrawal = estimateCashWithdrawal;
exports.EARLY_WITHDRAWAL_ANNUAL_RATE_PERCENT = 0.5;
function roundCurrency(value) {
    return Number(value.toFixed(2));
}
function clampPositive(value) {
    return Number.isFinite(value) ? Math.max(value, 0) : 0;
}
function normalizeDate(value) {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        return trimmed;
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
        return new Date().toISOString().slice(0, 10);
    }
    return parsed.toISOString().slice(0, 10);
}
function toUtcDate(value) {
    return new Date(`${normalizeDate(value)}T00:00:00.000Z`);
}
function differenceInDays(startDate, endDate) {
    const start = toUtcDate(startDate).getTime();
    const end = toUtcDate(endDate).getTime();
    const millisecondsPerDay = 24 * 60 * 60 * 1000;
    return Math.max(0, Math.floor((end - start) / millisecondsPerDay));
}
function addMonths(date, months) {
    const next = toUtcDate(date);
    next.setUTCMonth(next.getUTCMonth() + Math.max(0, Math.floor(months)));
    return next.toISOString().slice(0, 10);
}
function calculateSimpleInterest(principal, annualInterestRatePercent, days) {
    if (principal <= 0 || annualInterestRatePercent <= 0 || days <= 0) {
        return 0;
    }
    return principal * (annualInterestRatePercent / 100) * (days / 365);
}
function calculateFullTermInterest(principal, annualInterestRatePercent, termMonths) {
    if (principal <= 0 || annualInterestRatePercent <= 0 || termMonths <= 0) {
        return 0;
    }
    return principal * (annualInterestRatePercent / 100) * (termMonths / 12);
}
function compareEventOrder(left, right) {
    const leftDate = normalizeDate(left.tradeDate);
    const rightDate = normalizeDate(right.tradeDate);
    if (leftDate !== rightDate) {
        return leftDate.localeCompare(rightDate);
    }
    return (left.createdAt ?? "").localeCompare(right.createdAt ?? "");
}
function createInitialCashLots(transactions) {
    return transactions
        .filter((transaction) => transaction.symbol === "CASH")
        .slice()
        .sort(compareEventOrder)
        .map((transaction) => {
        const principal = clampPositive(transaction.investedAmount || transaction.quantity);
        return {
            id: transaction.id,
            currentPrincipal: principal,
            annualInterestRate: clampPositive(transaction.cashAnnualInterestRate ?? 0),
            termMonths: Math.max(0, Math.floor(transaction.cashTermMonths ?? 0)),
            cycleStartDate: normalizeDate(transaction.tradeDate),
            createdAt: transaction.createdAt ?? transaction.tradeDate
        };
    });
}
function rollLotForwardToDate(lot, targetDate) {
    const normalizedTargetDate = normalizeDate(targetDate);
    if (lot.termMonths <= 0 || lot.annualInterestRate <= 0 || lot.currentPrincipal <= 0) {
        return lot;
    }
    while (true) {
        const nextMaturityDate = addMonths(lot.cycleStartDate, lot.termMonths);
        if (nextMaturityDate > normalizedTargetDate) {
            break;
        }
        const cycleInterest = calculateFullTermInterest(lot.currentPrincipal, lot.annualInterestRate, lot.termMonths);
        lot.currentPrincipal = roundCurrency(lot.currentPrincipal + cycleInterest);
        lot.cycleStartDate = nextMaturityDate;
    }
    return lot;
}
function createMaturityLine(lot, status, decidedAction = null) {
    if (lot.termMonths <= 0 || lot.annualInterestRate <= 0 || lot.currentPrincipal <= 0) {
        return {
            lotId: lot.id,
            principal: roundCurrency(lot.currentPrincipal),
            estimatedProfit: 0,
            maturityDate: lot.cycleStartDate,
            annualInterestRate: roundCurrency(lot.annualInterestRate),
            termMonths: lot.termMonths,
            status,
            needsAction: false,
            decidedAction
        };
    }
    const maturityDate = addMonths(lot.cycleStartDate, lot.termMonths);
    const estimatedProfit = calculateFullTermInterest(lot.currentPrincipal, lot.annualInterestRate, lot.termMonths);
    return {
        lotId: lot.id,
        principal: roundCurrency(lot.currentPrincipal),
        estimatedProfit: roundCurrency(estimatedProfit),
        maturityDate,
        annualInterestRate: roundCurrency(lot.annualInterestRate),
        termMonths: lot.termMonths,
        status,
        needsAction: status === "matured" && !decidedAction,
        decidedAction
    };
}
function estimateWithdrawalFromLot(lot, principal, withdrawalDate) {
    const normalizedWithdrawalDate = normalizeDate(withdrawalDate);
    const nextMaturityDate = lot.termMonths > 0 ? addMonths(lot.cycleStartDate, lot.termMonths) : lot.cycleStartDate;
    const isEarly = lot.termMonths > 0 && normalizedWithdrawalDate < nextMaturityDate;
    const applicableRate = isEarly ? exports.EARLY_WITHDRAWAL_ANNUAL_RATE_PERCENT : lot.annualInterestRate;
    const accrualEndDate = isEarly ? normalizedWithdrawalDate : nextMaturityDate;
    const daysAccrued = differenceInDays(lot.cycleStartDate, accrualEndDate);
    const interest = calculateSimpleInterest(principal, applicableRate, daysAccrued);
    return {
        isEarly,
        payout: roundCurrency(principal + interest),
        interest: roundCurrency(interest)
    };
}
function applyCashWithdrawalsToLots(lots, sellTransactions) {
    const withdrawals = sellTransactions
        .filter((transaction) => transaction.symbol === "CASH")
        .slice()
        .sort(compareEventOrder);
    for (const withdrawal of withdrawals) {
        let remainingToWithdraw = clampPositive(withdrawal.quantity);
        const withdrawalDate = normalizeDate(withdrawal.tradeDate);
        for (const lot of lots) {
            if (remainingToWithdraw <= 0) {
                break;
            }
            if (lot.currentPrincipal <= 0) {
                continue;
            }
            rollLotForwardToDate(lot, withdrawalDate);
            const principalTaken = Math.min(lot.currentPrincipal, remainingToWithdraw);
            lot.currentPrincipal = roundCurrency(lot.currentPrincipal - principalTaken);
            remainingToWithdraw = roundCurrency(remainingToWithdraw - principalTaken);
        }
    }
    return lots;
}
function deriveCashPosition({ transactions, sellTransactions, decisions = [], asOfDate = new Date().toISOString().slice(0, 10) }) {
    const lots = applyCashWithdrawalsToLots(createInitialCashLots(transactions), sellTransactions);
    const maturitySchedule = [];
    let currentValue = 0;
    for (const lot of lots) {
        while (lot.currentPrincipal > 0) {
            if (lot.termMonths <= 0 || lot.annualInterestRate <= 0) {
                currentValue += lot.currentPrincipal;
                break;
            }
            const maturityDate = addMonths(lot.cycleStartDate, lot.termMonths);
            const estimatedProfit = roundCurrency(calculateFullTermInterest(lot.currentPrincipal, lot.annualInterestRate, lot.termMonths));
            const decision = decisions.find((item) => item.lotId === lot.id && item.maturityDate === maturityDate) ?? null;
            if (maturityDate <= asOfDate) {
                if (decision?.action === "reinvest") {
                    lot.currentPrincipal = roundCurrency(lot.currentPrincipal + estimatedProfit);
                    lot.cycleStartDate = maturityDate;
                    continue;
                }
                if (decision?.action === "withdraw") {
                    lot.currentPrincipal = 0;
                    break;
                }
                currentValue += lot.currentPrincipal + estimatedProfit;
                maturitySchedule.push(createMaturityLine(lot, "matured", null));
                break;
            }
            currentValue += lot.currentPrincipal;
            maturitySchedule.push(createMaturityLine(lot, "upcoming", decision?.action ?? null));
            break;
        }
    }
    const activeLots = lots.filter((lot) => lot.currentPrincipal > 0);
    const principal = roundCurrency(activeLots.reduce((sum, lot) => sum + lot.currentPrincipal, 0));
    const estimatedProfit = roundCurrency(maturitySchedule.reduce((sum, line) => sum + line.estimatedProfit, 0));
    const weightedAnnualInterestRate = principal > 0
        ? roundCurrency(activeLots.reduce((sum, lot) => sum + lot.currentPrincipal * lot.annualInterestRate, 0) / principal)
        : 0;
    const sortedSchedule = maturitySchedule.sort((left, right) => left.maturityDate.localeCompare(right.maturityDate));
    return {
        principal,
        currentValue: roundCurrency(currentValue),
        estimatedProfit,
        pricePerUnit: principal > 0 ? roundCurrency(currentValue / principal) : 0,
        weightedAnnualInterestRate,
        nextMaturityDate: sortedSchedule[0]?.maturityDate ?? null,
        maturitySchedule: sortedSchedule
    };
}
function estimateCashWithdrawal({ transactions, sellTransactions, withdrawalAmount, withdrawalDate }) {
    const normalizedWithdrawalDate = normalizeDate(withdrawalDate);
    const lots = applyCashWithdrawalsToLots(createInitialCashLots(transactions), sellTransactions)
        .map((lot) => rollLotForwardToDate(lot, normalizedWithdrawalDate));
    const principalAvailable = roundCurrency(lots.reduce((sum, lot) => sum + lot.currentPrincipal, 0));
    let remainingToWithdraw = roundCurrency(clampPositive(withdrawalAmount));
    let payout = 0;
    let interestEarned = 0;
    let earlyWithdrawalPrincipal = 0;
    for (const lot of lots) {
        if (remainingToWithdraw <= 0) {
            break;
        }
        if (lot.currentPrincipal <= 0) {
            continue;
        }
        const principalTaken = Math.min(lot.currentPrincipal, remainingToWithdraw);
        const estimate = estimateWithdrawalFromLot(lot, principalTaken, normalizedWithdrawalDate);
        payout += estimate.payout;
        interestEarned += estimate.interest;
        if (estimate.isEarly) {
            earlyWithdrawalPrincipal += principalTaken;
        }
        remainingToWithdraw = roundCurrency(remainingToWithdraw - principalTaken);
    }
    const coveredPrincipal = roundCurrency(clampPositive(withdrawalAmount) - remainingToWithdraw);
    return {
        principalRequested: roundCurrency(clampPositive(withdrawalAmount)),
        principalAvailable,
        payout: roundCurrency(payout),
        interestEarned: roundCurrency(interestEarned),
        earlyWithdrawalPrincipal: roundCurrency(earlyWithdrawalPrincipal),
        remainingPrincipalAfter: roundCurrency(Math.max(principalAvailable - coveredPrincipal, 0)),
        isFullyCovered: remainingToWithdraw <= 0.009
    };
}
