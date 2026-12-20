import { readFileSync } from "node:fs";
import { parseStatement } from "../src/lib/reconciliation/csv";
import { assignMatches, findLedgerDuplicates, type LedgerEntry, type StatementRow } from "../src/lib/reconciliation/engine";

const d = (s: string) => { const [dd, mm, yy] = s.split("/").map(Number); return new Date(Date.UTC(yy, mm - 1, dd, 11)); };
const ledger: LedgerEntry[] = [
  { id: "t1", reference: "NIP/20261128/408841", amount: 4450, date: d("28/11/2026"), party: null },
  { id: "t2", reference: "POS-RRN612000014672", amount: 67900, date: d("02/12/2026"), party: "Uchenna Ibe" },
  { id: "t3", reference: "POS-RRN612000008646", amount: 15400, date: d("05/12/2026"), party: null },
  { id: "t4", reference: "POS-RRN612000005895", amount: 4050, date: d("07/12/2026"), party: null },
  { id: "t5", reference: "POS-RRN612000018602", amount: 17800, date: d("10/12/2026"), party: null },
  { id: "t6", reference: "USSD-GTB-881850", amount: 44050, date: d("10/12/2026"), party: "Emeka Ugwu" },
  { id: "t7", reference: "PSTK-20261210-23", amount: 5400, date: d("10/12/2026"), party: null },
  { id: "t8", reference: "USSD-GTB-884366", amount: 42400, date: d("10/12/2026"), party: null },
  { id: "t9", reference: "PSTK-20261211-38", amount: 3000, date: d("11/12/2026"), party: "Chinedu Okeke" },
];
const parsed = parseStatement(readFileSync("public/sample-bank-statement.csv", "utf8"));
console.log("rows", parsed.rows.length, "skipped debits", parsed.skippedDebits, "errors", parsed.errors.length);
const records: StatementRow[] = parsed.rows.map((r, i) => ({ id: `r${i + 1}`, reference: r.reference, amount: r.amount, date: r.date, narration: r.narration, payer: null }));
const res = assignMatches(records, ledger);
for (const m of res.matches) console.log(m.recordId, "->", m.transactionId, m.kind, m.confidence, m.auto ? "AUTO" : "REVIEW", "|", m.reasons.join("; "));
console.log("unmatched statement rows:", res.unmatchedRecordIds.join(","), " unmatched ledger:", res.unmatchedLedgerIds.join(","));
console.log("ledger dupes:", [...findLedgerDuplicates([...ledger, { ...ledger[2], id: "t3b", reference: "X" }])].join(","));
