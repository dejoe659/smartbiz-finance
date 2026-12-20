import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { listIncome, parseFinFilters } from "@/server/services/finance";
import { formatNaira, formatDate } from "@/lib/format";
import { channelLabel } from "@/validations/transaction";
import { INCOME_CATEGORIES } from "@/validations/finance";
import { StatusBadge } from "@/components/transactions/badges";
import { DateFilter, Pager } from "@/components/finance/list-bits";

export const metadata = { title: "Income | SmartBiz Finance" };

export default async function IncomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessId } = await requireBusinessContext("income:manage");
  const f = parseFinFilters(await searchParams);
  const d = await listIncome(businessId, f);
  const base = new URLSearchParams(Object.entries({ from: f.fromRaw, to: f.toRaw, category: f.category }).filter(([, v]) => v));

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy">Income</h1>
          <p className="mt-1 text-sm text-slate-600">Walk-in sales and other income. Invoice payments appear under Transactions.</p>
        </div>
        <Link href="/dashboard/income/new" className="rounded-lg bg-electric px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Record income</Link>
      </div>
      <DateFilter action="/dashboard/income" from={f.fromRaw} to={f.toRaw} category={f.category} categories={INCOME_CATEGORIES.map((c) => ({ value: c, label: c }))} />
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <p className="text-xs uppercase text-slate-500">Successful income in this view</p>
        <p className="text-2xl font-bold text-emerald-700">{formatNaira(d.total)}</p>
        <p className="text-xs text-slate-500">{d.count} entries. Voided entries are excluded from the total.</p>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white p-5 shadow-sm">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">Date</th><th>Category</th><th>Customer</th><th>Reference</th><th>Channel</th><th>Status</th><th className="text-right">Amount</th></tr></thead>
          <tbody className="divide-y">
            {d.rows.map((r) => (
              <tr key={r.id}>
                <td className="py-2">{formatDate(r.date)}</td><td>{r.category}</td><td>{r.customer ?? "-"}</td>
                <td>{r.tx ? <Link className="text-electric hover:underline" href={`/dashboard/transactions/${r.tx.id}`}>{r.tx.reference}</Link> : "-"}</td>
                <td>{r.tx ? channelLabel[r.tx.channel] : "-"}</td><td>{r.tx && <StatusBadge status={r.tx.status} />}</td>
                <td className="text-right">{formatNaira(r.amount)}</td>
              </tr>
            ))}
            {d.rows.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-slate-500">No income found.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager base={base} page={f.page} pages={d.pages} />
    </div>
  );
}
