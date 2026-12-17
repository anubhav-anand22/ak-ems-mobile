import { TransactionType, WalletType } from "@/db";
import { getTotalAmount, getTotalAmountWithExtraData } from "./getTotalAmount";

export type HomeFeedRow =
  | {
      type: "header";
      key: string;
      label: string;
      count: number;
      netAmount: number;
    }
  | {
      type: "item";
      key: string;
      transaction: TransactionType;
    };

export interface HomeFeedSummary {
  totalWalletBalance: number;
  walletCount: number;
  inflowTotal: number;
  outflowTotal: number;
  pendingCreditTotal: number;
  pendingCreditLendTotal: number;
  pendingCreditBorrowTotal: number;
  pendingCreditInterestTotal: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toDayStartTimestamp(dateValue: Date | number | string): number {
  const d = dateValue instanceof Date ? dateValue : new Date(dateValue);
  if (Number.isNaN(d.getTime())) return 0;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function formatFeedDateHeader(
  dateValue: Date | number | string,
  now: Date = new Date(),
): string {
  const d = dateValue instanceof Date ? dateValue : new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "Unknown Date";

  const targetStart = new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate(),
  ).getTime();
  const todayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();

  const diffDays = Math.round((todayStart - targetStart) / MS_PER_DAY);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";

  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

export function isInflowSubType(subExpenseType: string): boolean {
  return subExpenseType === "Receive" || subExpenseType === "Borrow";
}

export function buildHomeFeedRows(
  transactions: TransactionType[],
  now: Date = new Date(),
): HomeFeedRow[] {
  if (!transactions || transactions.length === 0) return [];

  const rows: HomeFeedRow[] = [];
  let currentHeader: Extract<HomeFeedRow, { type: "header" }> | null = null;
  let currentDayKey = "";

  for (const tx of transactions) {
    const dayStart = toDayStartTimestamp(tx.updatedAt);
    const dayKey = `day-${dayStart}`;
    const total = getTotalAmount(tx);
    const signed = isInflowSubType(tx.subExpenseType) ? total : -total;

    if (dayKey !== currentDayKey || !currentHeader) {
      currentDayKey = dayKey;
      currentHeader = {
        type: "header",
        key: `header-${dayKey}-${rows.length}`,
        label: formatFeedDateHeader(tx.updatedAt, now),
        count: 0,
        netAmount: 0,
      };
      rows.push(currentHeader);
    }

    currentHeader.count += 1;
    currentHeader.netAmount =
      Math.round((currentHeader.netAmount + signed) * 100) / 100;

    rows.push({
      type: "item",
      key: `tx-${tx.id}`,
      transaction: tx,
    });
  }

  return rows;
}

export function computeHomeFeedSummary(
  transactions: TransactionType[],
  wallets: WalletType[],
  hiddenWalletIds: ReadonlySet<number> | number[] = [],
): HomeFeedSummary {
  const hiddenSet =
    hiddenWalletIds instanceof Set
      ? hiddenWalletIds
      : new Set(hiddenWalletIds);
  const visibleWallets = wallets.filter((w) => !hiddenSet.has(w.id));

  const totalWalletBalance =
    Math.round(
      visibleWallets.reduce(
        (sum, w) => sum + (Number(w.currentBalance) || 0),
        0,
      ) * 100,
    ) / 100;

  let inflowTotal = 0;
  let outflowTotal = 0;
  let pendingCreditTotal = 0;
  let pendingCreditLendTotal = 0;
  let pendingCreditBorrowTotal = 0;
  let pendingCreditInterestTotal = 0;

  for (const tx of transactions) {
    const { totalAmount: total, interestAmount } =
      getTotalAmountWithExtraData(tx);
    const inflowPrincipal = isInflowSubType(tx.subExpenseType);
    if (inflowPrincipal) {
      inflowTotal += total;
    } else {
      outflowTotal += total;
    }

    if (tx.expenseType === "Credit") {
      const paid = Math.max(0, Number(tx.creditPayment) || 0);
      if (paid > 0) {
        // Credit repayments flow in the opposite direction of the principal
        if (inflowPrincipal) {
          outflowTotal += paid;
        } else {
          inflowTotal += paid;
        }
      }
      const remaining = Math.max(0, total - paid);
      pendingCreditTotal += remaining;
      if (remaining > 0 && interestAmount > 0) {
        pendingCreditInterestTotal += interestAmount;
      }
      if (tx.subExpenseType === "Lend") {
        pendingCreditLendTotal += remaining;
      } else if (tx.subExpenseType === "Borrow") {
        pendingCreditBorrowTotal += remaining;
      }
    }
  }

  return {
    totalWalletBalance,
    walletCount: visibleWallets.length,
    inflowTotal: Math.round(inflowTotal * 100) / 100,
    outflowTotal: Math.round(outflowTotal * 100) / 100,
    pendingCreditTotal: Math.round(pendingCreditTotal * 100) / 100,
    pendingCreditLendTotal: Math.round(pendingCreditLendTotal * 100) / 100,
    pendingCreditBorrowTotal: Math.round(pendingCreditBorrowTotal * 100) / 100,
    pendingCreditInterestTotal:
      Math.round(pendingCreditInterestTotal * 100) / 100,
  };
}
