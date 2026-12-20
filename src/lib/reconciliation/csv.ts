/** Bank statement CSV parsing. Pure functions, no server dependencies. */

export type ParsedRow = { line: number; date: Date; amount: number; reference: string | null; narration: string | null };
export type ParseResult = { rows: ParsedRow[]; skippedDebits: number; errors: { line: number; message: string }[]; fatal?: string };

export function parseCsvText(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') { if (src[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/** Accepts YYYY-MM-DD, DD/MM/YYYY (Nigerian order), DD-MM-YYYY and DD-Mon-YYYY. Returns midday Africa/Lagos. */
export function parseStatementDate(raw: string): Date | null {
  const s = raw.trim();
  let y: number, m: number, d: number;
  let mt = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (mt) { y = +mt[1]; m = +mt[2]; d = +mt[3]; }
  else if ((mt = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})/))) { d = +mt[1]; m = +mt[2]; y = +mt[3]; }
  else if ((mt = s.match(/^(\d{1,2})[ \-]([A-Za-z]{3,9})[ \-,]*(\d{4})/))) { d = +mt[1]; m = MONTHS[mt[2].slice(0, 3).toLowerCase()] ?? 0; y = +mt[3]; }
  else return null;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  const date = new Date(Date.UTC(y, m - 1, d, 11, 0, 0));
  return date.getUTCMonth() === m - 1 ? date : null;
}

export function parseAmount(raw: string | undefined): number | null {
  if (raw == null) return null;
  let s = raw.trim();
  if (!s) return null;
  const negative = /^\(.*\)$/.test(s) || s.startsWith("-");
  s = s.replace(/[^0-9.]/g, "");
  if (!s || s === ".") return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return Math.round((negative ? -n : n) * 100) / 100;
}

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");
const ALIASES = {
  date: ["date", "valuedate", "transactiondate", "transdate", "postingdate", "postdate", "trandate", "bookingdate"],
  narration: ["description", "narration", "details", "remarks", "transactiondetails", "particulars", "memo"],
  reference: ["reference", "ref", "referenceno", "referencenumber", "transactionreference", "transactionref", "txnref", "sessionid", "transactionid"],
  credit: ["credit", "credits", "creditamount", "deposit", "deposits", "moneyin", "amountcredited", "cr"],
  debit: ["debit", "debits", "debitamount", "withdrawal", "withdrawals", "moneyout", "amountdebited", "dr"],
  amount: ["amount", "transactionamount"],
  type: ["type", "drcr", "crdr", "transactiontype"],
};
const findCol = (headers: string[], names: string[]) => headers.findIndex((h) => names.includes(h));

export const MAX_ROWS = 5000;

export function parseStatement(text: string): ParseResult {
  const table = parseCsvText(text);
  if (table.length < 2) return { rows: [], skippedDebits: 0, errors: [], fatal: "The file has no data rows." };
  if (table.length - 1 > MAX_ROWS) return { rows: [], skippedDebits: 0, errors: [], fatal: `Too many rows (maximum ${MAX_ROWS}).` };

  const headers = table[0].map(norm);
  const col = Object.fromEntries(Object.entries(ALIASES).map(([k, v]) => [k, findCol(headers, v)])) as Record<keyof typeof ALIASES, number>;
  if (col.date < 0) return { rows: [], skippedDebits: 0, errors: [], fatal: "Could not find a date column (expected Date, Value Date or Transaction Date)." };
  if (col.credit < 0 && col.amount < 0) return { rows: [], skippedDebits: 0, errors: [], fatal: "Could not find a Credit or Amount column." };

  const rows: ParsedRow[] = [];
  const errors: { line: number; message: string }[] = [];
  let skippedDebits = 0;

  for (let i = 1; i < table.length; i++) {
    const r = table[i];
    const line = i + 1;
    const date = parseStatementDate(r[col.date] ?? "");
    if (!date) { errors.push({ line, message: "Unreadable date" }); continue; }

    let amount: number | null = null;
    if (col.credit >= 0) {
      const credit = parseAmount(r[col.credit]);
      const debit = col.debit >= 0 ? parseAmount(r[col.debit]) : null;
      if (credit && credit > 0) amount = credit;
      else if (debit && debit > 0) { skippedDebits++; continue; }
    } else {
      const a = parseAmount(r[col.amount]);
      const kind = col.type >= 0 ? (r[col.type] ?? "").trim().toUpperCase() : "";
      if (a == null) amount = null;
      else if (a < 0 || kind.startsWith("D")) { skippedDebits++; continue; }
      else amount = a;
    }
    if (amount == null || amount <= 0) { errors.push({ line, message: "No credit amount" }); continue; }
    if (amount > 999_999_999_999.99) { errors.push({ line, message: "Amount too large" }); continue; }

    const reference = col.reference >= 0 ? (r[col.reference] ?? "").trim().slice(0, 60) : "";
    const narration = col.narration >= 0 ? (r[col.narration] ?? "").trim().slice(0, 200) : "";
    rows.push({ line, date, amount, reference: reference || null, narration: narration || null });
  }
  return { rows, skippedDebits, errors };
}
