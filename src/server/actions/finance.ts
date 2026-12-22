"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireActionContext } from "@/server/session";
import { logAudit } from "@/server/audit";
import { ActionError, toResult } from "@/server/action-utils";
import { round2 } from "@/lib/invoice";
import { parseLagosDate } from "@/validations/transaction";
import { incomeSchema, expenseSchema, categorySchema, type IncomeInput, type ExpenseInput } from "@/validations/finance";
import { resolveBankAccountId } from "@/server/services/bank-accounts";
import type { ActionResult } from "@/server/actions/auth";

function checkDate(s: string) {
  const d = parseLagosDate(s);
  if (!d) throw new ActionError("Choose a valid date.");
  if (d.getTime() > Date.now() + 24 * 3600 * 1000) throw new ActionError("The date cannot be in the future.");
  return d;
}
const ref = (prefix: string, d: Date) => `${prefix}-${d.toISOString().slice(0, 10).replaceAll("-", "")}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

/** Other income (not tied to an invoice): an Income row plus its ledger transaction, atomically. */
export async function recordIncomeAction(input: IncomeInput): Promise<ActionResult & { id?: string }> {
  try {
    const ctx = await requireActionContext("income:manage");
    const parsed = incomeSchema.safeParse(input);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0]?.message ?? "Invalid input");
    const d = parsed.data;
    const date = checkDate(d.date);
    const amount = round2(d.amount);
    const reference = d.reference || ref("INC", date);

    const t = await prisma.$transaction(async (tx) => {
      if (d.customerId) {
        const c = await tx.customer.findFirst({ where: { id: d.customerId, businessId: ctx.businessId }, select: { id: true } });
        if (!c) throw new ActionError("Customer not found.");
      }
      const bankAccountId = await resolveBankAccountId(tx, ctx.businessId, d.bankAccountId, d.channel);
      const income = await tx.income.create({
        data: { businessId: ctx.businessId, customerId: d.customerId || null, category: d.category, amount, receivedAt: date, description: d.description || null },
      });
      return tx.transaction.create({
        data: {
          businessId: ctx.businessId, type: "INCOME", reference, amount, channel: d.channel, status: "SUCCESSFUL",
          description: d.description || d.category, transactionDate: date, incomeId: income.id, recordedById: ctx.user.id, bankAccountId,
        },
      });
    });
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "INCOME_RECORDED", entity: "Transaction", entityId: t.id, details: { reference, amount, category: d.category, channel: d.channel } });
    revalidatePath("/dashboard", "layout");
    return { ok: true, id: t.id };
  } catch (e) {
    return toResult(e);
  }
}

export async function recordExpenseAction(input: ExpenseInput): Promise<ActionResult & { id?: string }> {
  try {
    const ctx = await requireActionContext("expenses:manage");
    const parsed = expenseSchema.safeParse(input);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0]?.message ?? "Invalid input");
    const d = parsed.data;
    const date = checkDate(d.date);
    const amount = round2(d.amount);
    const reference = d.reference || ref("EXP", date);

    const t = await prisma.$transaction(async (tx) => {
      const cat = await tx.expenseCategory.findFirst({ where: { id: d.categoryId, businessId: ctx.businessId } });
      if (!cat) throw new ActionError("Category not found.");
      if (d.supplierId) {
        const s = await tx.supplier.findFirst({ where: { id: d.supplierId, businessId: ctx.businessId }, select: { id: true } });
        if (!s) throw new ActionError("Supplier not found.");
      }
      const bankAccountId = await resolveBankAccountId(tx, ctx.businessId, d.bankAccountId, d.channel);
      const expense = await tx.expense.create({
        data: { businessId: ctx.businessId, categoryId: cat.id, supplierId: d.supplierId || null, amount, channel: d.channel, spentAt: date, description: d.description || null },
      });
      return tx.transaction.create({
        data: {
          businessId: ctx.businessId, type: "EXPENSE", reference, amount, channel: d.channel, status: "SUCCESSFUL",
          description: d.description || cat.name, transactionDate: date, expenseId: expense.id, recordedById: ctx.user.id, bankAccountId,
        },
      });
    });
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "EXPENSE_RECORDED", entity: "Transaction", entityId: t.id, details: { reference, amount, categoryId: d.categoryId, channel: d.channel } });
    revalidatePath("/dashboard", "layout");
    return { ok: true, id: t.id };
  } catch (e) {
    return toResult(e);
  }
}

export async function addExpenseCategoryAction(name: string): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext("expenses:manage");
    const parsed = categorySchema.safeParse({ name });
    if (!parsed.success) throw new ActionError(parsed.error.issues[0]?.message ?? "Invalid name");
    const exists = await prisma.expenseCategory.findFirst({ where: { businessId: ctx.businessId, name: { equals: parsed.data.name, mode: "insensitive" } } });
    if (exists) throw new ActionError("That category already exists.");
    const c = await prisma.expenseCategory.create({ data: { businessId: ctx.businessId, name: parsed.data.name } });
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "EXPENSE_CATEGORY_ADDED", entity: "ExpenseCategory", entityId: c.id, details: { name: c.name } });
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return toResult(e);
  }
}
