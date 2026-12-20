import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { INVOICE_FILTERS } from "@/validations/invoice";

const PAGE = 20;
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseInvoiceFilters(sp: SP) {
  const status = (INVOICE_FILTERS as readonly string[]).includes(one(sp.status)) ? (one(sp.status) as (typeof INVOICE_FILTERS)[number]) : undefined;
  return { status, q: one(sp.q).trim().slice(0, 80), page: Math.max(1, Math.floor(Number(one(sp.page))) || 1) };
}

/** Marks unpaid invoices past their due date as overdue so lists and totals are current. */
export async function refreshOverdue(businessId: string) {
  await prisma.invoice.updateMany({ where: { businessId, status: { in: ["UNPAID", "PARTIALLY_PAID"] }, dueDate: { lt: new Date() } }, data: { status: "OVERDUE" } });
}

export async function listInvoices(businessId: string, f: ReturnType<typeof parseInvoiceFilters>) {
  await refreshOverdue(businessId);
  const where: Prisma.InvoiceWhereInput = {
    businessId, ...(f.status ? { status: f.status } : {}),
    ...(f.q ? { OR: [{ invoiceNumber: { contains: f.q, mode: "insensitive" } }, { customer: { is: { name: { contains: f.q, mode: "insensitive" } } } }] } : {}),
  };
  const [count, rows, open] = await Promise.all([
    prisma.invoice.count({ where }),
    prisma.invoice.findMany({ where, orderBy: { issueDate: "desc" }, take: PAGE, skip: (f.page - 1) * PAGE, include: { customer: { select: { name: true } } } }),
    prisma.invoice.findMany({ where: { businessId, status: { in: ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] } }, select: { total: true, amountPaid: true, status: true } }),
  ]);
  const owed = (list: typeof open) => Math.round(list.reduce((n, i) => n + Number(i.total) - Number(i.amountPaid), 0) * 100) / 100;
  return {
    count, pages: Math.max(1, Math.ceil(count / PAGE)),
    outstanding: owed(open), overdue: owed(open.filter((i) => i.status === "OVERDUE")), overdueCount: open.filter((i) => i.status === "OVERDUE").length,
    rows: rows.map((i) => ({ id: i.id, number: i.invoiceNumber, customer: i.customer?.name ?? "-", issueDate: i.issueDate, dueDate: i.dueDate, status: i.status, total: Number(i.total), paid: Number(i.amountPaid) })),
  };
}

export async function getInvoice(businessId: string, id: string) {
  await refreshOverdue(businessId);
  const i = await prisma.invoice.findFirst({
    where: { id, businessId },
    include: {
      customer: true, business: { select: { name: true, address: true, phone: true, email: true } }, items: true,
      payments: { orderBy: { paidAt: "desc" }, select: { id: true, reference: true, amount: true, paidAt: true, status: true, channel: true, transaction: { select: { id: true } } } },
    },
  });
  if (!i) return null;
  return {
    id: i.id, number: i.invoiceNumber, status: i.status, issueDate: i.issueDate, dueDate: i.dueDate, notes: i.notes,
    subtotal: Number(i.subtotal), tax: Number(i.taxAmount), total: Number(i.total), paid: Number(i.amountPaid),
    balance: Math.round((Number(i.total) - Number(i.amountPaid)) * 100) / 100,
    taxRate: Number(i.subtotal) > 0 ? Math.round((Number(i.taxAmount) / Number(i.subtotal)) * 1000) / 10 : 0,
    business: i.business, customer: i.customer ? { name: i.customer.name, phone: i.customer.phone, email: i.customer.email, address: i.customer.address } : null,
    items: i.items.map((x) => ({ id: x.id, description: x.description, quantity: Number(x.quantity), unitPrice: Number(x.unitPrice), lineTotal: Number(x.lineTotal) })),
    payments: i.payments.map((p) => ({ id: p.id, reference: p.reference, amount: Number(p.amount), date: p.paidAt, status: p.status, txId: p.transaction?.id ?? null })),
  };
}
