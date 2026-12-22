import { requireBusinessContext } from "@/server/session";
import { getReceivables, getReportSummary, parseRange } from "@/server/services/reports";
import { formatNaira, formatDate } from "@/lib/format";
import { channelLabel } from "@/validations/transaction";
import { PrintButton } from "@/components/invoices/actions";

export const metadata = { title: "Reports | SmartBiz Finance" };

const card = "rounded-2xl bg-white p-5 shadow-sm print:shadow-none print:border";
const Row = ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
  <div className={`flex justify-between py-1.5 text-sm ${bold ? "border-t font-semibold" : ""}`}><span>{label}</span><span>{value}</span></div>
);

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { business, businessId } = await requireBusinessContext("reports:view");
  const range = parseRange(await searchParams);
  const [s, r] = await Promise.all([getReportSummary(businessId, range), getReceivables(businessId)]);
  const q = `from=${range.fromRaw}&to=${range.toRaw}`;
  const dl = "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50";
  const cls = "rounded-lg border border-slate-300 px-3 py-2 text-sm";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy">Reports</h1>
          <p className="mt-1 text-sm text-slate-600">{business.name} · {formatDate(range.from)} to {formatDate(range.to)}</p>
        </div>
        <div className="print:hidden"><PrintButton /></div>
      </div>

      <form className="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4 shadow-sm print:hidden">
        <label className="text-xs text-slate-500">From<input type="date" name="from" defaultValue={range.fromRaw} className={`${cls} mt-1 block`} /></label>
        <label className="text-xs text-slate-500">To<input type="date" name="to" defaultValue={range.toRaw} className={`${cls} mt-1 block`} /></label>
        <button className="rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white">Update</button>
      </form>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-navy">Profit and loss</h2>
          <a className={`${dl} print:hidden`} href={`/api/reports/csv?type=profit-loss&${q}`}>Download CSV</a>
        </div>
        <div className="mt-3 grid gap-6 md:grid-cols-2">
          <div>
            <p className="text-xs uppercase text-slate-500">Revenue</p>
            {s.incomeSources.length === 0 && <p className="py-2 text-sm text-slate-500">No income in this period.</p>}
            {s.incomeSources.map((i) => <Row key={i.source} label={i.source} value={formatNaira(i.amount)} />)}
            <Row label="Total revenue" value={formatNaira(s.revenue)} bold />
          </div>
          <div>
            <p className="text-xs uppercase text-slate-500">Expenses</p>
            {s.expenses.length === 0 && <p className="py-2 text-sm text-slate-500">No expenses in this period.</p>}
            {s.expenses.map((e) => <Row key={e.category} label={e.category} value={formatNaira(e.amount)} />)}
            <Row label="Total expenses" value={formatNaira(s.totalExpenses)} bold />
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-surface p-3"><p className="text-xs text-slate-500">Gross profit</p><p className="font-bold">{formatNaira(s.grossProfit)}</p></div>
          <div className="rounded-xl bg-surface p-3"><p className="text-xs text-slate-500">Net profit</p><p className={`font-bold ${s.netProfit < 0 ? "text-red-700" : "text-emerald-700"}`}>{formatNaira(s.netProfit)}</p></div>
          <div className="rounded-xl bg-surface p-3"><p className="text-xs text-slate-500">Net margin</p><p className="font-bold">{s.margin}%</p></div>
        </div>
        <p className="mt-3 text-xs text-slate-500">Only successful, non-voided transactions are counted. Gross profit is revenue minus the Stock Purchase category. These are management figures, not audited accounts.</p>
      </section>

      <section className={card}>
        <h2 className="font-semibold text-navy">Revenue by payment channel</h2>
        {s.channels.length === 0 ? <p className="mt-2 text-sm text-slate-500">No income in this period.</p> : (
          <div className="mt-2">
            {s.channels.map((c) => <Row key={c.channel} label={`${channelLabel[c.channel] ?? c.channel} (${c.count})`} value={formatNaira(c.amount)} />)}
          </div>
        )}
      </section>

      <section className={card}>
        <h2 className="font-semibold text-navy">Money by bank account</h2>
        <p className="mt-1 text-xs text-slate-500">Successful income and expenses, grouped by the account staff chose when recording them. This is not your bank balance.</p>
        {s.byAccount.length === 0 ? <p className="mt-2 text-sm text-slate-500">No transactions in this period.</p> : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="text-xs uppercase text-slate-500"><th className="py-1.5 pr-3">Account</th><th className="px-3">In</th><th className="px-3">Out</th><th className="pl-3 text-right">Net</th></tr></thead>
              <tbody>
                {s.byAccount.map((a) => (
                  <tr key={a.label} className="border-t border-slate-100">
                    <td className="py-1.5 pr-3">{a.label} <span className="text-xs text-slate-400">({a.count})</span></td>
                    <td className="px-3">{formatNaira(a.moneyIn)}</td><td className="px-3">{formatNaira(a.moneyOut)}</td><td className="pl-3 text-right font-medium">{formatNaira(a.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-navy">Reconciliation summary</h2>
          <a className={`${dl} print:hidden`} href={`/api/reports/csv?type=reconciliation&${q}`}>Download CSV</a>
        </div>
        {s.reconTotal === 0 ? <p className="mt-2 text-sm text-slate-500">No bank-type income in this period.</p> : (
          <>
            <p className="mt-2 text-sm">Match rate <span className="font-semibold text-emerald-700">{s.reconRate}%</span> of {s.reconTotal} bank-type payments.</p>
            <div className="mt-2">{s.reconRows.map((x) => <Row key={x.status} label={`${x.status.replaceAll("_", " ").toLowerCase()} (${x.count})`} value={formatNaira(x.amount)} />)}</div>
          </>
        )}
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-navy">Money owed to you (as of today)</h2>
          <a className={`${dl} print:hidden`} href={`/api/reports/csv?type=receivables`}>Download CSV</a>
        </div>
        <p className="mt-1 text-lg font-bold text-amber-700">{formatNaira(r.total)}</p>
        <div className="mt-2 grid gap-2 text-sm sm:grid-cols-4">
          <div>Not yet due<br /><b>{formatNaira(r.aging.current)}</b></div><div>1 to 30 days late<br /><b>{formatNaira(r.aging.d1_30)}</b></div>
          <div>31 to 60 days late<br /><b>{formatNaira(r.aging.d31_60)}</b></div><div>Over 60 days late<br /><b>{formatNaira(r.aging.d61_plus)}</b></div>
        </div>
        {r.rows.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">Invoice</th><th>Customer</th><th>Due</th><th className="text-right">Days late</th><th className="text-right">Balance</th></tr></thead>
              <tbody className="divide-y">{r.rows.slice(0, 15).map((i) => <tr key={i.number}><td className="py-2">{i.number}</td><td>{i.customer}</td><td>{formatDate(i.due)}</td><td className="text-right">{i.daysOverdue || "-"}</td><td className="text-right">{formatNaira(i.balance)}</td></tr>)}</tbody>
            </table>
            {r.rows.length > 15 && <p className="mt-2 text-xs text-slate-500">Showing 15 of {r.rows.length}. Download the CSV for the full list.</p>}
          </div>
        )}
      </section>

      <section className={`${card} print:hidden`}>
        <h2 className="font-semibold text-navy">Full transaction export</h2>
        <p className="mt-1 text-sm text-slate-600">Every transaction in the period above, including voided ones, with their reconciliation status.</p>
        <a className={`${dl} mt-3 inline-block`} href={`/api/reports/csv?type=transactions&${q}`}>Download CSV</a>
      </section>
    </div>
  );
}
