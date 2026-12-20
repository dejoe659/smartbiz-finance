import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { listExpenses, parseFinFilters } from "@/server/services/finance";
import { formatNaira, formatDate } from "@/lib/format";
import { channelLabel } from "@/validations/transaction";
import { StatusBadge } from "@/components/transactions/badges";
import { DateFilter, Pager } from "@/components/finance/list-bits";

export const metadata = { title: "Expenses | SmartBiz Finance" };

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessId } = await requireBusinessContext("expenses:manage");
  const f = parseFinFilters(await searchParams);
  const d = await listExpenses(businessId, f);
  const base = new URLSearchParams(Object.entries({ from: f.fromRaw, to: f.toRaw, category: f.category }).filter(([, v]) => v));

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy">Expenses</h1>
          <p className="mt-1 text-sm text-slate-600">Money your business spent, by category.</p>
        </div>
        <Link href="/dashboard/expenses/new" className="rounded-lg bg-electric px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Record expense</Link>
      </div>
      <DateFilter action="/dashboard/expenses" from={f.fromRaw} to={f.toRaw} category={f.category} categories={d.categories.map((c) => ({ value: c.id, label: c.name }))} />
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <p className="text-xs uppercase text-slate-500">Successful expenses in this view</p>
        <p className="text-2xl font-bold text-red-700">{formatNaira(d.total)}</p>
        <p className="text-xs text-slate-500">{d.count} entries. Voided entries are excluded from the total.</p>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white p-5 shadow-sm">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">Date</th><th>Category</th><th>Supplier</th><th>Reference</th><th>Channel</th><th>Status</th><th className="text-right">Amount</th></tr></thead>
          <tbody className="divide-y">
            {d.rows.map((r) => (
              <tr key={r.id}>
                <td className="py-2">{formatDate(r.date)}</td><td>{r.category}</td><td>{r.supplier ?? "-"}</td>
                <td>{r.tx ? <Link className="text-electric hover:underline" href={`/dashboard/transactions/${r.tx.id}`}>{r.tx.reference}</Link> : "-"}</td>
                <td>{r.tx ? channelLabel[r.tx.channel] : "-"}</td><td>{r.tx && <StatusBadge status={r.tx.status} />}</td>
                <td className="text-right">{formatNaira(r.amount)}</td>
              </tr>
            ))}
            {d.rows.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-slate-500">No expenses found.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager base={base} page={f.page} pages={d.pages} />
    </div>
  );
}
