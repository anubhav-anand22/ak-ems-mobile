import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildHomeFeedRows,
  computeHomeFeedSummary,
  formatFeedDateHeader,
  isInflowSubType,
} from "../src/lib/homeFeedUtils";
import { TransactionType, WalletType } from "../src/db";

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
    createdAt: new Date("2026-12-05T10:00:00Z"),
    updatedAt: new Date("2026-12-05T10:00:00Z"),
    ...overrides,
  }) as TransactionType;

const makeWallet = (overrides: Partial<WalletType>): WalletType =>
  ({
    id: 1,
    name: "Cash",
    currentBalance: 500,
    minBalance: null,
    maxBalance: null,
    isDefault: true,
    createdAt: new Date("2026-12-01T10:00:00Z"),
    updatedAt: new Date("2026-12-01T10:00:00Z"),
    ...overrides,
  }) as WalletType;

describe("homeFeedUtils", () => {
  it("formats Today, Yesterday, and older dates cleanly", () => {
    const now = new Date(2026, 11, 5, 14, 0, 0);
    assert.equal(formatFeedDateHeader(new Date(2026, 11, 5, 9, 0, 0), now), "Today");
    assert.equal(formatFeedDateHeader(new Date(2026, 11, 4, 21, 0, 0), now), "Yesterday");
    assert.equal(formatFeedDateHeader(new Date(2026, 11, 1, 12, 0, 0), now), "1 Dec");
    assert.equal(formatFeedDateHeader(new Date(2025, 10, 15, 12, 0, 0), now), "15 Nov 2025");
  });

  it("identifies inflow sub-types accurately", () => {
    assert.equal(isInflowSubType("Receive"), true);
    assert.equal(isInflowSubType("Borrow"), true);
    assert.equal(isInflowSubType("Send"), false);
    assert.equal(isInflowSubType("Lend"), false);
  });

  it("groups transactions into date headers with daily net totals", () => {
    const now = new Date(2026, 11, 5, 14, 0, 0);
    const txs = [
      makeTx({
        id: 1,
        subExpenseType: "Send",
        amount: [{ title: "Groceries", amount: 250 }],
        updatedAt: new Date(2026, 11, 5, 12, 0, 0),
      }),
      makeTx({
        id: 2,
        subExpenseType: "Receive",
        amount: [{ title: "Refund", amount: 100 }],
        updatedAt: new Date(2026, 11, 5, 9, 0, 0),
      }),
      makeTx({
        id: 3,
        subExpenseType: "Lend",
        expenseType: "Credit",
        amount: [{ title: "Loan", amount: 500 }],
        updatedAt: new Date(2026, 11, 4, 18, 0, 0),
      }),
    ];

    const rows = buildHomeFeedRows(txs, now);
    assert.equal(rows.length, 5);
    assert.equal(rows[0].type, "header");
    if (rows[0].type === "header") {
      assert.equal(rows[0].label, "Today");
      assert.equal(rows[0].count, 2);
      assert.equal(rows[0].netAmount, -150);
    }
    assert.equal(rows[1].type, "item");
    assert.equal(rows[2].type, "item");
    assert.equal(rows[3].type, "header");
    if (rows[3].type === "header") {
      assert.equal(rows[3].label, "Yesterday");
      assert.equal(rows[3].count, 1);
      assert.equal(rows[3].netAmount, -500);
    }
  });

  it("computes wallet balance (excluding hidden), inflow, outflow, and credit repayment flows", () => {
    const wallets = [
      makeWallet({ id: 1, currentBalance: 1200 }),
      makeWallet({ id: 2, currentBalance: 350.5 }),
      makeWallet({ id: 3, currentBalance: 9000 }),
    ];
    const txs = [
      makeTx({
        id: 1,
        subExpenseType: "Send",
        amount: [{ title: "Food", amount: 200 }],
      }),
      makeTx({
        id: 2,
        subExpenseType: "Receive",
        amount: [{ title: "Salary", amount: 1000 }],
      }),
      makeTx({
        id: 3,
        expenseType: "Credit",
        subExpenseType: "Lend",
        amount: [{ title: "Lent to friend", amount: 500 }],
        creditPayment: 200,
      }),
      makeTx({
        id: 4,
        expenseType: "Credit",
        subExpenseType: "Borrow",
        amount: [{ title: "Borrowed", amount: 1000 }],
        creditPayment: 1000,
      }),
    ];

    const summary = computeHomeFeedSummary(txs, wallets, [3]);
    assert.equal(summary.walletCount, 2);
    assert.equal(summary.totalWalletBalance, 1550.5);
    // In: 1000 (Receive) + 1000 (Borrow) + 200 (Lend partial repayment) = 2200
    assert.equal(summary.inflowTotal, 2200);
    // Out: 200 (Send) + 500 (Lend) + 1000 (Borrow full repayment) = 1700
    assert.equal(summary.outflowTotal, 1700);
    assert.equal(summary.pendingCreditTotal, 300);
  });
});
