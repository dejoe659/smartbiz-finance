import "server-only";
import { prisma } from "@/lib/db";

const PAGE = 20;
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
export const parsePartyQuery = (sp: SP) => ({ q: one(sp.q).trim().slice(0, 80), page: Math.max(1, Math.floor(Number(one(sp.page))) || 1) });

const OPEN = ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] as const;
const owed = (rows: { total: unknown; amountPaid: unknown }[]) => Math.round(rows.reduce((n, i) => n + Number(i.total) - Number(i.amountPaid), 0) * 100) / 100;

export async function listCustomers(businessId: string, q: string, page: number) {
  const where = { businessId, ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q } }, { email: { contains: q, mode: "insensitive" as const } }] } : {}) };
  const [count, rows] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({ where, orderBy: { name: "asc" }, take: PAGE, skip: (page - 1) * PAGE, include: { invoices: { where: { status: { in: [...OPEN] } }, select: { total: true, amountPaid: true } } } }),
  ]);
  return { count, pages: Math.max(1, Math.ceil(count / PAGE)), rows: rows.map((c) => ({ id: c.id, name: c.name, phone: c.phone, email: c.email, owing: owed(c.invoices) })) };
}

export async function getCustomer(businessId: string, id: string) {
  const c = await prisma.customer.findFirst({
    where: { id, businessId },
    include: {
      invoices: { orderBy: { createdAt: "desc" }, take: 20, select: { id: true, invoiceNumber: true, total: true, amountPaid: true, status: true, dueDate: true } },
      payments: { orderBy: { paidAt: "desc" }, take: 10, select: { id: true, reference: true, amount: true, paidAt: true, status: true, transaction: { select: { id: true } } } },
      _count: { select: { invoices: true, payments: true, incomes: true } },
    },
  });
  if (!c) return null;
  const open = await prisma.invoice.findMany({ where: { businessId, customerId: id, status: { in: [...OPEN] } }, select: { total: true, amountPaid: true } });
  return {
    id: c.id, name: c.name, phone: c.phone, email: c.email, address: c.address, owing: owed(open),
    hasHistory: c._count.invoices + c._count.payments + c._count.incomes > 0,
    invoices: c.invoices.map((i) => ({ ...i, total: Number(i.total), amountPaid: Number(i.amountPaid) })),
    payments: c.payments.map((p) => ({ id: p.id, reference: p.reference, amount: Number(p.amount), date: p.paidAt, status: p.status, txId: p.transaction?.id ?? null })),
  };
}

export async function listSuppliers(businessId: string, q: string, page: number) {
  const where = { businessId, ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q } }, { email: { contains: q, mode: "insensitive" as const } }] } : {}) };
  const [count, rows] = await Promise.all([
    prisma.supplier.count({ where }),
    prisma.supplier.findMany({ where, orderBy: { name: "asc" }, take: PAGE, skip: (page - 1) * PAGE, select: { id: true, name: true, phone: true, email: true, _count: { select: { expenses: true } } } }),
  ]);
  return { count, pages: Math.max(1, Math.ceil(count / PAGE)), rows: rows.map((s) => ({ id: s.id, name: s.name, phone: s.phone, email: s.email, expenseCount: s._count.expenses })) };
}

export async function getSupplier(businessId: string, id: string) {
  const s = await prisma.supplier.findFirst({
    where: { id, businessId },
    include: { expenses: { orderBy: { spentAt: "desc" }, take: 20, select: { id: true, amount: true, spentAt: true, description: true, category: { select: { name: true } }, transaction: { select: { id: true, status: true, reference: true } } } } },
  });
  if (!s) return null;
  const sum = await prisma.expense.aggregate({ where: { businessId, supplierId: id, transaction: { is: { status: "SUCCESSFUL" } } }, _sum: { amount: true } });
  const total = await prisma.expense.count({ where: { businessId, supplierId: id } });
  return {
    id: s.id, name: s.name, phone: s.phone, email: s.email, address: s.address, totalSpent: Number(sum._sum.amount ?? 0), hasHistory: total > 0,
    expenses: s.expenses.map((e) => ({ id: e.id, amount: Number(e.amount), date: e.spentAt, description: e.description, category: e.category?.name ?? "Uncategorised", tx: e.transaction })),
  };
}
