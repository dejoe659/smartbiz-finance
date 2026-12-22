import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { can } from "@/lib/permissions";
import { listTransactions, parseFilters, PAGE_SIZE } from "@/server/services/transactions";
import { formatNaira, formatDate } from "@/lib/format";
import { channelLabel } from "@/validations/transaction";
import { getBankAccountOptions } from "@/server/services/bank-accounts";
import { TransactionFilters } from "@/components/transactions/filters";
import { StatusBadge, ReconBadge } from "@/components/transactions/badges";

export const metadata = { title: "Transactions | SmartBiz Finance" };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { user, role, businessId } = await requireBusinessContext("transactions:view");
  const f = parseFilters(await searchParams);
  const onlyMine = role === "CASHIER";
  const [{ rows, total, pages }, bankAccounts] = await Promise.all([listTransactions(businessId, onlyMine ? user.id : null, f), getBankAccountOptions(businessId)]);

  const query = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const base: Record<string, string> = { q: f.q, type: f.type ?? "", channel: f.channel ?? "", status: f.status ?? "", recon: f.recon ?? "", account: f.account, from: f.fromRaw, to: f.toRaw, sort: f.sort, dir: f.dir, page: String(f.page) };
    Object.entries({ ...base, ...over }).forEach(([k, v]) => v && p.set(k, v));
    return `/dashboard/transactions?${p.toString()}`;
  };
  const sortLink = (field: "transactionDate" | "amount") => query({ sort: field, dir: f.sort === field && f.dir === "desc" ? "asc" : "desc", page: "1" });
  const arrow = (field: string) => (f.sort === field ? (f.dir === "desc" ? " ↓" : " ↑") : "");

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy">Transactions</h1>
          <p className="mt-1 text-sm text-slate-600">{onlyMine ? "Transactions you recorded" : "All income and expenses"} · {total} found</p>
        </div>
        {can(role, "transactions:record") && (
          <Link href="/dashboard/transactions/new" className="rounded-lg bg-electric px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Record payment</Link>
        )}
      </div>

      <TransactionFilters initial={{ q: f.q, type: f.type ?? "", channel: f.channel ?? "", status: f.status ?? "", recon: f.recon ?? "", account: f.account, from: f.fromRaw, to: f.toRaw }} sort={f.sort} dir={f.dir} accounts={bankAccounts} />

      <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3"><Link href={sortLink("transactionDate")}>Date{arrow("transactionDate")}</Link></th>
              <th className="px-3">Reference</th>
              <th className="px-3">Customer / detail</th>
              <th className="px-3">Channel</th>
              <th className="px-3 text-right"><Link href={sortLink("amount")}>Amount{arrow("amount")}</Link></th>
              <th className="px-3">Status</th>
              <th className="px-3">Reconciliation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-500">No transactions match your filters.</td></tr>}
            {rows.map((t) => (
              <tr key={t.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 whitespace-nowrap">{formatDate(t.transactionDate)}</td>
                <td className="px-3"><Link href={`/dashboard/transactions/${t.id}`} className="font-mono text-xs text-electric hover:underline">{t.reference}</Link></td>
                <td className="max-w-[14rem] px-3"><p className="truncate">{t.party ?? "-"}</p><p className="truncate text-xs text-slate-500">{t.detail}</p></td>
                <td className="px-3">{channelLabel[t.channel]}</td>
                <td className={`px-3 text-right font-medium whitespace-nowrap ${t.type === "INCOME" ? "text-emerald-600" : "text-slate-800"}`}>{t.type === "INCOME" ? "+" : "-"}{formatNaira(t.amount)}</td>
                <td className="px-3"><StatusBadge status={t.status} /></td>
                <td className="px-3">{t.type === "INCOME" && t.channel !== "CASH" ? <ReconBadge status={t.reconStatus} /> : <span className="text-xs text-slate-400">n/a</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>Page {Math.min(f.page, pages)} of {pages} · {PAGE_SIZE} per page</span>
        <div className="flex gap-2">
          {f.page > 1 && <Link href={query({ page: String(f.page - 1) })} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50">Previous</Link>}
          {f.page < pages && <Link href={query({ page: String(f.page + 1) })} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50">Next</Link>}
        </div>
      </div>
    </div>
  );
}
