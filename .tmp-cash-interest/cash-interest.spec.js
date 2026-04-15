"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const cash_interest_1 = require("./cash-interest");
function assertEqual(actual, expected, message) {
    if (actual !== expected) {
        throw new Error(`${message}. Expected ${String(expected)}, received ${String(actual)}`);
    }
}
const position = (0, cash_interest_1.deriveCashPosition)({
    transactions: [
        {
            id: "cash-1",
            symbol: "CASH",
            quantity: 60000000,
            investedAmount: 60000000,
            tradeDate: "2026-06-16",
            cashAnnualInterestRate: 6,
            cashTermMonths: 6
        },
        {
            id: "cash-2",
            symbol: "CASH",
            quantity: 40000000,
            investedAmount: 40000000,
            tradeDate: "2026-06-20",
            cashAnnualInterestRate: 6,
            cashTermMonths: 6
        }
    ],
    sellTransactions: [],
    asOfDate: "2026-06-21"
});
assertEqual(position.principal, 100000000, "cash principal should reflect the deposited total");
assertEqual(position.currentValue, 100000000, "cash asset value should stay at principal before maturity");
assertEqual(position.estimatedProfit, 3000000, "estimated profit should sum the next maturity payouts");
assertEqual(position.maturitySchedule[0].estimatedProfit, 1800000, "the first cash lot should project 1.8M profit");
assertEqual(position.maturitySchedule[0].maturityDate, "2026-12-16", "the first cash lot should mature after six months");
assertEqual(position.maturitySchedule[1].estimatedProfit, 1200000, "the second cash lot should project 1.2M profit");
assertEqual(position.maturitySchedule[1].maturityDate, "2026-12-20", "the second cash lot should mature after six months");
const rolledPosition = (0, cash_interest_1.deriveCashPosition)({
    transactions: [
        {
            id: "cash-1",
            symbol: "CASH",
            quantity: 60000000,
            investedAmount: 60000000,
            tradeDate: "2026-06-16",
            cashAnnualInterestRate: 6,
            cashTermMonths: 6
        }
    ],
    sellTransactions: [],
    decisions: [
        {
            lotId: "cash-1",
            maturityDate: "2026-12-16",
            action: "reinvest",
            decidedAt: "2026-12-15T00:00:00.000Z"
        }
    ],
    asOfDate: "2026-12-17"
});
assertEqual(rolledPosition.currentValue, 61800000, "reinvested profit should roll into principal after maturity");
assertEqual(rolledPosition.maturitySchedule[0].estimatedProfit, 1854000, "the reinvested lot should project the next compounded profit");
assertEqual(rolledPosition.maturitySchedule[0].maturityDate, "2027-06-16", "the reinvested lot should restart a new term from the maturity date");
const withdrawalPreview = (0, cash_interest_1.estimateCashWithdrawal)({
    transactions: [
        {
            id: "cash-1",
            symbol: "CASH",
            quantity: 100000000,
            investedAmount: 100000000,
            tradeDate: "2026-01-01",
            cashAnnualInterestRate: 6,
            cashTermMonths: 12
        }
    ],
    sellTransactions: [],
    withdrawalAmount: 40000000,
    withdrawalDate: "2026-04-01"
});
assertEqual(withdrawalPreview.payout, 40049315.07, "early withdrawal should apply the 0.5 percent yearly rate to the withdrawn amount");
assertEqual(withdrawalPreview.interestEarned, 49315.07, "early withdrawal interest should be limited by the reduced rate");
assertEqual(withdrawalPreview.earlyWithdrawalPrincipal, 40000000, "the withdrawn principal should be flagged as early-withdrawal amount");
assertEqual(withdrawalPreview.remainingPrincipalAfter, 60000000, "the remaining principal should stay in the bank lot");
console.log("cash-interest.spec: all assertions passed");
