import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseImportPayload } from "../src/lib/importDataUtils";

describe("importDataUtils", () => {
  it("parses ExportTransactionsModal JSON payload and normalizes dates and fields", () => {
    const json = JSON.stringify({
      timestamp: "2026-12-05T03:00:00.000Z",
      count: 1,
      scope: "all",
      transactions: [
        {
          id: 42,
          expenseType: "Credit",
          subExpenseType: "Lend",
          amount: [{ title: "Loan", amount: 500 }],
          toFrom: "Rahul",
          creditPayment: 200,
          tags: ["Friend"],
          walletAllocations: [{ walletId: 1, amount: 500, previousBalance: 1000, nextBalance: 500 }],
          createdAt: "2026-12-01T10:00:00.000Z",
          updatedAt: "2026-12-05T03:00:00.000Z",
        },
      ],
      tags: JSON.stringify(["Friend", "Food"]),
    });

    const res = parseImportPayload(json);
    assert.equal(res.transactions.length, 1);
    const tx = res.transactions[0];
    assert.equal((tx as any).id, undefined);
    assert.equal(tx.toFrom, "Rahul");
    assert.equal(tx.expenseType, "Credit");
    assert.equal(tx.creditPayment, 200);
    assert.ok(tx.createdAt instanceof Date);
    assert.equal(tx.createdAt?.toISOString(), "2026-12-01T10:00:00.000Z");
    assert.deepEqual(tx.tags, ["Friend"]);
    assert.equal(res.settings.tags, JSON.stringify(["Friend", "Food"]));
  });

  it("parses top-level array JSON and handles unix timestamps and invalid dates safely", () => {
    const json = JSON.stringify([
      {
        toFrom: "Store",
        amount: [{ title: "Milk", amount: "35" }],
        createdAt: 1796440000,
        updatedAt: "not-a-date",
      },
    ]);

    const res = parseImportPayload(json);
    assert.equal(res.transactions.length, 1);
    const tx = res.transactions[0];
    assert.equal(tx.toFrom, "Store");
    assert.deepEqual(tx.amount, [{ title: "Milk", amount: 35 }]);
    assert.ok(tx.createdAt instanceof Date && !Number.isNaN(tx.createdAt.getTime()));
    assert.ok(tx.updatedAt instanceof Date && !Number.isNaN(tx.updatedAt.getTime()));
  });
});
