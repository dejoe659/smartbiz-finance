import { describe, it, expect } from "vitest";
import { parseAmount, parseCsvText, parseStatement, parseStatementDate } from "@/lib/reconciliation/csv";
import { toCsv } from "@/lib/csv";

describe("parseStatementDate", () => {
  it("reads the common Nigerian bank formats", () => {
    expect(parseStatementDate("2026-12-05")?.toISOString().slice(0, 10)).toBe("2026-12-05");
    expect(parseStatementDate("05/12/2026")?.toISOString().slice(0, 10)).toBe("2026-12-05");
    expect(parseStatementDate("05-Dec-2026")?.toISOString().slice(0, 10)).toBe("2026-12-05");
  });
  it("reads DD/MM, not MM/DD", () => {
    expect(parseStatementDate("03/04/2026")?.toISOString().slice(0, 10)).toBe("2026-04-03");
  });
  it("rejects impossible dates", () => {
    expect(parseStatementDate("31/02/2026")).toBeNull();
    expect(parseStatementDate("hello")).toBeNull();
    expect(parseStatementDate("2026-13-01")).toBeNull();
  });
});

describe("parseAmount", () => {
  it("strips currency symbols and separators", () => {
    expect(parseAmount("₦1,234,567.50")).toBe(1234567.5);
    expect(parseAmount("NGN 4,050")).toBe(4050);
  });
  it("treats brackets and minus as negative", () => {
    expect(parseAmount("(500.00)")).toBe(-500);
    expect(parseAmount("-20")).toBe(-20);
  });
  it("returns null for blanks and junk", () => {
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount(undefined)).toBeNull();
  });
});

describe("parseCsvText", () => {
  it("handles quotes, embedded commas, CRLF and a BOM", () => {
    const t = parseCsvText('\uFEFFa,b\r\n"x, y","say ""hi"""\r\n');
    expect(t).toEqual([["a", "b"], ["x, y", 'say "hi"']]);
  });
});

describe("parseStatement", () => {
  const csv = "Value Date,Narration,Reference,Debit,Credit,Balance\n2026-12-01,Transfer from Ada,NIP001,,5000.00,1\n2026-12-01,SMS charge,CHG,50.00,,1\n2026-12-02,Bad,,,abc,1\nnot-a-date,x,y,,100,1\n";
  it("keeps credits, skips and counts debits, reports bad rows", () => {
    const r = parseStatement(csv);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]).toMatchObject({ amount: 5000, reference: "NIP001" });
    expect(r.skippedDebits).toBe(1);
    expect(r.errors.map((e) => e.line).sort()).toEqual([4, 5]);
  });
  it("supports a single Amount column with a Type column", () => {
    const r = parseStatement("Date,Description,Amount,Type\n01/12/2026,A,100,CR\n01/12/2026,B,40,DR\n");
    expect(r.rows).toHaveLength(1);
    expect(r.skippedDebits).toBe(1);
  });
  it("fails clearly when required columns are missing", () => {
    expect(parseStatement("Foo,Bar\n1,2\n").fatal).toMatch(/date column/i);
    expect(parseStatement("Date,Foo\n2026-12-01,2\n").fatal).toMatch(/Credit or Amount/i);
    expect(parseStatement("Date,Credit\n").fatal).toMatch(/no data rows/i);
  });
  it("refuses files with too many rows", () => {
    const big = "Date,Credit\n" + "2026-12-01,1\n".repeat(5001);
    expect(parseStatement(big).fatal).toMatch(/Too many rows/);
  });
});

describe("toCsv", () => {
  it("quotes fields and neutralises spreadsheet formulas", () => {
    const out = toCsv(["a", "b"], [["=HYPERLINK(\"x\")", "ok, fine"], ["+1", "@me"]]);
    expect(out).toContain("'=HYPERLINK");
    expect(out).toContain('"ok, fine"');
    expect(out).toContain("'+1");
    expect(out).toContain("'@me");
  });
  it("leaves real negative numbers as numbers", () => {
    expect(toCsv(["n"], [[-5]])).toContain("\r\n-5\r\n");
  });
});
