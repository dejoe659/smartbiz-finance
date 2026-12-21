import { describe, it, expect } from "vitest";
import { can, ROLE_PERMISSIONS, type Permission } from "@/lib/permissions";
import { computeInvoiceStatus, round2 } from "@/lib/invoice";
import { parseLagosDate, recordPaymentSchema } from "@/validations/transaction";
import { invoiceSchema } from "@/validations/invoice";
import { partySchema } from "@/validations/party";
import { changePasswordSchema, registerSchema } from "@/validations/auth";
import { incomeSchema, expenseSchema } from "@/validations/finance";

describe("role permissions", () => {
  const money: Permission[] = ["income:manage", "expenses:manage", "reconciliation:run", "reconciliation:approve", "reports:view", "transactions:void"];
  it("a cashier cannot touch money-management, reports, voiding or team features", () => {
    for (const p of [...money, "members:manage", "business:manage"] as Permission[]) expect(can("CASHIER", p)).toBe(false);
  });
  it("a cashier can record payments, view transactions, and manage customers and invoices", () => {
    for (const p of ["transactions:record", "transactions:view", "customers:manage", "invoices:manage"] as Permission[]) expect(can("CASHIER", p)).toBe(true);
  });
  it("an accountant has everything except business and team management", () => {
    for (const p of money) expect(can("ACCOUNTANT", p)).toBe(true);
    expect(can("ACCOUNTANT", "members:manage")).toBe(false);
    expect(can("ACCOUNTANT", "business:manage")).toBe(false);
  });
  it("the owner has every permission", () => {
    const all = new Set(Object.values(ROLE_PERMISSIONS).flat());
    for (const p of all) expect(can("OWNER", p)).toBe(true);
  });
});

describe("invoice status and rounding", () => {
  const future = new Date(Date.now() + 864e5 * 10);
  const past = new Date(Date.now() - 864e5 * 10);
  it("computes status from payments and due date", () => {
    expect(computeInvoiceStatus(1000, 0, future)).toBe("UNPAID");
    expect(computeInvoiceStatus(1000, 400, future)).toBe("PARTIALLY_PAID");
    expect(computeInvoiceStatus(1000, 1000, future)).toBe("PAID");
    expect(computeInvoiceStatus(1000, 0, past)).toBe("OVERDUE");
    expect(computeInvoiceStatus(1000, 1000, past)).toBe("PAID");
  });
  it("rounds to kobo without floating-point drift", () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
    expect(round2(1.005 * 100) / 100).toBeCloseTo(1, 1);
    expect(round2(10.555)).toBeCloseTo(10.56, 2);
  });
});

describe("dates", () => {
  it("parses a day as midday in Lagos and rejects garbage", () => {
    expect(parseLagosDate("2026-12-20")?.toISOString()).toBe("2026-12-20T11:00:00.000Z");
    expect(parseLagosDate("2026-12-20", true)?.toISOString()).toBe("2026-12-20T22:59:59.999Z");
    expect(parseLagosDate("20/12/2026")).toBeNull();
    expect(parseLagosDate("2026-02-31T")).toBeNull();
  });
});

describe("money validation", () => {
  const base = { channel: "POS", status: "SUCCESSFUL", transactionDate: "2026-12-01" } as const;
  it("rejects zero, negative, over-precise and absurd amounts", () => {
    for (const amount of [0, -5, 10.123, 1e15, NaN]) expect(recordPaymentSchema.safeParse({ ...base, amount }).success).toBe(false);
  });
  it("accepts a normal amount", () => {
    expect(recordPaymentSchema.safeParse({ ...base, amount: 4050.5 }).success).toBe(true);
  });
  it("rejects unknown payment channels and statuses", () => {
    expect(recordPaymentSchema.safeParse({ ...base, amount: 5, channel: "BITCOIN" }).success).toBe(false);
    expect(recordPaymentSchema.safeParse({ ...base, amount: 5, status: "VOID" }).success).toBe(false);
  });
  it("applies the same limits to income and expenses", () => {
    expect(incomeSchema.safeParse({ category: "Sales", amount: -1, channel: "CASH", date: "2026-12-01" }).success).toBe(false);
    expect(incomeSchema.safeParse({ category: "Made up", amount: 1, channel: "CASH", date: "2026-12-01" }).success).toBe(false);
    expect(expenseSchema.safeParse({ categoryId: "", amount: 1, channel: "CASH", date: "2026-12-01" }).success).toBe(false);
  });
  it("invoices need at least one item with a positive price and quantity", () => {
    const inv = { customerId: "c", issueDate: "2026-12-01", dueDate: "2026-12-15", taxRate: 7.5, asDraft: false };
    expect(invoiceSchema.safeParse({ ...inv, items: [] }).success).toBe(false);
    expect(invoiceSchema.safeParse({ ...inv, items: [{ description: "Rice", quantity: 0, unitPrice: 10 }] }).success).toBe(false);
    expect(invoiceSchema.safeParse({ ...inv, items: [{ description: "Rice", quantity: 2, unitPrice: 10 }] }).success).toBe(true);
    expect(invoiceSchema.safeParse({ ...inv, taxRate: 50, items: [{ description: "Rice", quantity: 2, unitPrice: 10 }] }).success).toBe(false);
  });
});

describe("people and passwords", () => {
  it("accepts Nigerian phone formats and rejects others", () => {
    for (const phone of ["08031234567", "0803 123 4567", "+2348031234567", "2348031234567", ""]) expect(partySchema.safeParse({ name: "Ada", phone }).success).toBe(true);
    for (const phone of ["12345", "0603123456", "+4412345678901"]) expect(partySchema.safeParse({ name: "Ada", phone }).success).toBe(false);
  });
  it("change password needs matching, different, long-enough passwords", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "oldpassword", newPassword: "newpassword1", confirm: "newpassword1" }).success).toBe(true);
    expect(changePasswordSchema.safeParse({ currentPassword: "oldpassword", newPassword: "newpassword1", confirm: "nope" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "samepassword", newPassword: "samepassword", confirm: "samepassword" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "oldpassword", newPassword: "short", confirm: "short" }).success).toBe(false);
  });
  it("registration rejects short passwords", () => {
    const ok = { name: "Ada Obi", email: "ada@example.com", password: "longenough1", businessName: "Ada Stores", businessCategory: "Retail" };
    expect(registerSchema.safeParse(ok).success).toBe(true);
    const bad = registerSchema.safeParse({ ...ok, password: "short" });
    expect(bad.success).toBe(false);
    expect(!bad.success && bad.error.issues[0].path[0]).toBe("password");
  });
});
