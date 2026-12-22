import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { CHANNELS, TX_STATUSES, RECON_STATUSES, TX_TYPES, parseLagosDate } from "@/validations/transaction";

export const PAGE_SIZE = 20;

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const oneOf = <T extends readonly string[]>(list: T, v: string): T[number] | undefined => (list as readonly string[]).includes(v) ? (v as T[number]) : undefined;

export function parseFilters(sp: SP) {
  const from = parseLagosDate(one(sp.from));
  const to = parseLagosDate(one(sp.to), true);
  return {
    q: one(sp.q).trim().slice(0, 80),
    type: oneOf(TX_TYPES, one(sp.type)),
    channel: oneOf(CHANNELS, one(sp.channel)),
    status: oneOf(TX_STATUSES, one(sp.status)),
    recon: oneOf(RECON_STATUSES, one(sp.recon)),
    account: one(sp.account).slice(0, 40),
    fromRaw: from ? one(sp.from) : "",
    toRaw: to ? one(sp.to) : "",
    from: from ? new Date(`${one(sp.from)}T00:00:00+01:00`) : undefined,
    to: to ?? undefined,
    sort: one(sp.sort) === "amount" ? ("amount" as const) : ("transactionDate" as const),
    dir: one(sp.dir) === "asc" ? ("asc" as const) : ("desc" as const),
    page: Math.max(1, Math.floor(Number(one(sp.page))) || 1),
  };
}
export type TxFilters = ReturnType<typeof parseFilters>;

/** `onlyUserId` limits a cashier to the transactions they recorded. */
export async function listTransactions(businessId: string, onlyUserId: string | null, f: TxFilters) {
  const contains = { contains: f.q, mode: "insensitive" as const };
  const where: Prisma.TransactionWhereInput = {
    businessId,
    ...(onlyUserId ? { recordedById: onlyUserId } : {}),
    ...(f.type ? { type: f.type } : {}),
    ...(f.channel ? { channel: f.channel } : {}),
    ...(f.status ? { status: f.status } : {}),
    ...(f.recon ? { reconStatus: f.recon } : {}),
    ...(f.account ? { bankAccountId: f.account === "none" ? null : f.account } : {}),
    ...(f.from || f.to ? { transactionDate: { ...(f.from ? { gte: f.from } : {}), ...(f.to ? { lte: f.to } : {}) } } : {}),
    ...(f.q
      ? {
          OR: [
            { reference: contains },
            { description: contains },
            { payment: { is: { payerName: contains } } },
            { payment: { is: { customer: { is: { name: contains } } } } },
            { income: { is: { customer: { is: { name: contains } } } } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      orderBy: [{ [f.sort]: f.dir }, { createdAt: "desc" }],
      skip: (f.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true, reference: true, type: true, amount: true, channel: true, status: true, reconStatus: true,
        description: true, transactionDate: true,
        payment: { select: { payerName: true, customer: { select: { name: true } }, invoice: { select: { invoiceNumber: true } } } },
        income: { select: { category: true, customer: { select: { name: true } } } },
        expense: { select: { category: { select: { name: true } } } },
      },
    }),
  ]);

  return {
    total,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    rows: rows.map((r) => ({
      id: r.id, reference: r.reference, type: r.type, amount: Number(r.amount), channel: r.channel, status: r.status,
      reconStatus: r.reconStatus, transactionDate: r.transactionDate,
      party: r.payment?.customer?.name ?? r.payment?.payerName ?? r.income?.customer?.name ?? null,
      detail: r.payment?.invoice?.invoiceNumber ?? r.income?.category ?? r.expense?.category?.name ?? r.description ?? null,
    })),
  };
}

export async function getTransactionDetail(businessId: string, id: string, onlyUserId: string | null) {
  const t = await prisma.transaction.findFirst({
    where: { id, businessId, ...(onlyUserId ? { recordedById: onlyUserId } : {}) },
    include: {
      payment: { include: { customer: { select: { name: true } }, invoice: { select: { id: true, invoiceNumber: true, total: true, amountPaid: true } } } },
      income: { include: { customer: { select: { name: true } } } },
      expense: { include: { category: { select: { name: true } }, supplier: { select: { name: true } } } },
      bankAccount: { select: { bankName: true, nickname: true, accountNumber: true, isActive: true } },
    },
  });
  if (!t) return null;
  const history = await prisma.auditLog.findMany({
    where: { businessId, entity: "Transaction", entityId: id },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { name: true } } },
  });
  return { t, history };
}

export async function getPaymentFormOptions(businessId: string) {
  const [customers, invoices] = await Promise.all([
    prisma.customer.findMany({ where: { businessId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.invoice.findMany({
      where: { businessId, status: { in: ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] } },
      orderBy: { issueDate: "desc" },
      select: { id: true, invoiceNumber: true, total: true, amountPaid: true, customer: { select: { name: true } } },
    }),
  ]);
  return {
    customers,
    invoices: invoices.map((i) => ({
      id: i.id,
      label: `${i.invoiceNumber}${i.customer ? ` · ${i.customer.name}` : ""}`,
      balance: Math.round((Number(i.total) - Number(i.amountPaid)) * 100) / 100,
    })),
  };
}
