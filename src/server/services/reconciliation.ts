import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { ActionError } from "@/server/action-utils";
import { round2 } from "@/lib/invoice";
import { parseStatement } from "@/lib/reconciliation/csv";
import { assignMatches, findLedgerDuplicates, suggestFor, type LedgerEntry, type StatementRow } from "@/lib/reconciliation/engine";

const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Ledger entries a bank statement could contain: successful, non-cash income. */
const eligibleWhere = (businessId: string) => ({
  businessId, type: "INCOME" as const, status: "SUCCESSFUL" as const, channel: { not: "CASH" as const },
});

type LedgerRow = {
  id: string; reference: string; amount: unknown; transactionDate: Date;
  payment: { payerName: string | null; customer: { name: string } | null } | null;
};
const toLedger = (t: LedgerRow): LedgerEntry => ({
  id: t.id, reference: t.reference, amount: Number(t.amount), date: t.transactionDate,
  party: t.payment?.payerName || t.payment?.customer?.name || null,
});
const ledgerSelect = {
  id: true, reference: true, amount: true, transactionDate: true,
  payment: { select: { payerName: true, customer: { select: { name: true } } } },
} as const;

export async function importStatement(opts: { businessId: string; userId: string; fileName: string; bankName: string | null; bankAccountId?: string | null; text: string }) {
  const parsed = parseStatement(opts.text);
  if (parsed.fatal) throw new ActionError(parsed.fatal);
  if (parsed.rows.length === 0) throw new ActionError("No credit rows were found in this file.");

  const seen = new Map<string, number>();
  const records = parsed.rows.map((r) => {
    const base = `${r.date.toISOString().slice(0, 10)}|${r.amount.toFixed(2)}|${norm(r.reference)}|${norm(r.narration)}`;
    const occurrence = seen.get(base) ?? 0;
    seen.set(base, occurrence + 1);
    return { r, occurrence, rowHash: createHash("sha256").update(`${base}|${occurrence}`).digest("hex") };
  });

  return prisma.$transaction(async (tx) => {
    const imp = await tx.bankStatementImport.create({
      data: { businessId: opts.businessId, fileName: opts.fileName, bankName: opts.bankName, bankAccountId: opts.bankAccountId ?? null, status: "PROCESSING", importedById: opts.userId },
    });
    const created = await tx.bankStatementRecord.createMany({
      data: records.map(({ r, occurrence, rowHash }) => ({
        businessId: opts.businessId, importId: imp.id, reference: r.reference, amount: r.amount, narration: r.narration,
        valueDate: r.date, rowHash, status: occurrence > 0 ? ("DUPLICATE" as const) : ("UNMATCHED" as const),
      })),
      skipDuplicates: true,
    });
    await tx.bankStatementImport.update({ where: { id: imp.id }, data: { rowCount: created.count, status: "COMPLETED" } });
    return {
      importId: imp.id, inserted: created.count, alreadyImported: records.length - created.count,
      duplicatesInFile: records.filter((x) => x.occurrence > 0).length, skippedDebits: parsed.skippedDebits, errors: parsed.errors,
    };
  }, { timeout: 60000, maxWait: 10000 });
}

/**
 * Matches statement rows to ledger entries. A row from a statement tagged with a bank account is only compared with payments
 * recorded against that account or against no account; rows with no account are compared with everything left over.
 * With no accounts in use this is exactly one assignMatches call.
 */
function assignByAccount(
  rows: { row: StatementRow; accountId: string | null }[],
  entries: { entry: LedgerEntry; accountId: string | null }[],
  rejected: Set<string>,
) {
  const used = new Set<string>();
  const matches: ReturnType<typeof assignMatches>["matches"] = [];
  const unmatchedRecordIds: string[] = [];
  const accountIds = [...new Set(rows.map((r) => r.accountId).filter((a): a is string => !!a))];
  for (const group of [...accountIds, null]) {
    const groupRows = rows.filter((r) => r.accountId === group).map((r) => r.row);
    if (groupRows.length === 0) continue;
    const pool = entries.filter((e) => !used.has(e.entry.id) && (group === null || e.accountId === null || e.accountId === group)).map((e) => e.entry);
    const res = assignMatches(groupRows, pool, rejected);
    for (const m of res.matches) used.add(m.transactionId);
    matches.push(...res.matches);
    unmatchedRecordIds.push(...res.unmatchedRecordIds);
  }
  const unmatchedLedgerIds = entries.map((e) => e.entry.id).filter((id) => !used.has(id));
  return { matches, unmatchedRecordIds, unmatchedLedgerIds };
}

