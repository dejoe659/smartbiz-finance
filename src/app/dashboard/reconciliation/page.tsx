import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { can } from "@/lib/permissions";
import { getReconciliationOverview } from "@/server/services/reconciliation";
import { formatNaira, formatDate, formatDateTime } from "@/lib/format";
import { channelLabel } from "@/validations/transaction";
import { getBankAccountOptions } from "@/server/services/bank-accounts";
import { ImportForm, RerunButton, MatchActions, ManualMatch } from "@/components/reconciliation/controls";

export const metadata = { title: "Reconciliation | SmartBiz Finance" };

const card = "rounded-2xl bg-white p-5 shadow-sm";
const Kpi = ({ label, value, hint, tone = "" }: { label: string; value: string | number; hint?: string; tone?: string }) => (
  <div className={card}>
    <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
    <p className={`mt-1 text-2xl font-bold ${tone || "text-navy"}`}>{value}</p>
    {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
  </div>
);

export default async function ReconciliationPage() {
  const { business, role, businessId } = await requireBusinessContext("reconciliation:run");
  const canApprove = can(role, "reconciliation:approve");
  const [o, bankAccounts] = await Promise.all([getReconciliationOverview(businessId), getBankAccountOptions(businessId)]);
  const k = o.kpis;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy">Reconciliation</h1>
          <p className="mt-1 text-sm text-slate-600">Compare the payments you recorded with your bank statement. Only non-cash income can appear on a statement.</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/dashboard/reconciliation/history" className="text-sm text-electric hover:underline">History</Link>
          <RerunButton />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Match rate" value={`${k.matchRate}%`} hint={`${k.matchedLedger} of ${k.totalLedger} bank-type payments`} tone="text-emerald-700" />
        <Kpi label="Needs review" value={k.pendingReview} hint="Waiting for a person to decide" tone="text-blue-700" />
        <Kpi label="Payments not on a statement" value={k.unmatchedLedger} hint={formatNaira(k.unmatchedLedgerAmount)} tone="text-amber-700" />
        <Kpi label="Statement rows unmatched" value={k.unmatchedStatement} hint={`${k.statementRows} rows imported · ${k.runs} runs`} tone="text-amber-700" />
      </div>

      <ImportForm sampleHref={business.id === "demo_biz" ? "/sample-bank-statement.csv" : undefined} accounts={bankAccounts} />

      <section className={card}>
        <h2 className="font-semibold text-navy">Review queue ({o.review.length}{k.pendingReview > o.review.length ? ` of ${k.pendingReview}` : ""})</h2>
        <p className="mt-1 text-sm text-slate-600">The system is not sure about these. Check each pair, then approve or reject.</p>
        {o.review.length === 0 ? <p className="mt-4 text-sm text-slate-500">Nothing waiting for review.</p> : (
          <div className="mt-4 space-y-4">
            {o.review.map((m) => (
              <div key={m.id} className="rounded-xl border border-slate-200 p-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">Bank statement</p>
                    <p className="font-medium">{formatNaira(m.rec.amount)} · {formatDate(m.rec.date)}</p>
                    <p className="text-sm text-slate-600">Ref: {m.rec.reference ?? "none"}</p>
                    <p className="text-xs text-slate-500">{m.rec.narration}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">Your records</p>
                    {m.tx && (<>
                      <p className="font-medium">{formatNaira(m.tx.amount)} · {formatDate(m.tx.date)}</p>
                      <p className="text-sm text-slate-600">Ref: <Link className="text-electric hover:underline" href={`/dashboard/transactions/${m.tx.id}`}>{m.tx.reference}</Link> · {channelLabel[m.tx.channel] ?? m.tx.channel}</p>
                    </>)}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-sm"><span className="font-semibold">{m.confidence}% confidence</span></p>
                    <ul className="mt-1 list-disc pl-5 text-xs text-slate-600">{m.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                  </div>
                  <MatchActions matchId={m.id} canApprove={canApprove} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className={card}>
        <h2 className="font-semibold text-navy">Statement rows with no match ({k.unmatchedStatement})</h2>
        <p className="mt-1 text-sm text-slate-600">Money reached your account but no recorded payment fits. It may be unrecorded income, or a payment recorded with a different amount or date.</p>
        {o.unmatchedRecords.length === 0 ? <p className="mt-4 text-sm text-slate-500">None.</p> : (
          <div className="mt-4 divide-y">
            {o.unmatchedRecords.map((r) => (
              <div key={r.id} className="space-y-2 py-3">
                <p className="text-sm"><span className="font-medium">{formatNaira(r.amount)}</span> · {formatDate(r.date)} · Ref {r.reference ?? "none"}</p>
                <p className="text-xs text-slate-500">{r.narration}</p>
                <ManualMatch recordId={r.id} suggestions={r.suggestions} canApprove={canApprove} />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className={card}>
        <h2 className="font-semibold text-navy">Recorded payments not found on a statement ({k.unmatchedLedger})</h2>
        {o.unmatchedLedger.length === 0 ? <p className="mt-4 text-sm text-slate-500">None.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">Date</th><th>Reference</th><th>Channel</th><th>Payer</th><th className="text-right">Amount</th></tr></thead>
              <tbody className="divide-y">
                {o.unmatchedLedger.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2">{formatDate(t.date)}</td>
                    <td><Link className="text-electric hover:underline" href={`/dashboard/transactions/${t.id}`}>{t.reference}</Link></td>
                    <td>{channelLabel[t.channel] ?? t.channel}</td><td>{t.party ?? "-"}</td>
                    <td className="text-right">{formatNaira(t.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {(o.disputed.length > 0 || o.duplicateTx.length > 0 || o.duplicateRecords.length > 0) && (
        <section className={card}>
          <h2 className="font-semibold text-navy">Disputes and duplicates</h2>
          {o.disputed.map((m) => (
            <div key={m.id} className="mt-3 rounded-xl border border-red-200 p-3 text-sm">
              <p><span className="font-medium">Disputed:</span> {formatNaira(m.rec.amount)} on the statement vs {m.tx ? `${m.tx.reference} (${formatNaira(m.tx.amount)})` : "-"}</p>
              {m.note && <p className="text-xs text-slate-600">{m.note}</p>}
              <div className="mt-2"><MatchActions matchId={m.id} canApprove={canApprove} disputed /></div>
            </div>
          ))}
          {o.duplicateTx.length > 0 && (
            <div className="mt-3">
              <p className="text-sm font-medium">Recorded payments that look duplicated</p>
              <ul className="mt-1 text-sm text-slate-600">{o.duplicateTx.map((t) => <li key={t.id}><Link className="text-electric hover:underline" href={`/dashboard/transactions/${t.id}`}>{t.reference}</Link> · {formatNaira(t.amount)} · {formatDate(t.date)}. Void it if it was entered twice.</li>)}</ul>
            </div>
          )}
          {o.duplicateRecords.length > 0 && (
            <div className="mt-3">
              <p className="text-sm font-medium">Repeated statement rows</p>
              <ul className="mt-1 text-sm text-slate-600">{o.duplicateRecords.map((r) => <li key={r.id}>{r.reference ?? "no ref"} · {formatNaira(r.amount)} · {formatDate(r.date)}. Same row appeared more than once in the file.</li>)}</ul>
            </div>
          )}
        </section>
      )}

      <section className={card}>
        <h2 className="font-semibold text-navy">Recent imports</h2>
        {o.imports.length === 0 ? <p className="mt-3 text-sm text-slate-500">No statement imported yet.</p> : (
          <ul className="mt-2 divide-y text-sm">
            {o.imports.map((i) => <li key={i.id} className="flex justify-between py-2"><span>{i.fileName}{i.bankName ? ` · ${i.bankName}` : ""}</span><span className="text-slate-500">{i.rowCount} rows · {formatDateTime(i.createdAt)}</span></li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
