"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireActionContext } from "@/server/session";
import { logAudit } from "@/server/audit";
import { ActionError, toResult } from "@/server/action-utils";
import { bankAccountSchema, maskAccountNumber, type BankAccountInput } from "@/validations/bank-account";
import type { ActionResult } from "@/server/actions/auth";

export async function addBankAccountAction(input: BankAccountInput): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext("business:manage");
    const parsed = bankAccountSchema.safeParse(input);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0]?.message ?? "Invalid input");
    const d = parsed.data;
    const dup = await prisma.bankAccount.findFirst({ where: { businessId: ctx.businessId, bankName: { equals: d.bankName, mode: "insensitive" }, accountNumber: d.accountNumber }, select: { id: true } });
    if (dup) throw new ActionError("That account is already added.");
    const count = await prisma.bankAccount.count({ where: { businessId: ctx.businessId } });
    if (count >= 20) throw new ActionError("You can add up to 20 bank accounts. Switch off any you no longer use.");
    const a = await prisma.bankAccount.create({
      data: { businessId: ctx.businessId, bankName: d.bankName, accountName: d.accountName, accountNumber: d.accountNumber, nickname: d.nickname || null },
    });
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "BANK_ACCOUNT_ADDED", entity: "BankAccount", entityId: a.id, details: { bankName: d.bankName, account: maskAccountNumber(d.accountNumber) } });
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return toResult(e);
  }
}

/** Accounts are switched off, never deleted, so past transactions keep their link. */
export async function setBankAccountActiveAction(id: string, isActive: boolean): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext("business:manage");
    const a = await prisma.bankAccount.findFirst({ where: { id, businessId: ctx.businessId }, select: { id: true, bankName: true, accountNumber: true } });
    if (!a) throw new ActionError("Bank account not found.");
    await prisma.bankAccount.update({ where: { id: a.id }, data: { isActive } });
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: isActive ? "BANK_ACCOUNT_ENABLED" : "BANK_ACCOUNT_DISABLED", entity: "BankAccount", entityId: a.id, details: { bankName: a.bankName, account: maskAccountNumber(a.accountNumber) } });
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return toResult(e);
  }
}
