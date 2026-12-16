import type { CreateTransactionInput } from "@/db/transactions";
import type { ExpenseType, SubExpenseType } from "@/constants/expense";

export interface ImportedSettings {
  grokApiKey?: string;
  parseMode?: string;
  sendTxSmsContacts?: string;
  sendTxSmsContactsEnabled?: string;
  tags?: string | string[];
}

export interface ParsedImportPayload {
  transactions: Array<CreateTransactionInput & { id?: number }>;
  settings: ImportedSettings;
}

function parseSafeDate(value: unknown, fallback: Date): Date {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? fallback : value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    // Handle unix seconds vs milliseconds
    const ms = value < 1e12 ? value * 1000 : value;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? fallback : d;
  }
  if (typeof value === "string" && value.trim()) {
    const trimmed = value.trim();
    const asNum = Number(trimmed);
    if (!Number.isNaN(asNum) && Number.isFinite(asNum)) {
      const ms = asNum < 1e12 ? asNum * 1000 : asNum;
      const d = new Date(ms);
      if (!Number.isNaN(d.getTime())) return d;
    }
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? fallback : d;
  }
  return fallback;
}

function parseJsonField<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value as T;
}

function normalizeTransaction(
  raw: Record<string, unknown>,
): CreateTransactionInput & { id?: number } {
  const now = new Date();
  const rawAmount = parseJsonField<Array<{ title?: unknown; amount?: unknown }>>(
    raw.amount ?? raw.amountArr,
    [],
  );
  const amount = Array.isArray(rawAmount)
    ? rawAmount.map((item) => ({
        title: String(item?.title ?? "Item"),
        amount: Number(item?.amount) || 0,
      }))
    : [];

  const expenseType = (raw.expenseType || "Simple Expense") as ExpenseType;
  const subExpenseType = (raw.subExpenseType || "Send") as SubExpenseType;
  const createdAt = parseSafeDate(raw.createdAt, now);
  const updatedAt = parseSafeDate(raw.updatedAt, createdAt);

  return {
    expenseType,
    subExpenseType,
    amount,
    toFrom: String(raw.toFrom ?? "Unknown"),
    toFromPhoneNumber:
      raw.toFromPhoneNumber != null ? String(raw.toFromPhoneNumber) : null,
    note: raw.note != null ? String(raw.note) : null,
    noteImages: parseJsonField<string[] | null>(
      raw.noteImages ?? raw.note_images,
      null,
    ),
    tags: parseJsonField<string[] | null>(raw.tags, null),
    interestType: (raw.interestType as any) ?? "None",
    interestRate: Number(raw.interestRate) || 0,
    interestTime: Number(raw.interestTime) || 0,
    compoundingFrequency: (raw.compoundingFrequency as any) ?? "Yearly",
    creditPayment: Number(raw.creditPayment) || 0,
    creditPayments: parseJsonField<any>(
      raw.creditPayments ?? raw.credit_payments,
      null,
    ),
    location: parseJsonField<any>(raw.location, null),
    walletAllocations: parseJsonField<any>(
      raw.walletAllocations ?? raw.wallet_allocations,
      null,
    ),
    createdAt,
    updatedAt,
  };
}

export function parseImportPayload(rawContent: string): ParsedImportPayload {
  const parsed = JSON.parse(rawContent);

  if (Array.isArray(parsed)) {
    return {
      transactions: parsed
        .filter((item): item is Record<string, unknown> =>
          Boolean(item && typeof item === "object"),
        )
        .map(normalizeTransaction),
      settings: {},
    };
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid backup file format");
  }

  const obj = parsed as Record<string, unknown>;
  const rawTxList = Array.isArray(obj.transactions) ? obj.transactions : [];

  return {
    transactions: rawTxList
      .filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === "object"),
      )
      .map(normalizeTransaction),
    settings: {
      grokApiKey:
        typeof obj.grokApiKey === "string" ? obj.grokApiKey : undefined,
      parseMode: typeof obj.parseMode === "string" ? obj.parseMode : undefined,
      sendTxSmsContacts:
        typeof obj.sendTxSmsContacts === "string"
          ? obj.sendTxSmsContacts
          : undefined,
      sendTxSmsContactsEnabled:
        typeof obj.sendTxSmsContactsEnabled === "string"
          ? obj.sendTxSmsContactsEnabled
          : undefined,
      tags:
        typeof obj.tags === "string" || Array.isArray(obj.tags)
          ? (obj.tags as string | string[])
          : undefined,
    },
  };
}
