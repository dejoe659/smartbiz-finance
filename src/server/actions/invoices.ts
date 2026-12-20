"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireActionContext } from "@/server/session";
import { logAudit } from "@/server/audit";
import { ActionError, toResult } from "@/server/action-utils";
import { computeInvoiceStatus, round2 } from "@/lib/invoice";
import { parseLagosDate, voidSchema } from "@/validations/transaction";
import { invoiceSchema, type InvoiceInput } from "@/validations/invoice";
import type { ActionResult } from "@/server/actions/auth";

export async function createInvoiceAction(input: InvoiceInput): Promise<ActionResult & { id?: string }> {
  try {
    const ctx = await requireActionContext("invoices:manage");
    const p = invoiceSchema.safeParse(input);
    if (!p.success) throw new ActionError(p.error.issues[0]?.message ?? "Invalid input");
    const d = p.data;
    const issue = parseLagosDate(d.issueDate);
    const due = parseLagosDate(d.dueDate);
    if (!issue || !due) throw new ActionError("Choose valid dates.");
    if (due.getTime() < issue.getTime()) throw new ActionError("The due date cannot be before the issue date.");

    const lines = d.items.map((i) => ({ description: i.description, quantity: i.quantity, unitPrice: round2(i.unitPrice), lineTotal: round2(i.quantity * i.unitPrice) }));
    const subtotal = round2(lines.reduce((n, l) => n + l.lineTotal, 0));
    const taxAmount = round2((subtotal * d.taxRate) / 100);
    const total = round2(subtotal + taxAmount);
    if (total > 999_999_999_999) throw new ActionError("The invoice total is too large.");
    const status = d.asDraft ? ("DRAFT" as const) : computeInvoiceStatus(total, 0, due);
    const year = d.issueDate.slice(0, 4);

    let created: { id: string; invoiceNumber: string } | null = null;
    for (let attempt = 0; attempt < 3 && !created; attempt++) {
      try {
        created = await prisma.$transaction(async (tx) => {
          const c = await tx.customer.findFirst({ where: { id: d.customerId, businessId: ctx.businessId }, select: { id: true } });
          if (!c) throw new ActionError("Customer not found.");
          const last = await tx.invoice.findFirst({ where: { businessId: ctx.businessId, invoiceNumber: { startsWith: `INV-${year}-` } }, orderBy: { invoiceNumber: "desc" }, select: { invoiceNumber: true } });
          const next = last ? parseInt(last.invoiceNumber.split("-")[2] ?? "0", 10) + 1 : 1;
          const invoiceNumber = `INV-${year}-${String(next).padStart(4, "0")}`;
          return tx.invoice.create({
            data: {
              businessId: ctx.businessId, customerId: c.id, invoiceNumber, status, issueDate: issue, dueDate: due,
              subtotal, taxAmount, total, notes: d.notes || null, items: { create: lines },
            },
            select: { id: true, invoiceNumber: true },
          });
        });
      } catch (e) {
        if ((e as { code?: string }).code !== "P2002" || attempt === 2) throw e;
      }
    }
    if (!created) throw new ActionError("Could not generate an invoice number. Try again.");
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "INVOICE_CREATED", entity: "Invoice", entityId: created.id, details: { invoiceNumber: created.invoiceNumber, total, status } });
    revalidatePath("/dashboard", "layout");
    return { ok: true, id: created.id };
  } catch (e) {
    return toResult(e);
  }
}

export async function issueInvoiceAction(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext("invoices:manage");
    const inv = await prisma.invoice.findFirst({ where: { id, businessId: ctx.businessId } });
    if (!inv) throw new ActionError("Invoice not found.");
    if (inv.status !== "DRAFT") throw new ActionError("Only drafts can be issued.");
    const status = computeInvoiceStatus(Number(inv.total), 0, inv.dueDate);
    await prisma.invoice.update({ where: { id }, data: { status } });
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "INVOICE_ISSUED", entity: "Invoice", entityId: id, details: { invoiceNumber: inv.invoiceNumber } });
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return toResult(e);
  }
}

/** Invoices are never deleted. Voiding keeps the record and needs a reason. An invoice with payments must have them voided first. */
export async function voidInvoiceAction(id: string, reason: string): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext("transactions:void");
    const v = voidSchema.safeParse({ reason });
    if (!v.success) throw new ActionError(v.error.issues[0]?.message ?? "Invalid reason");
    const inv = await prisma.invoice.findFirst({ where: { id, businessId: ctx.businessId } });
    if (!inv) throw new ActionError("Invoice not found.");
    if (inv.status === "VOID") throw new ActionError("This invoice is already void.");
    if (Number(inv.amountPaid) > 0) throw new ActionError("This invoice has payments. Void those payments first.");
    const note = `${inv.notes ? `${inv.notes}\n` : ""}VOIDED: ${v.data.reason}`.slice(0, 600);
    await prisma.invoice.update({ where: { id }, data: { status: "VOID", notes: note } });
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "INVOICE_VOIDED", entity: "Invoice", entityId: id, details: { invoiceNumber: inv.invoiceNumber, reason: v.data.reason } });
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return toResult(e);
  }
}
