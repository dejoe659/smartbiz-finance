import "server-only";
import { prisma } from "@/lib/db";
import { ActionError } from "@/server/action-utils";

type Db = Pick<typeof prisma, "bankAccount">;

export async function listBankAccounts(businessId: string, opts: { activeOnly?: boolean } = {}) {
  const rows = await prisma.bankAccount.findMany({
    where: { businessId, ...(opts.activeOnly ? { isActive: true } : {}) },
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
    select: { id: true, bankName: true, accountName: true, accountNumber: true, nickname: true, isActive: true, createdAt: true, _count: { select: { transactions: true, imports: true } } },
  });
  return rows.map((a) => ({ ...a, uses: a._count.transactions + a._count.imports }));
}

/** Options for forms: only active accounts, with the number already shortened to its last four digits. */
export async function getBankAccountOptions(businessId: string) {
  const rows = await listBankAccounts(businessId, { activeOnly: true });
  return rows.map((a) => ({ id: a.id, bankName: a.bankName, nickname: a.nickname, accountNumber: a.accountNumber.slice(-4) }));
}

/**
 * Checks that a chosen account belongs to this business and is active.
 * Cash has no bank account, so it always resolves to null.
 */
export async function resolveBankAccountId(db: Db, businessId: string, id: string | undefined, channel: string) {
  if (!id || channel === "CASH") return null;
  const acct = await db.bankAccount.findFirst({ where: { id, businessId }, select: { id: true, isActive: true } });
  if (!acct) throw new ActionError("Bank account not found.");
  if (!acct.isActive) throw new ActionError("That bank account is switched off. Choose another or turn it back on.");
  return acct.id;
}
