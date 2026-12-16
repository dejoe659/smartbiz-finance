import "server-only";
import { prisma } from "@/lib/db";
import { APP_TIMEZONE } from "@/lib/format";

const MONTHS = 6;

function monthKeyOf(d: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIMEZONE, year: "numeric", month: "2-digit" }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  return `${y}-${m}`;
}

function lastMonthKeys(count: number) {
  const [cy, cm] = monthKeyOf(new Date()).split("-").map(Number);
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const total = cy * 12 + (cm - 1) - i;
    keys.push(`${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`);
  }
  return keys;
}

const num = (v: unknown) => (v == null ? 0 : Number(v));

export async function getDashboardData(businessId: string) {
  const keys = lastMonthKeys(MONTHS);
  const [fy, fm] = keys[0].split("-").map(Number);
  const rangeStart = new Date(Date.UTC(fy, fm - 1, 1) - 2 * 3600 * 1000);

  const [typeTotals, cogs, statusGroups, reconGroups, invoices, monthTxs, recent] = await Promise.all([
    prisma.transaction.groupBy({ by: ["type"], where: { businessId, status: "SUCCESSFUL" }, _sum: { amount: true } }),
    prisma.transaction.aggregate({
      where: { businessId, status: "SUCCESSFUL", type: "EXPENSE", expense: { is: { category: { is: { name: "Stock Purchase" } } } } },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({ by: ["status"], where: { businessId }, _count: { _all: true } }),
    // Reconciliation applies to incoming non-cash payments (they appear on bank statements).
    prisma.transaction.groupBy({
      by: ["reconStatus"],
      where: { businessId, status: "SUCCESSFUL", type: "INCOME", channel: { not: "CASH" } },
      _count: { _all: true },
    }),
    prisma.invoice.findMany({
      where: { businessId, status: { in: ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] } },
      select: { total: true, amountPaid: true },
    }),
    prisma.transaction.findMany({
      where: { businessId, status: "SUCCESSFUL", transactionDate: { gte: rangeStart } },
      select: { type: true, amount: true, transactionDate: true, expense: { select: { category: { select: { name: true } } } } },
    }),
    prisma.transaction.findMany({
      where: { businessId },
      orderBy: { transactionDate: "desc" },
      take: 8,
      select: { id: true, reference: true, type: true, amount: true, channel: true, status: true, transactionDate: true, description: true },
    }),
  ]);

  const revenue = num(typeTotals.find((t) => t.type === "INCOME")?._sum.amount);
  const expenses = num(typeTotals.find((t) => t.type === "EXPENSE")?._sum.amount);
  const costOfGoods = num(cogs._sum.amount);

  const byStatus = Object.fromEntries(statusGroups.map((s) => [s.status, s._count._all])) as Record<string, number>;
  const byRecon = Object.fromEntries(reconGroups.map((s) => [s.reconStatus, s._count._all])) as Record<string, number>;
  const totalTransactions = Object.values(byStatus).reduce((a, b) => a + b, 0);

  const monthly = keys.map((key) => ({ key, revenue: 0, expenses: 0 }));
  const categoryTotals = new Map<string, number>();
  for (const t of monthTxs) {
    const row = monthly.find((m) => m.key === monthKeyOf(t.transactionDate));
    if (!row) continue;
    const amt = num(t.amount);
    if (t.type === "INCOME") row.revenue += amt;
    else {
      row.expenses += amt;
      const name = t.expense?.category?.name ?? "Uncategorised";
      categoryTotals.set(name, (categoryTotals.get(name) ?? 0) + amt);
    }
  }

  const monthLabel = (key: string) => {
    const [y, m] = key.split("-").map(Number);
    return new Intl.DateTimeFormat("en-NG", { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  };

  return {
    revenue,
    expenses,
    grossProfit: revenue - costOfGoods,
    netProfit: revenue - expenses,
    totalTransactions,
    successful: byStatus.SUCCESSFUL ?? 0,
    pending: byStatus.PENDING ?? 0,
    failed: byStatus.FAILED ?? 0,
    unmatched: byRecon.UNMATCHED ?? 0,
    reconciled: byRecon.MATCHED ?? 0,
    recon: byRecon,
    outstanding: invoices.reduce((s, i) => s + (num(i.total) - num(i.amountPaid)), 0),
    outstandingCount: invoices.length,
    monthly: monthly.map((m) => ({ month: monthLabel(m.key), revenue: m.revenue, expenses: m.expenses, profit: m.revenue - m.expenses })),
    categories: [...categoryTotals.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
    recent: recent.map((r) => ({ ...r, amount: num(r.amount) })),
  };
}
