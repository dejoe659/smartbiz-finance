import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { getHistory } from "@/server/services/reconciliation";
import { formatNaira, formatDateTime } from "@/lib/format";
import { ReconBadge } from "@/components/transactions/badges";

export const metadata = { title: "Reconciliation history | SmartBiz Finance" };

export default async function HistoryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessId } = await requireBusinessContext("reconciliation:run");
  const sp = await searchParams;
  const page = Math.max(1, Math.floor(Number(Array.isArray(sp.page) ? sp.page[0] : sp.page)) || 1);
  const h = await getHistory(businessId, page);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <Link href="/dashboard/reconciliation" className="text-sm text-electric hover:underline">← Reconciliation</Link>
        <h1 className="mt-1 text-2xl font-bold text-navy">Reconciliation history</h1>
        <p className="mt-1 text-sm text-slate-600">Every run and every human decision is kept. Nothing here can be deleted.</p>
      </div>

      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy">Runs ({h.total})</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">When</th><th>By</th><th>Source</th><th className="text-right">Rows</th><th className="text-right">Auto-matched</th><th className="text-right">Unmatched</th></tr></thead>
            <tbody className="divide-y">
              {h.runs.map((r) => (
                <tr key={r.id}><td className="py-2">{formatDateTime(r.date)}</td><td>{r.by}</td><td>{r.file ?? r.notes}</td><td className="text-right">{r.total}</td><td className="text-right">{r.matched}</td><td className="text-right">{r.unmatched}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        {h.pages > 1 && (
          <div className="mt-3 flex gap-3 text-sm">
            {page > 1 && <Link className="text-electric" href={`?page=${page - 1}`}>Previous</Link>}
            <span className="text-slate-500">Page {page} of {h.pages}</span>
            {page < h.pages && <Link className="text-electric" href={`?page=${page + 1}`}>Next</Link>}
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy">Latest decisions</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">When</th><th>By</th><th>Outcome</th><th>Payment</th><th>Statement ref</th><th className="text-right">Amount</th><th>Note</th></tr></thead>
            <tbody className="divide-y">
              {h.decisions.map((d) => (
                <tr key={d.id}><td className="py-2">{formatDateTime(d.date)}</td><td>{d.by}</td><td><ReconBadge status={d.status} /></td><td>{d.txRef}</td><td>{d.recRef}</td><td className="text-right">{formatNaira(d.amount)}</td><td className="text-xs text-slate-500">{d.note ?? ""}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
