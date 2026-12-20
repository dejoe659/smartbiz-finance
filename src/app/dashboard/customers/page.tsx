import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { listCustomers, parsePartyQuery } from "@/server/services/parties";
import { formatNaira } from "@/lib/format";
import { Pager } from "@/components/finance/list-bits";

export const metadata = { title: "Customers | SmartBiz Finance" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessId } = await requireBusinessContext("customers:manage");
  const { q, page } = parsePartyQuery(await searchParams);
  const d = await listCustomers(businessId, q, page);
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-navy">Customers</h1><p className="mt-1 text-sm text-slate-600">{d.count} customers</p></div>
        <Link href="/dashboard/customers/new" className="rounded-lg bg-electric px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Add customer</Link>
      </div>
      <form className="flex gap-2"><input name="q" defaultValue={q} placeholder="Search name, phone or email" className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm" /><button className="rounded-lg bg-navy px-4 py-2 text-sm text-white">Search</button></form>
      <div className="overflow-x-auto rounded-2xl bg-white p-5 shadow-sm">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">Name</th><th>Phone</th><th>Email</th><th className="text-right">Owing</th></tr></thead>
          <tbody className="divide-y">
            {d.rows.map((c) => (
              <tr key={c.id}><td className="py-2"><Link className="text-electric hover:underline" href={`/dashboard/customers/${c.id}`}>{c.name}</Link></td><td>{c.phone ?? "-"}</td><td>{c.email ?? "-"}</td><td className={`text-right ${c.owing > 0 ? "font-medium text-amber-700" : ""}`}>{formatNaira(c.owing)}</td></tr>
            ))}
            {d.rows.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-slate-500">No customers found.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager base={new URLSearchParams(q ? { q } : {})} page={page} pages={d.pages} />
    </div>
  );
}
