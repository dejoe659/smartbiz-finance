import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { listSuppliers, parsePartyQuery } from "@/server/services/parties";
import { Pager } from "@/components/finance/list-bits";

export const metadata = { title: "Suppliers | SmartBiz Finance" };

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessId } = await requireBusinessContext("expenses:manage");
  const { q, page } = parsePartyQuery(await searchParams);
  const d = await listSuppliers(businessId, q, page);
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-navy">Suppliers</h1><p className="mt-1 text-sm text-slate-600">{d.count} suppliers</p></div>
        <Link href="/dashboard/suppliers/new" className="rounded-lg bg-electric px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Add supplier</Link>
      </div>
      <form className="flex gap-2"><input name="q" defaultValue={q} placeholder="Search name, phone or email" className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm" /><button className="rounded-lg bg-navy px-4 py-2 text-sm text-white">Search</button></form>
      <div className="overflow-x-auto rounded-2xl bg-white p-5 shadow-sm">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">Name</th><th>Phone</th><th>Email</th><th className="text-right">Expenses</th></tr></thead>
          <tbody className="divide-y">
            {d.rows.map((s) => (
              <tr key={s.id}><td className="py-2"><Link className="text-electric hover:underline" href={`/dashboard/suppliers/${s.id}`}>{s.name}</Link></td><td>{s.phone ?? "-"}</td><td>{s.email ?? "-"}</td><td className="text-right">{s.expenseCount}</td></tr>
            ))}
            {d.rows.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-slate-500">No suppliers found.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager base={new URLSearchParams(q ? { q } : {})} page={page} pages={d.pages} />
    </div>
  );
}
