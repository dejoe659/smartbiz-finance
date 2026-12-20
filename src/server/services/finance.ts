import "server-only";
import { prisma } from "@/lib/db";
import { parseLagosDate } from "@/validations/transaction";

export const FIN_PAGE_SIZE = 20;
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseFinFilters(sp: SP) {
  const fromRaw = parseLagosDate(one(sp.from)) ? one(sp.from) : "";
  const toRaw = parseLagosDate(one(sp.to)) ? one(sp.to) : "";
  return {
    fromRaw, toRaw, category: one(sp.category).slice(0, 60),
    from: fromRaw ? new Date(`${fromRaw}T00:00:00+01:00`) : undefined,
    to: toRaw ? parseLagosDate(toRaw, true) ?? undefined : undefined,
    page: Math.max(1, Math.floor(Number(one(sp.page))) || 1),
  };
}
export type FinFilters = ReturnType<typeof parseFinFilters>;

const dateRange = (f: FinFilters) => (f.from || f.to ? { gte: f.from, lte: f.to } : undefined);

export async function listIncome(businessId: string, f: FinFilters) {
  const range = dateRange(f);
  const where = { businessId, ...(f.category ? { category: f.category } : {}), ...(range ? { receivedAt: range } : {}) };
  const [count, rows, sum] = await Promise.all([
    prisma.income.count({ where }),
    prisma.income.findMany({
      where, orderBy: { receivedAt: "desc" }, take: FIN_PAGE_SIZE, skip: (f.page - 1) * FIN_PAGE_SIZE,
      include: { customer: { select: { name: true } }, transaction: { select: { id: true, reference: true, channel: true, status: true } } },
    }),
    prisma.income.aggregate({ where: { ...where, transaction: { is: { status: "SUCCESSFUL" } } }, _sum: { amount: true } }),
  ]);
  return {
    count, pages: Math.max(1, Math.ceil(count / FIN_PAGE_SIZE)), total: Number(sum._sum.amount ?? 0),
    rows: rows.map((r) => ({
      id: r.id, date: r.receivedAt, category: r.category, amount: Number(r.amount), description: r.description,
      customer: r.customer?.name ?? null, tx: r.transaction,
    })),
  };
}

export async function listExpenses(businessId: string, f: FinFilters) {
  const range = dateRange(f);
  const where = { businessId, ...(f.category ? { categoryId: f.category } : {}), ...(range ? { spentAt: range } : {}) };
  const [count, rows, sum, categories] = await Promise.all([
    prisma.expense.count({ where }),
    prisma.expense.findMany({
      where, orderBy: { spentAt: "desc" }, take: FIN_PAGE_SIZE, skip: (f.page - 1) * FIN_PAGE_SIZE,
      include: { category: { select: { name: true } }, supplier: { select: { name: true } }, transaction: { select: { id: true, reference: true, channel: true, status: true } } },
    }),
    prisma.expense.aggregate({ where: { ...where, transaction: { is: { status: "SUCCESSFUL" } } }, _sum: { amount: true } }),
    prisma.expenseCategory.findMany({ where: { businessId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return {
    count, pages: Math.max(1, Math.ceil(count / FIN_PAGE_SIZE)), total: Number(sum._sum.amount ?? 0), categories,
    rows: rows.map((r) => ({
      id: r.id, date: r.spentAt, category: r.category?.name ?? "Uncategorised", amount: Number(r.amount), description: r.description,
      supplier: r.supplier?.name ?? null, tx: r.transaction,
    })),
  };
}

export async function getFinanceFormOptions(businessId: string) {
  const [customers, suppliers, categories] = await Promise.all([
    prisma.customer.findMany({ where: { businessId }, orderBy: { name: "asc" }, select: { id: true, name: true }, take: 500 }),
    prisma.supplier.findMany({ where: { businessId }, orderBy: { name: "asc" }, select: { id: true, name: true }, take: 500 }),
    prisma.expenseCategory.findMany({ where: { businessId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return { customers, suppliers, categories };
}