export async function reconcile(opts: { businessId: string; userId: string; importId?: string | null; notes?: string }) {
  const { businessId } = opts;
  const [recs, ledgerRows, rejectedRows] = await Promise.all([
    prisma.bankStatementRecord.findMany({ where: { businessId, status: "UNMATCHED" }, include: { import: { select: { bankAccountId: true } } }, take: 5000 }),
    prisma.transaction.findMany({ where: { ...eligibleWhere(businessId), reconStatus: "UNMATCHED" }, select: { ...ledgerSelect, bankAccountId: true }, take: 5000 }),
    prisma.reconciliationMatch.findMany({
      where: { reconciliation: { businessId }, status: "UNMATCHED", transactionId: { not: null } },
      select: { recordId: true, transactionId: true },
    }),
  ]);
  const records: StatementRow[] = recs.map((r) => ({
    id: r.id, reference: r.reference, amount: Number(r.amount), date: r.valueDate, narration: r.narration, payer: r.payerName,
  }));
  const ledger = ledgerRows.map(toLedger);
  const rejected = new Set<string>(rejectedRows.map((m: { recordId: string; transactionId: string | null }) => `${m.recordId}|${m.transactionId}`));
  const result = assignByAccount(
    records.map((r, i) => ({ row: r, accountId: recs[i].import?.bankAccountId ?? null })),
    ledger.map((l, i) => ({ entry: l, accountId: ledgerRows[i].bankAccountId ?? null })),
    rejected,
  );
  const dupes = findLedgerDuplicates(ledger);
  const dupIds = result.unmatchedLedgerIds.filter((id) => dupes.has(id));

  const auto = result.matches.filter((m) => m.auto);
  const review = result.matches.filter((m) => !m.auto);

  const summary = await prisma.$transaction(async (tx) => {
    const run = await tx.reconciliation.create({
      data: {
        businessId, importId: opts.importId ?? null, runById: opts.userId, totalRecords: records.length,
        matchedCount: auto.length, unmatchedCount: result.unmatchedRecordIds.length, notes: opts.notes ?? "Automatic run",
      },
    });
    if (result.matches.length) {
      await tx.reconciliationMatch.createMany({
        data: result.matches.map((m) => ({
          reconciliationId: run.id, transactionId: m.transactionId, recordId: m.recordId,
          status: m.auto ? ("MATCHED" as const) : ("PENDING_REVIEW" as const),
          confidence: m.confidence, matchedAmount: m.matchedAmount, reasons: m.reasons.join("; "),
          ...(m.auto ? { reviewedAt: new Date(), decisionNote: "Auto-matched: reference, amount and date agree" } : {}),
        })),
      });
    }
    const setStatus = async (txIds: string[], recIds: string[], status: "MATCHED" | "PENDING_REVIEW") => {
      if (!txIds.length) return;
      const u = await tx.transaction.updateMany({ where: { id: { in: txIds }, businessId, reconStatus: "UNMATCHED" }, data: { reconStatus: status } });
      if (u.count !== txIds.length) throw new ActionError("Payments changed while reconciling. Please run it again.");
      await tx.bankStatementRecord.updateMany({ where: { id: { in: recIds }, businessId, status: "UNMATCHED" }, data: { status } });
    };
    await setStatus(auto.map((m) => m.transactionId), auto.map((m) => m.recordId), "MATCHED");
    await setStatus(review.map((m) => m.transactionId), review.map((m) => m.recordId), "PENDING_REVIEW");
    if (dupIds.length) await tx.transaction.updateMany({ where: { id: { in: dupIds }, businessId, reconStatus: "UNMATCHED" }, data: { reconStatus: "DUPLICATE" } });

    const unmatchedRows = result.unmatchedRecordIds.length;
    const unmatchedLedger = result.unmatchedLedgerIds.length - dupIds.length;
    await tx.notification.create({
      data: {
        businessId, type: "RECONCILIATION_SUCCESS", title: "Reconciliation finished",
        message: `${auto.length} matched automatically, ${review.length} need your review.`,
      },
    });
    if (unmatchedRows + unmatchedLedger > 0) {
      await tx.notification.create({
        data: {
          businessId, type: "UNMATCHED_PAYMENT", title: "Unmatched items",
          message: `${unmatchedRows} statement rows and ${unmatchedLedger} recorded payments have no match yet.`,
        },
      });
    }
    if (dupIds.length) {
      await tx.notification.create({
        data: { businessId, type: "DUPLICATE_TRANSACTION", title: "Possible duplicate payments", message: `${dupIds.length} recorded payments look like duplicates.` },
      });
    }
    return { runId: run.id, autoMatched: auto.length, needsReview: review.length, unmatchedRows, unmatchedLedger, duplicates: dupIds.length, statementRows: records.length };
  }, { timeout: 60000, maxWait: 10000 });

  return summary;
}

