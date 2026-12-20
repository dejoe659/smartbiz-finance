"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { issueInvoiceAction, voidInvoiceAction } from "@/server/actions/invoices";
import { inputClass } from "@/components/auth/auth-shell";

export function PrintButton() {
  return <button onClick={() => window.print()} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50">Print / save as PDF</button>;
}

export function InvoiceActions({ id, status, canVoid }: { id: string; status: string; canVoid: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => { setError(""); start(async () => { const r = await fn(); if (!r.ok) setError(r.error ?? "Failed"); else router.refresh(); }); };
  if (status === "VOID") return null;
  return (
    <div className="space-y-4 rounded-2xl bg-white p-6 shadow-sm print:hidden">
      {status === "DRAFT" && (
        <div>
          <h2 className="font-semibold text-navy">This is a draft</h2>
          <p className="mt-1 text-sm text-slate-600">Issue it to make it payable. Drafts do not count as money owed.</p>
          <button disabled={pending} onClick={() => run(() => issueInvoiceAction(id))} className="mt-2 rounded-lg bg-electric px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">Issue invoice</button>
        </div>
      )}
      {canVoid && (
        <div>
          <h2 className="font-semibold text-navy">Void this invoice</h2>
          <p className="mt-1 text-sm text-slate-600">The invoice is kept with your reason. It cannot be voided while it has payments.</p>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder="Reason for voiding" className={`${inputClass} mt-2`} />
          <button disabled={pending} onClick={() => { if (confirm("Void this invoice? This cannot be undone.")) run(() => voidInvoiceAction(id, reason)); }} className="mt-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">Void invoice</button>
        </div>
      )}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
