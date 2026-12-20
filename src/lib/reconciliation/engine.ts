/** Matching engine. Pure functions so it can be unit-tested without a database. */

export type LedgerEntry = { id: string; reference: string; amount: number; date: Date; party: string | null };
export type StatementRow = { id: string; reference: string | null; amount: number; date: Date; narration: string | null; payer: string | null };
export type MatchKind = "MATCHED" | "PARTIALLY_MATCHED" | "PENDING_REVIEW";
export type Suggestion = {
  transactionId: string; recordId: string; confidence: number; kind: MatchKind; matchedAmount: number; reasons: string[]; auto: boolean;
};

export const MIN_CONFIDENCE = 35;
const DAY = 864e5;

const norm = (s: string | null | undefined) => (s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export const dayDiff = (a: Date, b: Date) => Math.round(Math.abs(a.getTime() - b.getTime()) / DAY);

/** 1 = same reference, 0.6 = one contains the other (or appears in the narration), 0 = no link. */
export function referenceScore(ledgerRef: string, row: StatementRow): number {
  const a = norm(ledgerRef);
  const b = norm(row.reference);
  if (a && b && a === b) return 1;
  if (a.length >= 6 && ((b.length >= 6 && (a.includes(b) || b.includes(a))) || norm(row.narration).includes(a))) return 0.6;
  return 0;
}

export function nameScore(party: string | null, text: string | null): number {
  if (!party || !text) return 0;
  const hay = text.toUpperCase();
  const tokens = party.toUpperCase().split(/[^A-Z]+/).filter((t) => t.length >= 3);
  if (tokens.length === 0) return 0;
  return tokens.filter((t) => hay.includes(t)).length / tokens.length;
}

/** Scores one ledger entry against one statement row. Returns null when they cannot plausibly be the same payment. */
export function scorePair(t: LedgerEntry, r: StatementRow, opts: { lenient?: boolean } = {}): Suggestion | null {
  const ref = referenceScore(t.reference, r);
  const days = dayDiff(t.date, r.date);
  const diff = r.amount - t.amount;
  const exact = Math.abs(diff) < 0.005;
  const close = !exact && Math.abs(diff) / Math.max(t.amount, r.amount) <= 0.2;

  if (!opts.lenient) {
    if (ref === 0 && !exact) return null;
    if (ref === 0 && days > 14) return null;
  } else if (ref === 0 && !exact && !close) return null;

  const reasons: string[] = [];
  let score = 0;
  if (ref === 1) { score += 50; reasons.push("Reference matches"); }
  else if (ref > 0) { score += 30; reasons.push("Reference partly matches"); }
  if (exact) { score += 30; reasons.push("Amount matches exactly"); }
  else if (ref > 0 && close) { score += 12; reasons.push(`Amount differs by ${Math.abs(diff).toFixed(2)}`); }
  if (days === 0) { score += 10; reasons.push("Same day"); }
  else if (days <= 1) { score += 8; reasons.push("Within 1 day"); }
  else if (days <= 3) { score += 5; reasons.push(`${days} days apart`); }
  else if (days <= 7) { score += 2; reasons.push(`${days} days apart`); }
  const nm = Math.max(nameScore(t.party, r.narration), nameScore(t.party, r.payer));
  if (nm > 0) { score += Math.round(nm * 10); reasons.push("Payer name found in narration"); }

  const confidence = Math.min(100, Math.round(score));
  const auto = ref === 1 && exact && days <= 2;
  let kind: MatchKind = "PENDING_REVIEW";
  if (auto) kind = "MATCHED";
  else if (ref > 0 && !exact && diff < 0 && close) kind = "PARTIALLY_MATCHED";
  if (!exact && diff > 0) reasons.push("Statement amount is higher than the recorded amount");
  if (!auto && ref === 0) reasons.push("Reference does not match, needs human review");

  return { transactionId: t.id, recordId: r.id, confidence, kind, matchedAmount: Math.min(r.amount, t.amount), reasons, auto };
}

/** One-to-one assignment, best matches first. `rejected` holds "recordId|transactionId" pairs a human already refused. */
export function assignMatches(records: StatementRow[], ledger: LedgerEntry[], rejected: Set<string> = new Set()) {
  const pairs: (Suggestion & { days: number })[] = [];
  for (const r of records) {
    for (const t of ledger) {
      if (rejected.has(`${r.id}|${t.id}`)) continue;
      const s = scorePair(t, r);
      if (s && s.confidence >= MIN_CONFIDENCE) pairs.push({ ...s, days: dayDiff(t.date, r.date) });
    }
  }
  pairs.sort((a, b) => b.confidence - a.confidence || a.days - b.days);
  const usedR = new Set<string>();
  const usedT = new Set<string>();
  const matches: Suggestion[] = [];
  for (const p of pairs) {
    if (usedR.has(p.recordId) || usedT.has(p.transactionId)) continue;
    usedR.add(p.recordId); usedT.add(p.transactionId);
    matches.push(p);
  }
  return {
    matches,
    unmatchedRecordIds: records.filter((r) => !usedR.has(r.id)).map((r) => r.id),
    unmatchedLedgerIds: ledger.filter((t) => !usedT.has(t.id)).map((t) => t.id),
  };
}

/** Possible matches for one unmatched statement row, shown to a person for manual reconciliation. */
export function suggestFor(row: StatementRow, ledger: LedgerEntry[], limit = 5) {
  return ledger
    .map((t) => scorePair(t, row, { lenient: true }))
    .filter((s): s is Suggestion => !!s && dayDiff(ledger.find((l) => l.id === s.transactionId)!.date, row.date) <= 30)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, limit);
}

/** Ledger entries that look like the same payment recorded twice (same amount, day and payer). */
export function findLedgerDuplicates(ledger: LedgerEntry[]): Set<string> {
  const groups = new Map<string, LedgerEntry[]>();
  for (const t of ledger) {
    const key = `${t.amount.toFixed(2)}|${t.date.toISOString().slice(0, 10)}|${norm(t.party)}`;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  const dupes = new Set<string>();
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    g.sort((a, b) => a.date.getTime() - b.date.getTime() || a.id.localeCompare(b.id));
    g.slice(1).forEach((t) => dupes.add(t.id));
  }
  return dupes;
}
