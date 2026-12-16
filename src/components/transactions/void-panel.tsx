"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { voidTransactionAction, resolvePendingAction } from "@/server/actions/transactions";
import { inputClass } from "@/components/auth/auth-shell";

export function TransactionActions({ id, status, canManage }: { id: string; status: string; canManage: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  if (!canManage || status === "VOID" || status === "REVERSED") return null;

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError("");
    start(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error ?? "Failed");
      else router.refresh();
    });
  }

  return (
    <div className="space-y-4 rounded-2xl bg-white p-6 shadow-sm">
      {status === "PENDING" && (
        <div>
          <h2 className="font-semibold text-navy">Pending confirmation</h2>
          <p className="mt-1 text-sm text-slate-600">Confirm once the money has reached your account, or mark it failed.</p>
          <div className="mt-3 flex gap-2">
            <button disabled={pending} onClick={() => run(() => resolvePendingAction(id, "SUCCESSFUL"))} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">Mark successful</button>
            <button disabled={pending} onClick={() => run(() => resolvePendingAction(id, "FAILED"))} className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-60">Mark failed</button>
          </div>
        </div>
      )}
      <div>
        <h2 className="font-semibold text-navy">Void this transaction</h2>
        <p className="mt-1 text-sm text-slate-600">Records are never deleted. Voiding keeps the entry, removes it from your totals and logs your reason.</p>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder="Reason for voiding" className={`${inputClass} mt-3`} />
        <button
          disabled={pending}
          onClick={() => { if (confirm("Void this transaction? This cannot be undone.")) run(() => voidTransactionAction(id, reason)); }}
          className="mt-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
        >
          Void transaction
        </button>
      </div>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
