import { describe, it, expect } from "vitest";
import { assignMatches, findLedgerDuplicates, scorePair, suggestFor, type LedgerEntry, type StatementRow } from "@/lib/reconciliation/engine";

const day = (s: string) => new Date(`${s}T11:00:00Z`);
const tx = (id: string, reference: string, amount: number, date: string, party: string | null = null): LedgerEntry => ({ id, reference, amount, date: day(date), party });
const row = (id: string, reference: string | null, amount: number, date: string, narration: string | null = null): StatementRow => ({ id, reference, amount, date: day(date), narration, payer: null });

describe("scorePair", () => {
  it("auto-matches when reference, amount and date all agree", () => {
    const s = scorePair(tx("t", "NIP/001", 5000, "2026-12-01"), row("r", "NIP/001", 5000, "2026-12-01"))!;
    expect(s.auto).toBe(true);
    expect(s.kind).toBe("MATCHED");
    expect(s.confidence).toBeGreaterThanOrEqual(90);
  });
  it("ignores case and punctuation in references", () => {
    expect(scorePair(tx("t", "nip-001", 5000, "2026-12-01"), row("r", "NIP/001", 5000, "2026-12-01"))!.auto).toBe(true);
  });
  it("never auto-matches when the amount differs", () => {
    const s = scorePair(tx("t", "NIP001", 5000, "2026-12-01"), row("r", "NIP001", 4500, "2026-12-01"))!;
    expect(s.auto).toBe(false);
    expect(s.kind).toBe("PARTIALLY_MATCHED");
    expect(s.matchedAmount).toBe(4500);
  });
  it("never auto-matches when the reference differs, even with identical amount and date", () => {
    const s = scorePair(tx("t", "AAA111", 5000, "2026-12-01"), row("r", "BBB222", 5000, "2026-12-01"))!;
    expect(s.auto).toBe(false);
    expect(s.kind).toBe("PENDING_REVIEW");
  });
  it("does not auto-match when the dates are more than 2 days apart", () => {
    expect(scorePair(tx("t", "NIP001", 5000, "2026-12-01"), row("r", "NIP001", 5000, "2026-12-05"))!.auto).toBe(false);
  });
  it("rejects pairs with nothing in common", () => {
    expect(scorePair(tx("t", "AAA111", 5000, "2026-12-01"), row("r", "BBB222", 9100, "2026-12-01"))).toBeNull();
  });
  it("flags a statement amount higher than the recorded amount", () => {
    const s = scorePair(tx("t", "NIP001", 5000, "2026-12-01"), row("r", "NIP001", 5200, "2026-12-01"))!;
    expect(s.auto).toBe(false);
    expect(s.reasons.join(" ")).toMatch(/higher/);
  });
});

describe("assignMatches", () => {
  it("matches one statement row to at most one payment and vice versa", () => {
    const ledger = [tx("t1", "REF1", 1000, "2026-12-01"), tx("t2", "REF1", 1000, "2026-12-01")];
    const res = assignMatches([row("r1", "REF1", 1000, "2026-12-01")], ledger);
    expect(res.matches).toHaveLength(1);
    expect(res.unmatchedLedgerIds).toHaveLength(1);
  });
  it("skips pairs a person already rejected", () => {
    const res = assignMatches([row("r1", "REF1", 1000, "2026-12-01")], [tx("t1", "REF1", 1000, "2026-12-01")], new Set(["r1|t1"]));
    expect(res.matches).toHaveLength(0);
    expect(res.unmatchedRecordIds).toEqual(["r1"]);
  });
  it("prefers the better candidate", () => {
    const ledger = [tx("far", "ZZZ999", 1000, "2026-12-03"), tx("exact", "REF1", 1000, "2026-12-01")];
    const res = assignMatches([row("r1", "REF1", 1000, "2026-12-01")], ledger);
    expect(res.matches[0].transactionId).toBe("exact");
  });
  it("reports everything unmatched when nothing fits", () => {
    const res = assignMatches([row("r1", "A1", 111, "2026-12-01")], [tx("t1", "B2", 999, "2026-11-01")]);
    expect(res.matches).toHaveLength(0);
    expect(res.unmatchedRecordIds).toEqual(["r1"]);
    expect(res.unmatchedLedgerIds).toEqual(["t1"]);
  });
});

describe("suggestFor and duplicates", () => {
  it("suggests close candidates for manual matching", () => {
    const s = suggestFor(row("r1", null, 4500, "2026-12-01"), [tx("t1", "X1", 5000, "2026-12-01"), tx("t2", "X2", 90000, "2026-12-01")]);
    expect(s.map((x) => x.transactionId)).toContain("t1");
    expect(s.map((x) => x.transactionId)).not.toContain("t2");
  });
  it("flags the later of two identical payments as a duplicate, never the first", () => {
    const a = tx("a", "R1", 2000, "2026-12-01", "Ada");
    const b = tx("b", "R2", 2000, "2026-12-01", "Ada");
    const d = findLedgerDuplicates([a, b]);
    expect(d.has("b")).toBe(true);
    expect(d.has("a")).toBe(false);
  });
  it("does not flag payments with different amounts", () => {
    expect(findLedgerDuplicates([tx("a", "R1", 2000, "2026-12-01"), tx("b", "R2", 2001, "2026-12-01")]).size).toBe(0);
  });
});
