import { ParsedPdfResult, PDFParsedData, PDFParsedItem } from "../types";
import { BrandInvoiceParser } from "./types";
import { parseInvoiceDateToTimestamp } from "../dateUtils";
import { cleanItemName, parseCurrencyValue } from "../textUtils";

export const zeptoParser: BrandInvoiceParser = {
  brand: "Zepto",

  canParse(_rawResult: ParsedPdfResult, fullText: string): boolean {
    const lower = fullText.toLowerCase();
    return (
      lower.includes("zepto") ||
      lower.includes("zeptonow") ||
      lower.includes("commodum groceries") ||
      lower.includes("kiranakart") ||
      /\bOrder\s*No\.?\s*:\s*[A-Z0-9]+\b/i.test(fullText) && lower.includes("tax invoice/bill of supply")
    );
  },

  parse(rawResult: ParsedPdfResult, fullText: string): PDFParsedData {
    // 1. Invoice Number
    const invMatch = fullText.match(/Invoice\s*No\.?\s*:\s*([A-Z0-9]+)/i);
    const invoiceNumber = invMatch ? invMatch[1].trim() : "";

    // 2. Invoice Date
    const dateMatch =
      fullText.match(/Date\s*:\s*(\d{2}-\d{2}-\d{4})/i) ||
      fullText.match(/(\d{2}-\d{2}-\d{4})/);
    const invoiceDate = parseInvoiceDateToTimestamp(
      dateMatch ? dateMatch[1] : undefined,
    );

    // 3. Amounts
    let totalAmount = 0;
    let finalTotalAmount = 0;

    const itemTotalMatch = fullText.match(
      /Item\s*Total\s*[:\s]*([\d,.]+)/i,
    );
    if (itemTotalMatch) {
      totalAmount = parseCurrencyValue(itemTotalMatch[1]);
    }

    const invoiceValueMatch = fullText.match(
      /Invoice\s*Value\s*[:\s]*([\d,.]+)/i,
    );
    if (invoiceValueMatch) {
      finalTotalAmount = parseCurrencyValue(invoiceValueMatch[1]);
    }

    // 4. Line Items
    const items: PDFParsedItem[] = [];

    if (rawResult.tables && rawResult.tables.length > 0) {
      for (const table of rawResult.tables) {
        let descIdx = -1;
        let qtyIdx = -1;
        let totalIdx = -1;

        table.headers.forEach((h, idx) => {
          const lh = h.toLowerCase();
          if (
            lh.includes("item") ||
            lh.includes("description")
          ) {
            descIdx = idx;
          } else if (lh === "qty" || lh.includes("quantity")) {
            qtyIdx = idx;
          } else if (
            lh.includes("total") ||
            lh.includes("amt")
          ) {
            totalIdx = idx;
          }
        });

        // Zepto standard table layout:
        // Col 0: SR No, Col 1: Item & Description, Col 2: Unit MRP, Col 3: HSN, Col 4: Qty, ..., Last Col: Total Amt.
        if (descIdx === -1 && table.colCount >= 5) descIdx = 1;
        if (qtyIdx === -1 && table.colCount >= 5) qtyIdx = 4;
        if (totalIdx === -1 && table.colCount >= 5)
          totalIdx = table.colCount - 1;

        if (descIdx !== -1 && totalIdx !== -1) {
          for (const row of table.rows) {
            const rawName = row[descIdx] || "";
            const rawQty = qtyIdx !== -1 ? row[qtyIdx] : "1";
            const rawVal = row[totalIdx] || "";

            const itemName = cleanItemName(rawName);
            const value = parseCurrencyValue(rawVal);
            const qtyMatch = (rawQty || "").match(/\d+/);
            const Quantity = qtyMatch ? qtyMatch[0] : "1";

            const lowerName = itemName.toLowerCase();
            if (
              itemName &&
              /[a-z]/i.test(itemName) &&
              value > 0 &&
              !lowerName.includes("item total") &&
              !lowerName.includes("invoice value") &&
              !lowerName.includes("order delivered from") &&
              !lowerName.includes("whether gst is payable")
            ) {
              items.push({
                itemName,
                Quantity,
                value,
              });
            }
          }
        }
      }
    }

    const itemsSumFromTable =
      Math.round(items.reduce((sum, it) => sum + it.value, 0) * 100) / 100;

    // Text parsing fallback when table parsing found nothing or missed items
    if (
      items.length === 0 ||
      (totalAmount > 0 && Math.abs(itemsSumFromTable - totalAmount) > 1)
    ) {
      const textItems = extractZeptoItemsFromText(fullText);
      const textSum =
        Math.round(textItems.reduce((sum, it) => sum + it.value, 0) * 100) /
        100;
      if (
        textItems.length > 0 &&
        (items.length === 0 ||
          (totalAmount > 0 &&
            Math.abs(textSum - totalAmount) <
              Math.abs(itemsSumFromTable - totalAmount)))
      ) {
        items.length = 0;
        items.push(...textItems);
      }
    }

    const itemsSum =
      Math.round(items.reduce((sum, it) => sum + it.value, 0) * 100) / 100;
    if (totalAmount === 0) {
      totalAmount = itemsSum;
    }
    if (finalTotalAmount === 0) {
      finalTotalAmount = totalAmount || itemsSum;
    }

    return {
      invoiceFrom: "Zepto",
      invoiceNumber,
      invoiceDate,
      totalAmount,
      finalTotalAmount,
      items,
    };
  },
};

