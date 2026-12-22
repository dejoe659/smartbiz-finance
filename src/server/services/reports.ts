import "server-only";
import { prisma } from "@/lib/db";
import { parseLagosDate } from "@/validations/transaction";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const num = (v: unknown) => (v == null ? 0 : Number(v));
const r2 = (n: number) => Math.round(n * 100) / 100;
export const lagosDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(d);

/** Defaults to the first of this month through today (Africa/Lagos). */
export function parseRange(sp: SP) {
  const today = lagosDay(new Date());
  let fromRaw = parseLagosDate(one(sp.from)) ? one(sp.from) : `${today.slice(0, 8)}01`;
  let toRaw = parseLagosDate(one(sp.to)) ? one(sp.to) : today;
  if (fromRaw > toRaw) [fromRaw, toRaw] = [toRaw, fromRaw];
  return { fromRaw, toRaw, from: new Date(`${fromRaw}T00:00:00+01:00`), to: parseLagosDate(toRaw, true)! };
}
export type Range = ReturnType<typeof parseRange>;

export async function getReportSummary(businessId: string, range: Range) {
  const dateWhere = { gte: range.from, lte: range.to };
  const okTx = { status: "SUCCESSFUL" as const };
  const [incomeByChannel, expenseGroups, otherIncome, invoicePayments, recon] = await Promise.all([
    prisma.transaction.groupBy({ by: ["channel"], where: { businessId, type: "INCOME", ...okTx, transactionDate: dateWhere }, _sum: { amount: true }, _count: true }),
    prisma.expense.groupBy({ by: ["categoryId"], where: { businessId, spentAt: dateWhere, transaction: { is: okTx } }, _sum: { amount: true }, _count: true }),
    prisma.income.groupBy({ by: ["category"], where: { businessId, receivedAt: dateWhere, transaction: { is: okTx } }, _sum: { amount: true }, _count: true }),
    prisma.transaction.aggregate({ where: { businessId, type: "INCOME", ...okTx, transactionDate: dateWhere, paymentId: { not: null } }, _sum: { amount: true }, _count: true }),
    prisma.transaction.groupBy({ by: ["reconStatus"], where: { businessId, type: "INCOME", ...okTx, channel: { not: "CASH" }, transactionDate: dateWhere }, _sum: { amount: true }, _count: true }),
  ]);
  const [inByAcct, outByAcct, accts] = await Promise.all([
    prisma.transaction.groupBy({ by: ["bankAccountId"], where: { businessId, type: "INCOME", ...okTx, transactionDate: dateWhere }, _sum: { amount: true }, _count: true }),
    prisma.transaction.groupBy({ by: ["bankAccountId"], where: { businessId, type: "EXPENSE", ...okTx, transactionDate: dateWhere }, _sum: { amount: true }, _count: true }),
    prisma.bankAccount.findMany({ where: { businessId }, select: { id: true, bankName: true, nickname: true, accountNumber: true } }),
  ]);
  const acctIds = [...new Set([...inByAcct, ...outByAcct].map((g) => g.bankAccountId))];
  const byAccount = acctIds.map((id) => {
    const a = accts.find((x) => x.id === id);
    const i = inByAcct.find((g) => g.bankAccountId === id);
    const o = outByAcct.find((g) => g.bankAccountId === id);
    const moneyIn = num(i?._sum.amount);
    const moneyOut = num(o?._sum.amount);
    return {
      label: a ? `${a.nickname || a.bankName} · ${a.accountNumber.slice(-4)}` : "No bank account (cash or not specified)",
      tagged: !!a, moneyIn, moneyOut, net: r2(moneyIn - moneyOut), count: (i?._count ?? 0) + (o?._count ?? 0),
    };
  }).sort((x, y) => Number(y.tagged) - Number(x.tagged) || y.moneyIn - x.moneyIn);
  const cats = await prisma.expenseCategory.findMany({ where: { businessId }, select: { id: true, name: true } });
  const catName = (id: string | null) => cats.find((c) => c.id === id)?.name ?? "Uncategorised";

  const channels = incomeByChannel.map((c) => ({ channel: c.channel as string, amount: num(c._sum.amount), count: c._count })).sort((a, b) => b.amount - a.amount);
  const revenue = r2(channels.reduce((n, c) => n + c.amount, 0));
  const expenses = expenseGroups.map((e) => ({ category: catName(e.categoryId), amount: num(e._sum.amount), count: e._count })).sort((a, b) => b.amount - a.amount);
  const totalExpenses = r2(expenses.reduce((n, e) => n + e.amount, 0));
  const stock = expenses.find((e) => e.category === "Stock Purchase")?.amount ?? 0;
  const incomeSources = [
    { source: "Invoice payments", amount: num(invoicePayments._sum.amount), count: invoicePayments._count },
    ...otherIncome.map((i) => ({ source: i.category, amount: num(i._sum.amount), count: i._count })),
  ].filter((s) => s.count > 0);

  const reconRows = recon.map((r) => ({ status: r.reconStatus as string, count: r._count, amount: num(r._sum.amount) }));
  const reconTotal = reconRows.reduce((n, r) => n + r.count, 0);
  const reconMatched = reconRows.filter((r) => r.status === "MATCHED" || r.status === "PARTIALLY_MATCHED").reduce((n, r) => n + r.count, 0);

  return {
    revenue, totalExpenses, grossProfit: r2(revenue - stock), netProfit: r2(revenue - totalExpenses),
    margin: revenue > 0 ? Math.round(((revenue - totalExpenses) / revenue) * 1000) / 10 : 0,
    channels, expenses, incomeSources, reconRows, byAccount,
    reconRate: reconTotal ? Math.round((reconMatched / reconTotal) * 1000) / 10 : 0, reconTotal,
  };
}

