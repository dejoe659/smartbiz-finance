import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { listInvoices, parseInvoiceFilters } from "@/server/services/invoices";
import { INVOICE_FILTERS } from "@/validations/invoice";
import { formatNaira, formatDate } from "@/lib/format";
import { StatusBadge } from "@/components/transactions/badges";
import { Pager } from "@/components/finance/list-bits";

export const metadata = { title: "Invoices | SmartBiz Finance" };

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessId } = await requireBusinessContext("invoices:manage");
  const f = parseInvoiceFilters(await searchParams);
  const d = await listInvoices(businessId, f);
  const base = new URLSearchParams(Object.entries({ q: f.q, status: f.status ?? "" }).filter(([, v]) => v));
  const cls = "rounded-lg border border-slate-300 px-3 py-2 text-sm";
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-navy">Invoices</h1><p className="mt-1 text-sm text-slate-600">{d.count} invoices</p></div>
        <Link href="/dashboard/invoices/new" className="rounded-lg bg-electric px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">New invoice</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-white p-5 shadow-sm"><p className="text-xs uppercase text-slate-500">Owed to you</p><p className="text-2xl font-bold text-amber-700">{formatNaira(d.outstanding)}</p></div>
        <div className="rounded-2xl bg-white p-5 shadow-sm"><p className="text-xs uppercase text-slate-500">Overdue</p><p className="text-2xl font-bold text-red-700">{formatNaira(d.overdue)}</p><p className="text-xs text-slate-500">{d.overdueCount} invoices past their due date</p></div>
      </div>
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={f.q} placeholder="Invoice number or customer" className={`${cls} w-full max-w-xs`} />
        <select name="status" defaultValue={f.status ?? ""} className={cls}><option value="">All statuses</option>{INVOICE_FILTERS.map((s) => <option key={s} value={s}>{s.replaceAll("_", " ").toLowerCase()}</option>)}</select>
        <button className="rounded-lg bg-navy px-4 py-2 text-sm text-white">Filter</button>
      </form>
      <div className="overflow-x-auto rounded-2xl bg-white p-5 shadow-sm">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">Number</th><th>Customer</th><th>Issued</th><th>Due</th><th>Status</th><th className="text-right">Total</th><th className="text-right">Balance</th></tr></thead>
          <tbody className="divide-y">
            {d.rows.map((i) => (
              <tr key={i.id}>
                <td className="py-2"><Link className="text-electric hover:underline" href={`/dashboard/invoices/${i.id}`}>{i.number}</Link></td>
                <td>{i.customer}</td><td>{formatDate(i.issueDate)}</td><td>{formatDate(i.dueDate)}</td><td><StatusBadge status={i.status} /></td>
                <td className="text-right">{formatNaira(i.total)}</td><td className="text-right">{i.status === "VOID" || i.status === "DRAFT" ? "-" : formatNaira(i.total - i.paid)}</td>
              </tr>
            ))}
            {d.rows.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-slate-500">No invoices found.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager base={base} page={f.page} pages={d.pages} />
    </div>
  );
}