const ZEPTO_ROW_RE =
  /^\s*(\d{1,3})\s+(?:([A-Za-z][^\n]*?)\s+)?([\d,]+\.\d{2})\s+(\d{6,8})\s+(\d+(?:\.\d+)?)\s+[\d,]+\.\d{2}\s+[\d.]+%\s+[\d,]+\.\d{2}\s+[\d.]+%\s+[\d.]+%\s+[\d,]+\.\d{2}\s+[\d,]+\.\d{2}\s+[\d,]+\.\d{2}\s+([\d,]+\.\d{2})\s*$/;

const ZEPTO_HEADER_LINE_RE =
  /^(?:S\/UT|SR\s+Item\s*&.*|HSN\s+Qty\s+Disc\..*|No\s+Description\s+MRP\/RSP.*|Amt\.)$/i;

const ZEPTO_SUMMARY_LINE_RE =
  /^(?:Item\s+Total|Invoice\s+Value|Whether\s+GST|[\d,]+\.\d{2}\s+[\d,]+\.\d{2}\s+[\d,]+\.\d{2}\s+[\d,]+\.\d{2}\s+[\d,]+\.\d{2})/i;

function isZeptoContinuationLine(line: string, prevAfterLine?: string): boolean {
  if (/^(?:pack\b|pcs?\b|g\b|kg\b|ml\b|l\b|\(|-|&|\d+\s*(?:g|kg|ml|l|pack|pcs?)\b)/i.test(line)) {
    return true;
  }
  if (/^[a-z]/.test(line)) {
    return true;
  }
  if (/\b\d+\s*(?:pc|pcs|pack|g|kg|ml|l)\s*$/i.test(line)) {
    return true;
  }
  if (prevAfterLine && /\([^)]*$/.test(prevAfterLine)) {
    return true;
  }
  return false;
}

function cleanZeptoDescFragment(line: string): string {
  return line
    .replace(/\s*\+\s*\d+\.\d{2}\s*$/, "")
    .replace(/\s*\d+\.\d{2}%\s*$/, "")
    .trim();
}

function extractZeptoItemsFromText(fullText: string): PDFParsedItem[] {
  const lines = fullText.split(/\r?\n/);

  interface ZeptoRowMatch {
    lineIdx: number;
    inlineName: string;
    qty: string;
    value: number;
  }

  const rowMatches: ZeptoRowMatch[] = [];
  let startIdx = 0;
  let endIdx = lines.length;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (
      startIdx === 0 &&
      (/No\s+Description\s+MRP\/RSP/i.test(trimmed) ||
        /Item\s*&\s*Description/i.test(trimmed))
    ) {
      startIdx = i + 1;
      // Skip optional trailing "Amt." header line
      if (i + 1 < lines.length && /^Amt\.$/i.test(lines[i + 1].trim())) {
        startIdx = i + 2;
      }
      continue;
    }

    const m = trimmed.match(ZEPTO_ROW_RE);
    if (m) {
      rowMatches.push({
        lineIdx: i,
        inlineName: (m[2] || "").trim(),
        qty: m[5],
        value: parseCurrencyValue(m[6]),
      });
    } else if (rowMatches.length > 0 && ZEPTO_SUMMARY_LINE_RE.test(trimmed)) {
      endIdx = i;
      break;
    }
  }

  if (rowMatches.length === 0) return [];

  const beforeLines: string[][] = rowMatches.map(() => []);
  const afterLines: string[][] = rowMatches.map(() => []);

  // Lines before first item
  for (let l = startIdx; l < rowMatches[0].lineIdx; l++) {
    const t = lines[l].trim();
    if (!t || ZEPTO_HEADER_LINE_RE.test(t) || /^\d+\.\d{2}%$/.test(t)) continue;
    const cleaned = cleanZeptoDescFragment(t);
    if (cleaned) beforeLines[0].push(cleaned);
  }

  // Lines between consecutive items
  for (let idx = 0; idx < rowMatches.length - 1; idx++) {
    const from = rowMatches[idx].lineIdx + 1;
    const to = rowMatches[idx + 1].lineIdx;
    let seenPlusCess = false;
    let switchedToNext = false;

    for (let l = from; l < to; l++) {
      const t = lines[l].trim();
      if (!t || ZEPTO_HEADER_LINE_RE.test(t)) {
        if (ZEPTO_HEADER_LINE_RE.test(t)) switchedToNext = true;
        continue;
      }

      if (!seenPlusCess && /\+\s*\d+\.\d{2}\s*$/.test(t)) {
        seenPlusCess = true;
        const cleaned = cleanZeptoDescFragment(t);
        if (cleaned) afterLines[idx].push(cleaned);
        continue;
      }

      if (/\d+\.\d{2}%\s*$/.test(t)) {
        switchedToNext = true;
        const cleaned = cleanZeptoDescFragment(t);
        if (cleaned) beforeLines[idx + 1].push(cleaned);
        continue;
      }

      const cleaned = cleanZeptoDescFragment(t);
      if (!cleaned) continue;

      if (!switchedToNext) {
        const prevAfter = afterLines[idx][afterLines[idx].length - 1];
        if (!seenPlusCess || isZeptoContinuationLine(cleaned, prevAfter)) {
          afterLines[idx].push(cleaned);
          continue;
        }
        switchedToNext = true;
      }

      beforeLines[idx + 1].push(cleaned);
    }
  }

  // Lines after last item
  const lastIdx = rowMatches.length - 1;
  for (let l = rowMatches[lastIdx].lineIdx + 1; l < endIdx; l++) {
    const t = lines[l].trim();
    if (!t || ZEPTO_HEADER_LINE_RE.test(t) || /^\+\s*\d+\.\d{2}$/.test(t)) {
      continue;
    }
    const cleaned = cleanZeptoDescFragment(t);
    if (cleaned) afterLines[lastIdx].push(cleaned);
  }

  const items: PDFParsedItem[] = [];
  for (let idx = 0; idx < rowMatches.length; idx++) {
    const parts = [
      ...beforeLines[idx],
      rowMatches[idx].inlineName,
      ...afterLines[idx],
    ].filter(Boolean);
    const itemName = cleanItemName(parts.join(" "));
    if (itemName && rowMatches[idx].value > 0) {
      items.push({
        itemName,
        Quantity: rowMatches[idx].qty || "1",
        value: rowMatches[idx].value,
      });
    }
  }

  return items;
}
