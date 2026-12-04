import { Expense, SubExpenseType } from "@/constants/expense";
import { TransactionType } from "@/db";
import { getTotalAmount } from "./getTotalAmount";
import { isInflowSubType } from "./homeFeedUtils";

export const STATS_TIME_PERIODS = [
  "Today",
  "This Week",
  "This Month",
  "This Year",
  "All Time",
] as const;

export type StatsTimePeriod = (typeof STATS_TIME_PERIODS)[number];

export interface SubTypeStat {
  subExpenseType: SubExpenseType;
  count: number;
  amount: number;
  amountSharePct: number;
  countSharePct: number;
}

export interface CashflowBucket {
  label: string;
  inflow: number;
  outflow: number;
}

export interface TagStat {
  tag: string;
  count: number;
  amount: number;
  sharePct: number;
}

export interface PartyStat {
  name: string;
  count: number;
  amount: number;
  sharePct: number;
}

export interface CreditHealthSummary {
  receivablePending: number;
  payablePending: number;
  openCount: number;
  settledCount: number;
}

export interface PeriodStats {
  inflowTotal: number;
  outflowTotal: number;
  netTotal: number;
  txCount: number;
  avgTxAmount: number;
  creditHealth: CreditHealthSummary;
  subTypeBreakdown: SubTypeStat[];
  cashflowSeries: CashflowBucket[];
  topTags: TagStat[];
  topOutflowParties: PartyStat[];
  topInflowParties: PartyStat[];
}

