import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { listAudit, parseAuditFilters, summarize } from "@/server/services/audit";
import { formatDateTime } from "@/lib/format";
import { Pager } from "@/components/finance/list-bits";

export const metadata = { title: "Audit trail | SmartBiz Finance" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessId } = await requireBusinessContext("reports:view");
  const f = parseAuditFilters(await searchParams);
  const d = await listAudit(businessId, f);
  const base = new URLSearchParams(Object.entries({ action: f.action, user: f.userId, from: f.fromRaw, to: f.toRaw }).filter(([, v]) => v));
  const cls = "rounded-lg border border-slate-300 px-3 py-2 text-sm";
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-navy">Audit trail</h1>
        <p className="mt-1 text-sm text-slate-600">Who did what and when. Entries are recorded automatically and cannot be edited or deleted here. {d.total} entries.</p>
      </div>
      <form className="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4 shadow-sm">
        <label className="text-xs text-slate-500">Action contains<input name="action" defaultValue={f.action} placeholder="e.g. VOID" className={`${cls} mt-1 block`} /></label>
        <label className="text-xs text-slate-500">User
          <select name="user" defaultValue={f.userId} className={`${cls} mt-1 block`}><option value="">Everyone</option>{d.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
        </label>
        <label className="text-xs text-slate-500">From<input type="date" name="from" defaultValue={f.fromRaw} className={`${cls} mt-1 block`} /></label>
        <label className="text-xs text-slate-500">To<input type="date" name="to" defaultValue={f.toRaw} className={`${cls} mt-1 block`} /></label>
        <button className="rounded-lg bg-navy px-4 py-2 text-sm text-white">Filter</button>
        <Link href="/dashboard/audit" className="py-2 text-sm text-slate-500 hover:underline">Clear</Link>
      </form>
      <div className="overflow-x-auto rounded-2xl bg-white p-5 shadow-sm">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">When</th><th>User</th><th>Action</th><th>Record</th><th>Details</th></tr></thead>
          <tbody className="divide-y align-top">
            {d.rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap py-2">{formatDateTime(r.date)}</td><td>{r.user}</td>
                <td className="whitespace-nowrap font-medium">{r.action.replaceAll("_", " ").toLowerCase()}</td>
                <td className="text-xs text-slate-500">{r.entity ?? "-"}</td><td className="text-xs text-slate-600">{summarize(r.details)}</td>
              </tr>
            ))}
            {d.rows.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-500">No entries match.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager base={base} page={f.page} pages={d.pages} />
    </div>
  );
}
