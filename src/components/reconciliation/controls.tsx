"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { importStatementAction, rerunReconciliationAction, decideMatchAction, manualMatchAction } from "@/server/actions/reconciliation";
import { inputClass } from "@/components/auth/auth-shell";
import { formatNaira, formatDate } from "@/lib/format";
import { bankAccountLabel } from "@/validations/bank-account";
import type { AccountOption } from "@/components/bank-accounts/account-select";

type R = { ok: boolean; error?: string; message?: string };

export function ImportForm({ sampleHref, accounts = [] }: { sampleHref?: string; accounts?: AccountOption[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setMsg(null);
    start(async () => {
      const res: R = await importStatementAction(data);
      setMsg({ ok: res.ok, text: res.ok ? res.message ?? "Done." : res.error ?? "Failed" });
      if (res.ok) { form.reset(); router.refresh(); }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="font-semibold text-navy">Import a bank statement</h2>
      <p className="text-sm text-slate-600">
        Export your statement from your bank&apos;s internet banking as CSV (columns like Date, Narration, Reference, Credit). Nothing is connected to your bank; you upload the file yourself.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <input type="file" name="file" accept=".csv,text/csv" required className={inputClass} />
        {accounts.length > 0 ? (
          <select name="bankAccountId" className={inputClass} defaultValue="">
            <option value="">Which account is this statement for? (optional)</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{bankAccountLabel(a)}</option>)}
          </select>
        ) : (
          <input name="bankName" placeholder="Bank name (optional)" maxLength={60} className={inputClass} />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="rounded-lg bg-electric px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
          {pending ? "Importing and matching…" : "Import and reconcile"}
        </button>
        {sampleHref && <a href={sampleHref} download className="text-sm text-electric hover:underline">Download the sample statement</a>}
      </div>
      {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
    </form>
  );
}

export function RerunButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  return (
    <div className="flex items-center gap-3">
      <button
        disabled={pending}
        onClick={() => start(async () => { const r: R = await rerunReconciliationAction(); setMsg(r.ok ? r.message ?? "Done." : r.error ?? "Failed"); router.refresh(); })}
        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-60"
      >
        {pending ? "Running…" : "Run matching again"}
      </button>
      {msg && <span className="text-sm text-slate-600">{msg}</span>}
    </div>
  );
}

export function MatchActions({ matchId, canApprove, disputed }: { matchId: string; canApprove: boolean; disputed?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  if (!canApprove) return <p className="text-xs text-slate-500">Only an owner or accountant can decide.</p>;

  const run = (decision: "approve" | "reject" | "dispute", note?: string) => {
    setError("");
    start(async () => {
      const r = await decideMatchAction(matchId, decision, note);
      if (!r.ok) setError(r.error);
      else router.refresh();
    });
  };
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-2">
        {!disputed && <button disabled={pending} onClick={() => run("approve")} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">Approve</button>}
        <button disabled={pending} onClick={() => { const n = prompt("Why is this not a match? (optional)") ?? undefined; if (n !== undefined) run("reject", n); }} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-50 disabled:opacity-60">Reject</button>
        {!disputed && <button disabled={pending} onClick={() => { const n = prompt("Describe the dispute"); if (n) run("dispute", n); }} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs text-red-700 hover:bg-red-50 disabled:opacity-60">Dispute</button>}
      </div>
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}

type Suggestion = { transactionId: string; confidence: number; reference: string; amount: number; date: Date };
export function ManualMatch({ recordId, suggestions, canApprove }: { recordId: string; suggestions: Suggestion[]; canApprove: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [choice, setChoice] = useState("");
  const [error, setError] = useState("");
  if (!canApprove) return null;
  if (suggestions.length === 0) return <p className="text-xs text-slate-500">No recorded payment is close enough. Record the payment first, then run matching again.</p>;
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-2">
        <select value={choice} onChange={(e) => setChoice(e.target.value)} className={`${inputClass} !w-auto max-w-xs text-xs`}>
          <option value="">Pick a recorded payment…</option>
          {suggestions.map((s) => (
            <option key={s.transactionId} value={s.transactionId}>{s.reference} · {formatNaira(s.amount)} · {formatDate(s.date)}</option>
          ))}
        </select>
        <button
          disabled={pending || !choice}
          onClick={() => { setError(""); start(async () => { const r = await manualMatchAction(recordId, choice); if (!r.ok) setError(r.error); else router.refresh(); }); }}
          className="rounded-lg bg-electric px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          Match
        </button>
      </div>
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