export function getPeriodStartDate(
  period: StatsTimePeriod,
  now: Date = new Date(),
): Date | undefined {
  const base = new Date(now);
  base.setHours(0, 0, 0, 0);

  switch (period) {
    case "Today":
      return base;
    case "This Week": {
      const day = base.getDay();
      const diff = base.getDate() - day + (day === 0 ? -6 : 1);
      return new Date(base.setDate(diff));
    }
    case "This Month":
      return new Date(base.getFullYear(), base.getMonth(), 1);
    case "This Year":
      return new Date(base.getFullYear(), 0, 1);
    case "All Time":
      return undefined;
  }
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function toDate(value: Date | number | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function buildCashflowBuckets(
  transactions: TransactionType[],
  period: StatsTimePeriod,
  now: Date,
): CashflowBucket[] {
  const addFlow = (
    bucket: CashflowBucket,
    tx: TransactionType,
    total: number,
  ) => {
    const inflowPrincipal = isInflowSubType(tx.subExpenseType);
    if (inflowPrincipal) {
      bucket.inflow += total;
    } else {
      bucket.outflow += total;
    }
    if (tx.expenseType === "Credit") {
      const paid = Math.max(0, Number(tx.creditPayment) || 0);
      if (paid > 0) {
        if (inflowPrincipal) {
          bucket.outflow += paid;
        } else {
          bucket.inflow += paid;
        }
      }
    }
  };

  if (period === "Today") {
    const labels = ["00h", "04h", "08h", "12h", "16h", "20h"];
    const buckets: CashflowBucket[] = labels.map((label) => ({
      label,
      inflow: 0,
      outflow: 0,
    }));
    for (const tx of transactions) {
      const d = toDate(tx.updatedAt);
      const idx = Math.min(5, Math.max(0, Math.floor(d.getHours() / 4)));
      addFlow(buckets[idx], tx, getTotalAmount(tx));
    }
    return buckets.map((b) => ({
      ...b,
      inflow: roundMoney(b.inflow),
      outflow: roundMoney(b.outflow),
    }));
  }

  if (period === "This Week") {
    const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const buckets: CashflowBucket[] = labels.map((label) => ({
      label,
      inflow: 0,
      outflow: 0,
    }));
    for (const tx of transactions) {
      const d = toDate(tx.updatedAt);
      const day = d.getDay();
      const idx = day === 0 ? 6 : day - 1;
      addFlow(buckets[idx], tx, getTotalAmount(tx));
    }
    return buckets.map((b) => ({
      ...b,
      inflow: roundMoney(b.inflow),
      outflow: roundMoney(b.outflow),
    }));
  }

  if (period === "This Month") {
    const labels = ["W1", "W2", "W3", "W4", "W5"];
    const buckets: CashflowBucket[] = labels.map((label) => ({
      label,
      inflow: 0,
      outflow: 0,
    }));
    for (const tx of transactions) {
      const d = toDate(tx.updatedAt);
      const idx = Math.min(4, Math.floor((d.getDate() - 1) / 7));
      addFlow(buckets[idx], tx, getTotalAmount(tx));
    }
    return buckets.map((b) => ({
      ...b,
      inflow: roundMoney(b.inflow),
      outflow: roundMoney(b.outflow),
    }));
  }

  if (period === "This Year") {
    const monthNames = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const currentMonth = now.getMonth();
    const buckets: CashflowBucket[] = monthNames
      .slice(0, currentMonth + 1)
      .map((label) => ({ label, inflow: 0, outflow: 0 }));

    for (const tx of transactions) {
      const d = toDate(tx.updatedAt);
      const m = d.getMonth();
      if (m >= 0 && m < buckets.length) {
        addFlow(buckets[m], tx, getTotalAmount(tx));
      }
    }
    return buckets.map((b) => ({
      ...b,
      inflow: roundMoney(b.inflow),
      outflow: roundMoney(b.outflow),
    }));
  }

  // All Time: group by YYYY-MM and show up to last 6 active months chronologically
  const monthMap = new Map<string, CashflowBucket & { sortKey: number }>();
  for (const tx of transactions) {
    const d = toDate(tx.updatedAt);
    if (Number.isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    let entry = monthMap.get(key);
    if (!entry) {
      entry = {
        sortKey: d.getFullYear() * 100 + d.getMonth(),
        label: d.toLocaleDateString("en-IN", {
          month: "short",
          year: "2-digit",
        }),
        inflow: 0,
        outflow: 0,
      };
      monthMap.set(key, entry);
    }
    addFlow(entry, tx, getTotalAmount(tx));
  }

  return Array.from(monthMap.values())
    .sort((a, b) => a.sortKey - b.sortKey)
    .slice(-6)
    .map(({ label, inflow, outflow }) => ({
      label,
      inflow: roundMoney(inflow),
      outflow: roundMoney(outflow),
    }));
}

function buildTopParties(
  partyMap: Map<string, { count: number; amount: number }>,
  limit: number = 5,
): PartyStat[] {
  const entries = Array.from(partyMap.entries()).map(([name, val]) => ({
    name,
    count: val.count,
    amount: roundMoney(val.amount),
  }));
  entries.sort((a, b) => b.amount - a.amount);
  const top = entries.slice(0, limit);
  const maxAmount = top[0]?.amount ?? 0;

  return top.map((e) => ({
    ...e,
    sharePct: maxAmount > 0 ? Math.round((e.amount / maxAmount) * 100) : 0,
  }));
}

export function computePeriodStats(
  transactions: TransactionType[],
  period: StatsTimePeriod,
  now: Date = new Date(),
): PeriodStats {
  let inflowTotal = 0;
  let outflowTotal = 0;
  let totalGrossVolume = 0;

  const creditHealth: CreditHealthSummary = {
    receivablePending: 0,
    payablePending: 0,
    openCount: 0,
    settledCount: 0,
  };

  const subTypeTotals = new Map<
    SubExpenseType,
    { count: number; amount: number }
  >();
  for (const st of Expense.SubExpenseArr) {
    subTypeTotals.set(st, { count: 0, amount: 0 });
  }

  const tagMap = new Map<string, { count: number; amount: number }>();
  const outflowPartyMap = new Map<string, { count: number; amount: number }>();
  const inflowPartyMap = new Map<string, { count: number; amount: number }>();

  for (const tx of transactions) {
    const total = getTotalAmount(tx);
    totalGrossVolume += total;
    const inflowPrincipal = isInflowSubType(tx.subExpenseType);

    if (inflowPrincipal) {
      inflowTotal += total;
    } else {
      outflowTotal += total;
    }

    if (tx.expenseType === "Credit") {
      const paid = Math.max(0, Number(tx.creditPayment) || 0);
      const remaining = Math.max(0, total - paid);
      if (paid > 0) {
        if (inflowPrincipal) {
          outflowTotal += paid;
        } else {
          inflowTotal += paid;
        }
      }
      if (remaining > 0) {
        creditHealth.openCount += 1;
        if (tx.subExpenseType === "Lend" || !inflowPrincipal) {
          creditHealth.receivablePending += remaining;
        } else {
          creditHealth.payablePending += remaining;
        }
      } else {
        creditHealth.settledCount += 1;
      }
    }

    const stEntry = subTypeTotals.get(tx.subExpenseType) ?? {
      count: 0,
      amount: 0,
    };
    stEntry.count += 1;
    stEntry.amount += total;
    subTypeTotals.set(tx.subExpenseType, stEntry);

    if (Array.isArray(tx.tags)) {
      for (const rawTag of tx.tags) {
        const tag = rawTag.trim();
        if (!tag) continue;
        const existing = tagMap.get(tag) ?? { count: 0, amount: 0 };
        existing.count += 1;
        existing.amount += total;
        tagMap.set(tag, existing);
      }
    }

    const partyName = (tx.toFrom || "Unknown").trim() || "Unknown";
    const targetPartyMap = inflowPrincipal ? inflowPartyMap : outflowPartyMap;
    const partyEntry = targetPartyMap.get(partyName) ?? {
      count: 0,
      amount: 0,
    };
    partyEntry.count += 1;
    partyEntry.amount += total;
    targetPartyMap.set(partyName, partyEntry);
  }

  const txCount = transactions.length;
  const subTypeBreakdown: SubTypeStat[] = Expense.SubExpenseArr.map((st) => {
    const entry = subTypeTotals.get(st) ?? { count: 0, amount: 0 };
    return {
      subExpenseType: st,
      count: entry.count,
      amount: roundMoney(entry.amount),
      amountSharePct:
        totalGrossVolume > 0
          ? Math.round((entry.amount / totalGrossVolume) * 100)
          : 0,
      countSharePct:
        txCount > 0 ? Math.round((entry.count / txCount) * 100) : 0,
    };
  });

  const allTagEntries = Array.from(tagMap.entries())
    .map(([tag, val]) => ({
      tag,
      count: val.count,
      amount: roundMoney(val.amount),
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6);
  const maxTagAmount = allTagEntries[0]?.amount ?? 0;
  const topTags: TagStat[] = allTagEntries.map((t) => ({
    ...t,
    sharePct: maxTagAmount > 0 ? Math.round((t.amount / maxTagAmount) * 100) : 0,
  }));

  return {
    inflowTotal: roundMoney(inflowTotal),
    outflowTotal: roundMoney(outflowTotal),
    netTotal: roundMoney(inflowTotal - outflowTotal),
    txCount,
    avgTxAmount: txCount > 0 ? roundMoney(totalGrossVolume / txCount) : 0,
    creditHealth: {
      receivablePending: roundMoney(creditHealth.receivablePending),
      payablePending: roundMoney(creditHealth.payablePending),
      openCount: creditHealth.openCount,
      settledCount: creditHealth.settledCount,
    },
    subTypeBreakdown,
    cashflowSeries: buildCashflowBuckets(transactions, period, now),
    topTags,
    topOutflowParties: buildTopParties(outflowPartyMap, 5),
    topInflowParties: buildTopParties(inflowPartyMap, 5),
  };
}