export type MatchDecision = "approve" | "reject" | "dispute";

/** Applies a human decision to a pending match. Everything is checked against the business and the current status. */
export async function decideMatch(opts: { businessId: string; userId: string; matchId: string; decision: MatchDecision; note?: string }) {
  return prisma.$transaction(async (tx) => {
    const m = await tx.reconciliationMatch.findFirst({
      where: { id: opts.matchId, reconciliation: { businessId: opts.businessId } },
      include: { transaction: true, record: true },
    });
    if (!m || !m.transaction) throw new ActionError("Match not found.");
    if (m.status !== "PENDING_REVIEW" && !(opts.decision !== "approve" && m.status === "DISPUTED")) {
      throw new ActionError("This match has already been decided.");
    }
    const txAmount = Number(m.transaction.amount);
    const recAmount = Number(m.record.amount);
    let status: "MATCHED" | "PARTIALLY_MATCHED" | "UNMATCHED" | "DISPUTED";
    let matchedAmount = Number(m.matchedAmount);

    if (opts.decision === "approve") {
      if (recAmount > txAmount + 0.005) throw new ActionError("The statement amount is higher than the recorded payment. Correct the payment first.");
      matchedAmount = round2(Math.min(recAmount, txAmount));
      status = recAmount < txAmount - 0.005 ? "PARTIALLY_MATCHED" : "MATCHED";
    } else if (opts.decision === "reject") {
      status = "UNMATCHED";
    } else {
      status = "DISPUTED";
    }

    await tx.reconciliationMatch.update({
      where: { id: m.id },
      data: { status, matchedAmount, reviewedById: opts.userId, reviewedAt: new Date(), decisionNote: opts.note?.trim() || (opts.decision === "reject" ? "Rejected by reviewer" : null) },
    });
    await tx.transaction.update({ where: { id: m.transaction.id }, data: { reconStatus: status } });
    await tx.bankStatementRecord.update({ where: { id: m.recordId }, data: { status } });
    return { status, reference: m.transaction.reference, amount: recAmount };
  }, { timeout: 30000 });
}

