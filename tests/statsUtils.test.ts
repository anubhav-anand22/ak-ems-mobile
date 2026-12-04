import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computePeriodStats, getPeriodStartDate } from "../src/lib/statsUtils";
import { TransactionType } from "../src/db";

const makeTx = (overrides: Partial<TransactionType>): TransactionType =>
  ({
    id: 1,
    toFrom: "Demo",
    toFromPhoneNumber: null,
    amount: [{ title: "Item", amount: 100 }],
    expenseType: "Simple Expense",
    subExpenseType: "Send",
    interestType: "None",
    interestRate: 0,
    interestTime: 0,
    compoundingFrequency: "Yearly",
    creditPayment: 0,
    tags: [],
    note: "",
    noteImages: [],
    location: null,
    walletAllocations: [],
    createdAt: new Date(2026, 11, 5, 10, 0, 0),
    updatedAt: new Date(2026, 11, 5, 10, 0, 0),
    ...overrides,
  }) as TransactionType;

describe("statsUtils", () => {
  it("computes period start dates accurately", () => {
    const now = new Date(2026, 11, 5, 15, 30, 0); // Sat Dec 5 2026
    const today = getPeriodStartDate("Today", now)!;
    assert.equal(today.getFullYear(), 2026);
    assert.equal(today.getMonth(), 11);
    assert.equal(today.getDate(), 5);
    assert.equal(today.getHours(), 0);

    const week = getPeriodStartDate("This Week", now)!;
    assert.equal(week.getDate(), 30); // Mon Nov 30 2026
    assert.equal(week.getMonth(), 10);

    const month = getPeriodStartDate("This Month", now)!;
    assert.equal(month.getDate(), 1);
    assert.equal(month.getMonth(), 11);

    const year = getPeriodStartDate("This Year", now)!;
    assert.equal(year.getMonth(), 0);
    assert.equal(year.getDate(), 1);

    assert.equal(getPeriodStartDate("All Time", now), undefined);
  });

  it("computes KPI, credit health, cashflow buckets, tags, and top counterparties", () => {
    const now = new Date(2026, 11, 5, 15, 0, 0);
    const txs = [
      makeTx({
        id: 1,
        toFrom: "Blinkit",
        subExpenseType: "Send",
        amount: [{ title: "Groceries", amount: 300 }],
        tags: ["Groceries", "Home"],
        updatedAt: new Date(2026, 11, 2, 11, 0, 0),
      }),
      makeTx({
        id: 2,
        toFrom: "Employer",
        subExpenseType: "Receive",
        amount: [{ title: "Bonus", amount: 1500 }],
        tags: ["Income"],
        updatedAt: new Date(2026, 11, 5, 9, 0, 0),
      }),
      makeTx({
        id: 3,
        toFrom: "Rahul",
        expenseType: "Credit",
        subExpenseType: "Lend",
        amount: [{ title: "Loan", amount: 500 }],
        creditPayment: 200,
        updatedAt: new Date(2026, 11, 4, 18, 0, 0),
      }),
      makeTx({
        id: 4,
        toFrom: "Amit",
        expenseType: "Credit",
        subExpenseType: "Borrow",
        amount: [{ title: "Split", amount: 1000 }],
        creditPayment: 1000,
        updatedAt: new Date(2026, 11, 5, 12, 0, 0),
      }),
    ];

    const stats = computePeriodStats(txs, "This Month", now);
    // In: 1500 (Receive) + 1000 (Borrow) + 200 (Lend repayment) = 2700
    assert.equal(stats.inflowTotal, 2700);
    // Out: 300 (Send) + 500 (Lend) + 1000 (Borrow repayment) = 1800
    assert.equal(stats.outflowTotal, 1800);
    assert.equal(stats.netTotal, 900);
    assert.equal(stats.txCount, 4);

    assert.equal(stats.creditHealth.receivablePending, 300);
    assert.equal(stats.creditHealth.payablePending, 0);
    assert.equal(stats.creditHealth.openCount, 1);
    assert.equal(stats.creditHealth.settledCount, 1);

    assert.equal(stats.cashflowSeries.length, 5);
    assert.equal(stats.cashflowSeries[0].label, "W1");
    assert.equal(stats.cashflowSeries[0].inflow, 2700);
    assert.equal(stats.cashflowSeries[0].outflow, 1800);

    assert.equal(stats.topTags[0].tag, "Income");
    assert.equal(stats.topTags[0].amount, 1500);
    assert.equal(stats.topOutflowParties[0].name, "Rahul");
    assert.equal(stats.topInflowParties[0].name, "Employer");
  });
});
