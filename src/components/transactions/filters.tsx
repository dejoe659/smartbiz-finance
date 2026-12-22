"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { CHANNELS, TX_STATUSES, RECON_STATUSES, channelLabel } from "@/validations/transaction";
import { inputClass } from "@/components/auth/auth-shell";
import { bankAccountLabel } from "@/validations/bank-account";
import type { AccountOption } from "@/components/bank-accounts/account-select";

type Initial = { q: string; type: string; channel: string; status: string; recon: string; account: string; from: string; to: string };
const pretty = (s: string) => s.replaceAll("_", " ").toLowerCase();

export function TransactionFilters({ initial, sort, dir, accounts = [] }: { initial: Initial; sort: string; dir: string; accounts?: AccountOption[] }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const set = (k: keyof Initial) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });

  function apply(e: React.FormEvent) {
    e.preventDefault();
    const p = new URLSearchParams();
    Object.entries(v).forEach(([k, val]) => val && p.set(k, val));
    if (sort !== "transactionDate") p.set("sort", sort);
    if (dir !== "desc") p.set("dir", dir);
    router.push(`/dashboard/transactions?${p.toString()}`);
  }

  return (
    <form onSubmit={apply} className="grid gap-3 rounded-xl bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
      <div className="relative sm:col-span-2">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input value={v.q} onChange={set("q")} placeholder="Search reference, customer, description" className={`${inputClass} pl-9`} />
      </div>
      <select value={v.type} onChange={set("type")} className={inputClass}>
        <option value="">All types</option><option value="INCOME">Income</option><option value="EXPENSE">Expense</option>
      </select>
      <select value={v.channel} onChange={set("channel")} className={inputClass}>
        <option value="">All channels</option>{CHANNELS.map((c) => <option key={c} value={c}>{channelLabel[c]}</option>)}
      </select>
      <select value={v.status} onChange={set("status")} className={inputClass}>
        <option value="">All statuses</option>{TX_STATUSES.map((s) => <option key={s} value={s}>{pretty(s)}</option>)}
      </select>
      <select value={v.recon} onChange={set("recon")} className={inputClass}>
        <option value="">All reconciliation</option>{RECON_STATUSES.map((s) => <option key={s} value={s}>{pretty(s)}</option>)}
      </select>
      {accounts.length > 0 && (
        <select value={v.account} onChange={set("account")} className={inputClass}>
          <option value="">All bank accounts</option><option value="none">No bank account</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{bankAccountLabel(a)}</option>)}
        </select>
      )}
      <input type="date" value={v.from} onChange={set("from")} className={inputClass} aria-label="From date" />
      <input type="date" value={v.to} onChange={set("to")} className={inputClass} aria-label="To date" />
      <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
        <button className="rounded-lg bg-electric px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Apply filters</button>
        <button type="button" onClick={() => router.push("/dashboard/transactions")} className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">Clear</button>
      </div>
    </form>
  );
}
