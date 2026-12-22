"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireActionContext } from "@/server/session";
import { logAudit } from "@/server/audit";
import { ActionError, toResult } from "@/server/action-utils";
import { computeInvoiceStatus, round2 } from "@/lib/invoice";
import { formatNaira } from "@/lib/format";
import { recordPaymentSchema, voidSchema, parseLagosDate, type RecordPaymentInput } from "@/validations/transaction";
import { resolveBankAccountId } from "@/server/services/bank-accounts";
import type { ActionResult } from "@/server/actions/auth";

function generateReference(date: Date) {
  const ymd = date.toISOString().slice(0, 10).replaceAll("-", "");
  return `PAY-${ymd}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

/** Records a customer payment (optionally against an invoice) as a payment plus a ledger transaction, atomically. */
export async function recordPaymentAction(input: RecordPaymentInput): Promise<ActionResult & { id?: string }> {
  try {
    const ctx = await requireActionContext("transactions:record");
    const parsed = recordPaymentSchema.safeParse(input);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0]?.message ?? "Invalid input");
    const d = parsed.data;

    const date = parseLagosDate(d.transactionDate);
    if (!date) throw new ActionError("Choose a valid date.");
    if (date.getTime() > Date.now() + 24 * 3600 * 1000) throw new ActionError("The date cannot be in the future.");
    const reference = d.reference || generateReference(date);
    const amount = round2(d.amount);

    const created = await prisma.$transaction(async (tx) => {
      let customerId = d.customerId || null;
      let invoice = null;

      if (d.invoiceId) {
        invoice = await tx.invoice.findFirst({ where: { id: d.invoiceId, businessId: ctx.businessId } });
        if (!invoice) throw new ActionError("Invoice not found.");
        if (invoice.status === "PAID" || invoice.status === "VOID" || invoice.status === "DRAFT") throw new ActionError("This invoice cannot accept payments.");
        const balance = round2(Number(invoice.total) - Number(invoice.amountPaid));
        if (amount > balance) throw new ActionError(`Amount is more than the outstanding balance of ${formatNaira(balance)}.`);
        customerId = invoice.customerId;
      } else if (customerId) {
        const c = await tx.customer.findFirst({ where: { id: customerId, businessId: ctx.businessId }, select: { id: true } });
        if (!c) throw new ActionError("Customer not found.");
      }

      const bankAccountId = await resolveBankAccountId(tx, ctx.businessId, d.bankAccountId, d.channel);
      const description = d.description || (invoice ? `Payment for ${invoice.invoiceNumber}` : "Customer payment");
      const payment = await tx.payment.create({
        data: {
          businessId: ctx.businessId, customerId, invoiceId: invoice?.id ?? null, reference, amount, channel: d.channel,
          status: d.status, payerName: d.payerName || null, paidAt: date, description, recordedById: ctx.user.id,
        },
      });
      const transaction = await tx.transaction.create({
        data: {
          businessId: ctx.businessId, type: "INCOME", reference, amount, channel: d.channel, status: d.status,
          description, transactionDate: date, paymentId: payment.id, recordedById: ctx.user.id, bankAccountId,
        },
      });
      if (invoice && d.status === "SUCCESSFUL") {
        const paid = round2(Number(invoice.amountPaid) + amount);
        await tx.invoice.update({ where: { id: invoice.id }, data: { amountPaid: paid, status: computeInvoiceStatus(Number(invoice.total), paid, invoice.dueDate) } });
      }
      return transaction;
    });

    await logAudit({
      businessId: ctx.businessId, userId: ctx.user.id, action: "TRANSACTION_CREATED", entity: "Transaction", entityId: created.id,
      details: { reference, amount, channel: d.channel, status: d.status, invoiceId: d.invoiceId || null, bankAccountId: created.bankAccountId },
    });
    revalidatePath("/dashboard", "layout");
    return { ok: true, id: created.id };
  } catch (e) {
    return toResult(e);
  }
}

/** Voids a transaction. Records are never deleted; the reason and the user are kept in the audit trail. */
export async function voidTransactionAction(id: string, reason: string): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext("transactions:void");
    const parsed = voidSchema.safeParse({ reason });
    if (!parsed.success) throw new ActionError(parsed.error.issues[0]?.message ?? "Invalid reason");

    await prisma.$transaction(async (tx) => {
      const t = await tx.transaction.findFirst({ where: { id, businessId: ctx.businessId }, include: { payment: true } });
      if (!t) throw new ActionError("Transaction not found.");
      if (t.status === "VOID" || t.status === "REVERSED") throw new ActionError("This transaction is already voided.");

      await tx.transaction.update({ where: { id }, data: { status: "VOID", voidedAt: new Date(), voidReason: parsed.data.reason } });
      if (t.payment) {
        await tx.payment.update({ where: { id: t.payment.id }, data: { status: "VOID" } });
        if (t.payment.invoiceId && t.status === "SUCCESSFUL") {
          const inv = await tx.invoice.findFirst({ where: { id: t.payment.invoiceId, businessId: ctx.businessId } });
          if (inv) {
            const paid = Math.max(0, round2(Number(inv.amountPaid) - Number(t.amount)));
            await tx.invoice.update({ where: { id: inv.id }, data: { amountPaid: paid, status: computeInvoiceStatus(Number(inv.total), paid, inv.dueDate) } });
          }
        }
      }
    });

    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "TRANSACTION_VOIDED", entity: "Transaction", entityId: id, details: { reason: parsed.data.reason } });
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return toResult(e);
  }
}

/** Moves a PENDING transaction to SUCCESSFUL or FAILED. Amounts can never be edited; void and re-enter instead. */
export async function resolvePendingAction(id: string, outcome: "SUCCESSFUL" | "FAILED"): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext("transactions:void");
    if (outcome !== "SUCCESSFUL" && outcome !== "FAILED") throw new ActionError("Invalid outcome.");

    await prisma.$transaction(async (tx) => {
      const t = await tx.transaction.findFirst({ where: { id, businessId: ctx.businessId }, include: { payment: true } });
      if (!t) throw new ActionError("Transaction not found.");
      if (t.status !== "PENDING") throw new ActionError("Only pending transactions can be updated.");

      await tx.transaction.update({ where: { id }, data: { status: outcome } });
      if (t.payment) {
        await tx.payment.update({ where: { id: t.payment.id }, data: { status: outcome } });
        if (outcome === "SUCCESSFUL" && t.payment.invoiceId) {
          const inv = await tx.invoice.findFirst({ where: { id: t.payment.invoiceId, businessId: ctx.businessId } });
          if (inv) {
            const paid = round2(Number(inv.amountPaid) + Number(t.amount));
            if (paid > Number(inv.total)) throw new ActionError("Confirming this would overpay the invoice.");
            await tx.invoice.update({ where: { id: inv.id }, data: { amountPaid: paid, status: computeInvoiceStatus(Number(inv.total), paid, inv.dueDate) } });
          }
        }
      }
    });

    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "TRANSACTION_STATUS_CHANGED", entity: "Transaction", entityId: id, details: { from: "PENDING", to: outcome } });
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return toResult(e);
  }
}