/** A person pairs a statement row with a recorded payment themselves. */
export async function manualMatch(opts: { businessId: string; userId: string; recordId: string; transactionId: string; note?: string }) {
  return prisma.$transaction(async (tx) => {
    const [rec, t] = await Promise.all([
      tx.bankStatementRecord.findFirst({ where: { id: opts.recordId, businessId: opts.businessId } }),
      tx.transaction.findFirst({ where: { id: opts.transactionId, ...eligibleWhere(opts.businessId) } }),
    ]);
    if (!rec || !t) throw new ActionError("Statement row or payment not found.");
    if (rec.status !== "UNMATCHED") throw new ActionError("This statement row is already handled.");
    if (t.reconStatus !== "UNMATCHED") throw new ActionError("This payment is already matched or under review.");
    const recAmount = Number(rec.amount);
    const txAmount = Number(t.amount);
    if (recAmount > txAmount + 0.005) throw new ActionError("The statement amount is higher than the recorded payment.");
    const status = recAmount < txAmount - 0.005 ? ("PARTIALLY_MATCHED" as const) : ("MATCHED" as const);

    const run = await tx.reconciliation.create({
      data: { businessId: opts.businessId, importId: rec.importId, runById: opts.userId, totalRecords: 1, matchedCount: 1, unmatchedCount: 0, notes: "Manual reconciliation" },
    });
    await tx.reconciliationMatch.create({
      data: {
        reconciliationId: run.id, transactionId: t.id, recordId: rec.id, status, confidence: 100, matchedAmount: round2(Math.min(recAmount, txAmount)),
        reasons: "Matched manually by a reviewer", reviewedById: opts.userId, reviewedAt: new Date(), decisionNote: opts.note?.trim() || null,
      },
    });
    await tx.transaction.update({ where: { id: t.id }, data: { reconStatus: status } });
    await tx.bankStatementRecord.update({ where: { id: rec.id }, data: { status } });
    return { status, reference: t.reference };
  }, { timeout: 30000 });
}

const PREVIEW_LIMIT = 50;

