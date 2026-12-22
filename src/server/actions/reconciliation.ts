"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireActionContext } from "@/server/session";
import { logAudit } from "@/server/audit";
import { ActionError, toResult } from "@/server/action-utils";
import { importStatement, reconcile, decideMatch, manualMatch, type MatchDecision } from "@/server/services/reconciliation";
import type { ActionResult } from "@/server/actions/auth";

const MAX_BYTES = 900 * 1024;
type WithMessage = ActionResult & { message?: string };

export async function importStatementAction(formData: FormData): Promise<WithMessage> {
  try {
    const ctx = await requireActionContext("reconciliation:run");
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) throw new ActionError("Choose a CSV file to upload.");
    if (!file.name.toLowerCase().endsWith(".csv")) throw new ActionError("Only .csv files are supported.");
    if (file.size > MAX_BYTES) throw new ActionError("The file is too large. Split it into smaller statements (under 900 KB).");
    let bankName = String(formData.get("bankName") ?? "").trim().slice(0, 60) || null;
    const accountId = String(formData.get("bankAccountId") ?? "");
    let bankAccountId: string | null = null;
    if (accountId) {
      const acct = await prisma.bankAccount.findFirst({ where: { id: accountId, businessId: ctx.businessId }, select: { id: true, bankName: true } });
      if (!acct) throw new ActionError("Bank account not found.");
      bankAccountId = acct.id;
      bankName = acct.bankName;
    }

    const imp = await importStatement({ businessId: ctx.businessId, userId: ctx.user.id, fileName: file.name.slice(0, 120), bankName, bankAccountId, text: await file.text() });
    await logAudit({
      businessId: ctx.businessId, userId: ctx.user.id, action: "STATEMENT_IMPORTED", entity: "BankStatementImport", entityId: imp.importId,
      details: { fileName: file.name, inserted: imp.inserted, alreadyImported: imp.alreadyImported, duplicatesInFile: imp.duplicatesInFile, skippedDebits: imp.skippedDebits, rowErrors: imp.errors.length },
    });
    const run = await reconcile({ businessId: ctx.businessId, userId: ctx.user.id, importId: imp.importId, notes: `Automatic run after importing ${file.name}` });
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "RECONCILIATION_RUN", entity: "Reconciliation", entityId: run.runId, details: run });
    revalidatePath("/dashboard", "layout");

    const parts = [
      `${imp.inserted} new rows imported`,
      imp.alreadyImported ? `${imp.alreadyImported} already imported before` : "",
      imp.skippedDebits ? `${imp.skippedDebits} debit rows skipped` : "",
      imp.errors.length ? `${imp.errors.length} rows could not be read (first: line ${imp.errors[0].line}, ${imp.errors[0].message})` : "",
      `${run.autoMatched} matched automatically`, `${run.needsReview} need review`,
    ].filter(Boolean);
    return { ok: true, message: parts.join(" · ") };
  } catch (e) {
    return toResult(e);
  }
}

export async function rerunReconciliationAction(): Promise<WithMessage> {
  try {
    const ctx = await requireActionContext("reconciliation:run");
    const run = await reconcile({ businessId: ctx.businessId, userId: ctx.user.id, notes: "Manual re-run" });
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "RECONCILIATION_RUN", entity: "Reconciliation", entityId: run.runId, details: run });
    revalidatePath("/dashboard", "layout");
    return { ok: true, message: `${run.autoMatched} matched automatically, ${run.needsReview} need review.` };
  } catch (e) {
    return toResult(e);
  }
}

const AUDIT: Record<MatchDecision, string> = { approve: "MATCH_APPROVED", reject: "MATCH_REJECTED", dispute: "MATCH_DISPUTED" };

export async function decideMatchAction(matchId: string, decision: MatchDecision, note?: string): Promise<ActionResult> {
  try {
    if (!["approve", "reject", "dispute"].includes(decision)) throw new ActionError("Invalid decision.");
    const ctx = await requireActionContext("reconciliation:approve");
    const res = await decideMatch({ businessId: ctx.businessId, userId: ctx.user.id, matchId, decision, note: note?.slice(0, 300) });
    await logAudit({
      businessId: ctx.businessId, userId: ctx.user.id, action: AUDIT[decision], entity: "ReconciliationMatch", entityId: matchId,
      details: { resultStatus: res.status, reference: res.reference, amount: res.amount, note: note?.slice(0, 300) ?? null },
    });
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return toResult(e);
  }
}

export async function manualMatchAction(recordId: string, transactionId: string, note?: string): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext("reconciliation:approve");
    const res = await manualMatch({ businessId: ctx.businessId, userId: ctx.user.id, recordId, transactionId, note: note?.slice(0, 300) });
    await logAudit({
      businessId: ctx.businessId, userId: ctx.user.id, action: "MATCH_MANUAL", entity: "BankStatementRecord", entityId: recordId,
      details: { transactionId, resultStatus: res.status, reference: res.reference },
    });
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return toResult(e);
  }
}