/** Open invoices as of now, oldest due date first. */
export async function getReceivables(businessId: string) {
  const rows = await prisma.invoice.findMany({
    where: { businessId, status: { in: ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] } }, orderBy: { dueDate: "asc" }, take: 5000,
    select: { invoiceNumber: true, issueDate: true, dueDate: true, total: true, amountPaid: true, status: true, customer: { select: { name: true, phone: true } } },
  });
  const now = Date.now();
  const list = rows.map((i) => ({
    number: i.invoiceNumber, customer: i.customer?.name ?? "-", phone: i.customer?.phone ?? "", issued: i.issueDate, due: i.dueDate, status: i.status as string,
    total: num(i.total), paid: num(i.amountPaid), balance: r2(num(i.total) - num(i.amountPaid)),
    daysOverdue: Math.max(0, Math.floor((now - i.dueDate.getTime()) / 864e5)),
  }));
  const bucket = (min: number, max: number) => r2(list.filter((i) => i.daysOverdue >= min && i.daysOverdue <= max).reduce((n, i) => n + i.balance, 0));
  return {
    rows: list, total: r2(list.reduce((n, i) => n + i.balance, 0)),
    aging: { current: r2(list.filter((i) => i.daysOverdue === 0).reduce((n, i) => n + i.balance, 0)), d1_30: bucket(1, 30), d31_60: bucket(31, 60), d61_plus: bucket(61, 99999) },
  };
}

export async function getTransactionsForExport(businessId: string, range: Range, reconOnly = false) {
  const rows = await prisma.transaction.findMany({
    where: { businessId, transactionDate: { gte: range.from, lte: range.to }, ...(reconOnly ? { type: "INCOME" as const, status: "SUCCESSFUL" as const, channel: { not: "CASH" as const } } : {}) },
    orderBy: { transactionDate: "asc" }, take: 10000,
    select: { transactionDate: true, reference: true, type: true, channel: true, status: true, reconStatus: true, amount: true, description: true, voidReason: true, bankAccount: { select: { bankName: true, nickname: true } } },
  });
  return rows.map((t) => ({ ...t, amount: num(t.amount) }));
}