export async function getReconciliationOverview(businessId: string) {
  const [recCounts, txCounts, review, disputed, unmatchedRecs, ledgerRows, dupTx, dupRecs, imports, runs] = await Promise.all([
    prisma.bankStatementRecord.groupBy({ by: ["status"], where: { businessId }, _count: true }),
    prisma.transaction.groupBy({ by: ["reconStatus"], where: eligibleWhere(businessId), _count: true, _sum: { amount: true } }),
    prisma.reconciliationMatch.findMany({
      where: { reconciliation: { businessId }, status: "PENDING_REVIEW" },
      include: { transaction: { select: { id: true, reference: true, amount: true, channel: true, transactionDate: true } }, record: true },
      orderBy: { confidence: "desc" }, take: PREVIEW_LIMIT,
    }),
    prisma.reconciliationMatch.findMany({
      where: { reconciliation: { businessId }, status: "DISPUTED" },
      include: { transaction: { select: { id: true, reference: true, amount: true, channel: true, transactionDate: true } }, record: true },
      orderBy: { reviewedAt: "desc" }, take: PREVIEW_LIMIT,
    }),
    prisma.bankStatementRecord.findMany({ where: { businessId, status: "UNMATCHED" }, orderBy: { valueDate: "desc" }, take: PREVIEW_LIMIT }),
    prisma.transaction.findMany({
      where: { ...eligibleWhere(businessId), reconStatus: "UNMATCHED" }, select: { ...ledgerSelect, channel: true, description: true },
      orderBy: { transactionDate: "desc" }, take: 500,
    }),
    prisma.transaction.findMany({ where: { ...eligibleWhere(businessId), reconStatus: "DUPLICATE" }, select: { id: true, reference: true, amount: true, transactionDate: true }, take: PREVIEW_LIMIT }),
    prisma.bankStatementRecord.findMany({ where: { businessId, status: "DUPLICATE" }, orderBy: { valueDate: "desc" }, take: PREVIEW_LIMIT }),
    prisma.bankStatementImport.findMany({ where: { businessId }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.reconciliation.count({ where: { businessId } }),
  ]);

  const ledger = ledgerRows.map(toLedger);
  const byId = new Map<string, LedgerEntry>(ledger.map((t) => [t.id, t]));
  const unmatchedRecords = unmatchedRecs.map((r) => {
    const row: StatementRow = { id: r.id, reference: r.reference, amount: Number(r.amount), date: r.valueDate, narration: r.narration, payer: r.payerName };
    return {
      id: r.id, reference: r.reference, amount: Number(r.amount), date: r.valueDate, narration: r.narration,
      suggestions: suggestFor(row, ledger).map((s) => ({
        transactionId: s.transactionId, confidence: s.confidence, reasons: s.reasons,
        reference: byId.get(s.transactionId)!.reference, amount: byId.get(s.transactionId)!.amount, date: byId.get(s.transactionId)!.date,
      })),
    };
  });

  const count = (arr: { status?: string; reconStatus?: string; _count: number }[], key: string) =>
    arr.find((x) => (x.status ?? x.reconStatus) === key)?._count ?? 0;
  const totalLedger = txCounts.reduce((n, x) => n + x._count, 0);
  const matchedLedger = count(txCounts, "MATCHED") + count(txCounts, "PARTIALLY_MATCHED");
  const sumFor = (key: string) => Number(txCounts.find((x) => x.reconStatus === key)?._sum.amount ?? 0);

  return {
    kpis: {
      totalLedger, matchedLedger,
      matchRate: totalLedger ? Math.round((matchedLedger / totalLedger) * 1000) / 10 : 0,
      pendingReview: count(txCounts, "PENDING_REVIEW"),
      unmatchedLedger: count(txCounts, "UNMATCHED"),
      unmatchedLedgerAmount: sumFor("UNMATCHED"),
      disputed: count(txCounts, "DISPUTED"),
      duplicates: count(txCounts, "DUPLICATE"),
      statementRows: recCounts.reduce((n, x) => n + x._count, 0),
      unmatchedStatement: count(recCounts, "UNMATCHED"),
      runs,
    },
    review: review.map(mapMatch),
    disputed: disputed.map(mapMatch),
    unmatchedRecords,
    unmatchedLedger: ledgerRows.slice(0, PREVIEW_LIMIT).map((t) => ({
      id: t.id, reference: t.reference, amount: Number(t.amount), date: t.transactionDate, channel: t.channel, party: toLedger(t).party,
    })),
    duplicateTx: dupTx.map((t) => ({ id: t.id, reference: t.reference, amount: Number(t.amount), date: t.transactionDate })),
    duplicateRecords: dupRecs.map((r) => ({ id: r.id, reference: r.reference, amount: Number(r.amount), date: r.valueDate, narration: r.narration })),
    imports,
  };
}

type MatchWithRels = Awaited<ReturnType<typeof prisma.reconciliationMatch.findMany<{
  include: { transaction: { select: { id: true; reference: true; amount: true; channel: true; transactionDate: true } }; record: true };
}>>>[number];

function mapMatch(m: MatchWithRels) {
  return {
    id: m.id, confidence: Number(m.confidence), reasons: (m.reasons ?? "").split("; ").filter(Boolean), note: m.decisionNote,
    tx: m.transaction ? { id: m.transaction.id, reference: m.transaction.reference, amount: Number(m.transaction.amount), channel: m.transaction.channel, date: m.transaction.transactionDate } : null,
    rec: { id: m.record.id, reference: m.record.reference, amount: Number(m.record.amount), date: m.record.valueDate, narration: m.record.narration },
  };
}

export async function getHistory(businessId: string, page: number) {
  const take = 15;
  const [total, runs, decisions] = await Promise.all([
    prisma.reconciliation.count({ where: { businessId } }),
    prisma.reconciliation.findMany({
      where: { businessId }, orderBy: { createdAt: "desc" }, take, skip: (page - 1) * take,
      include: { import: { select: { fileName: true } }, _count: { select: { matches: true } } },
    }),
    prisma.reconciliationMatch.findMany({
      where: { reconciliation: { businessId }, reviewedById: { not: null } }, orderBy: { reviewedAt: "desc" }, take: 20,
      include: { transaction: { select: { reference: true } }, record: { select: { reference: true, amount: true } } },
    }),
  ]);
  const userIds = [...new Set([...runs.map((r) => r.runById), ...decisions.map((d) => d.reviewedById)].filter((x): x is string => !!x))];
  const users = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } });
  const name = (id: string | null) => users.find((u) => u.id === id)?.name ?? "System";
  return {
    total, pages: Math.max(1, Math.ceil(total / take)),
    runs: runs.map((r) => ({ id: r.id, date: r.createdAt, by: name(r.runById), file: r.import?.fileName ?? null, notes: r.notes, total: r.totalRecords, matched: r.matchedCount, unmatched: r.unmatchedCount, matches: r._count.matches })),
    decisions: decisions.map((d) => ({ id: d.id, date: d.reviewedAt!, by: name(d.reviewedById), status: d.status, txRef: d.transaction?.reference ?? "-", recRef: d.record.reference ?? "-", amount: Number(d.record.amount), note: d.decisionNote })),
  };
}
