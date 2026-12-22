import { describe, it, expect } from "vitest";
import { bankAccountSchema, maskAccountNumber, bankAccountLabel } from "@/validations/bank-account";
import { CHANNELS, channelLabel, recordPaymentSchema } from "@/validations/transaction";
import { assignMatches } from "@/lib/reconciliation/engine";

const ok = { bankName: "Zenith Bank", accountName: "Mama Ngozi Provisions", accountNumber: "1234567890" };

describe("bank account validation", () => {
  it("accepts a valid account", () => expect(bankAccountSchema.safeParse(ok).success).toBe(true));
  it("requires exactly 10 digits", () => {
    for (const n of ["123456789", "12345678901", "12345abcde", "1234 567890", ""]) {
      expect(bankAccountSchema.safeParse({ ...ok, accountNumber: n }).success).toBe(false);
    }
  });
  it("requires a bank and an account name", () => {
    expect(bankAccountSchema.safeParse({ ...ok, bankName: "" }).success).toBe(false);
    expect(bankAccountSchema.safeParse({ ...ok, accountName: " " }).success).toBe(false);
  });
  it("shows only the last four digits", () => {
    expect(maskAccountNumber("1234567890")).toBe("******7890");
    expect(bankAccountLabel({ bankName: "Zenith Bank", nickname: "Shop", accountNumber: "1234567890" })).toBe("Shop · ******7890");
    expect(bankAccountLabel({ bankName: "Zenith Bank", accountNumber: "7890" })).toBe("Zenith Bank · 7890");
  });
});

describe("payment channels", () => {
  it("includes the new channels with labels", () => {
    for (const c of ["MOBILE_MONEY", "CHEQUE", "QR_CODE"]) {
      expect(CHANNELS).toContain(c);
      expect(channelLabel[c]).toBeTruthy();
    }
    for (const c of CHANNELS) expect(channelLabel[c]).toBeTruthy();
  });
  it("accepts a new channel and an optional bank account on a payment", () => {
    const base = { amount: 1000, status: "SUCCESSFUL", transactionDate: "2026-12-01" };
    expect(recordPaymentSchema.safeParse({ ...base, channel: "MOBILE_MONEY", bankAccountId: "abc" }).success).toBe(true);
    expect(recordPaymentSchema.safeParse({ ...base, channel: "CHEQUE" }).success).toBe(true);
    expect(recordPaymentSchema.safeParse({ ...base, channel: "CRYPTO" }).success).toBe(false);
  });
});

describe("engine is unchanged by account grouping", () => {
  it("still auto-matches an exact reference, amount and date", () => {
    const d = new Date("2026-12-01T12:00:00+01:00");
    const r = assignMatches([{ id: "r1", reference: "NIP123", amount: 5000, date: d, narration: "", payer: null }], [{ id: "t1", reference: "NIP123", amount: 5000, date: d, party: null }]);
    expect(r.matches).toHaveLength(1);
    expect(r.matches[0].auto).toBe(true);
  });
});
