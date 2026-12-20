"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireActionContext } from "@/server/session";
import { logAudit } from "@/server/audit";
import { ActionError, toResult } from "@/server/action-utils";
import { partySchema, type PartyInput, type PartyKind } from "@/validations/party";
import type { ActionResult } from "@/server/actions/auth";

const permissionFor = (kind: PartyKind) => (kind === "customer" ? ("customers:manage" as const) : ("expenses:manage" as const));
const label = (kind: PartyKind) => (kind === "customer" ? "customer" : "supplier");

function clean(kind: PartyKind, input: PartyInput) {
  if (kind !== "customer" && kind !== "supplier") throw new ActionError("Invalid request.");
  const p = partySchema.safeParse(input);
  if (!p.success) throw new ActionError(p.error.issues[0]?.message ?? "Invalid input");
  const d = p.data;
  return { name: d.name, phone: d.phone?.replace(/[\s-]/g, "") || null, email: d.email?.toLowerCase() || null, address: d.address || null };
}

export async function createPartyAction(kind: PartyKind, input: PartyInput): Promise<ActionResult & { id?: string }> {
  try {
    const ctx = await requireActionContext(permissionFor(kind));
    const data = clean(kind, input);
    const dup = kind === "customer"
      ? await prisma.customer.findFirst({ where: { businessId: ctx.businessId, name: { equals: data.name, mode: "insensitive" } }, select: { id: true } })
      : await prisma.supplier.findFirst({ where: { businessId: ctx.businessId, name: { equals: data.name, mode: "insensitive" } }, select: { id: true } });
    if (dup) throw new ActionError(`A ${label(kind)} with this name already exists.`);
    const row = kind === "customer"
      ? await prisma.customer.create({ data: { businessId: ctx.businessId, ...data } })
      : await prisma.supplier.create({ data: { businessId: ctx.businessId, ...data } });
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: kind === "customer" ? "CUSTOMER_CREATED" : "SUPPLIER_CREATED", entity: kind, entityId: row.id, details: { name: data.name } });
    revalidatePath("/dashboard", "layout");
    return { ok: true, id: row.id };
  } catch (e) {
    return toResult(e);
  }
}

export async function updatePartyAction(kind: PartyKind, id: string, input: PartyInput): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext(permissionFor(kind));
    const data = clean(kind, input);
    const res = kind === "customer"
      ? await prisma.customer.updateMany({ where: { id, businessId: ctx.businessId }, data })
      : await prisma.supplier.updateMany({ where: { id, businessId: ctx.businessId }, data });
    if (res.count === 0) throw new ActionError(`${label(kind)[0].toUpperCase()}${label(kind).slice(1)} not found.`);
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: kind === "customer" ? "CUSTOMER_UPDATED" : "SUPPLIER_UPDATED", entity: kind, entityId: id, details: { name: data.name } });
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return toResult(e);
  }
}

/** Only a record with no history can be removed. Anything with invoices, payments or expenses is kept so the books stay intact. */
export async function deletePartyAction(kind: PartyKind, id: string): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext(permissionFor(kind));
    if (kind === "customer") {
      const c = await prisma.customer.findFirst({ where: { id, businessId: ctx.businessId }, include: { _count: { select: { invoices: true, payments: true, incomes: true } } } });
      if (!c) throw new ActionError("Customer not found.");
      if (c._count.invoices + c._count.payments + c._count.incomes > 0) throw new ActionError("This customer has invoices or payments on record, so it cannot be deleted.");
      await prisma.customer.delete({ where: { id } });
      await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "CUSTOMER_DELETED", entity: "customer", entityId: id, details: { name: c.name } });
    } else {
      const s = await prisma.supplier.findFirst({ where: { id, businessId: ctx.businessId }, include: { _count: { select: { expenses: true } } } });
      if (!s) throw new ActionError("Supplier not found.");
      if (s._count.expenses > 0) throw new ActionError("This supplier has expenses on record, so it cannot be deleted.");
      await prisma.supplier.delete({ where: { id } });
      await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "SUPPLIER_DELETED", entity: "supplier", entityId: id, details: { name: s.name } });
    }
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return toResult(e);
  }
}
