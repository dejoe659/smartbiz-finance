import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusinessContext } from "@/server/session";
import { getSupplier } from "@/server/services/parties";
import { formatNaira, formatDate } from "@/lib/format";
import { PartyForm, DeleteParty } from "@/components/parties/party-form";
import { StatusBadge } from "@/components/transactions/badges";

export const metadata = { title: "Supplier | SmartBiz Finance" };

export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const { businessId } = await requireBusinessContext("expenses:manage");
  const s = await getSupplier(businessId, (await params).id);
  if (!s) notFound();
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link href="/dashboard/suppliers" className="text-sm text-electric hover:underline">← Suppliers</Link>
        <h1 className="mt-2 text-2xl font-bold text-navy">{s.name}</h1>
        <p className="mt-1 text-sm text-slate-600">Total paid to this supplier: <span className="font-semibold text-red-700">{formatNaira(s.totalSpent)}</span></p>
      </div>
      <div className="rounded-2xl bg-white p-6 shadow-sm"><h2 className="mb-3 font-semibold text-navy">Details</h2><PartyForm kind="supplier" id={s.id} initial={{ name: s.name, phone: s.phone ?? "", email: s.email ?? "", address: s.address ?? "" }} /></div>
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-navy">Recent expenses</h2>
        {s.expenses.length === 0 ? <p className="mt-2 text-sm text-slate-500">No expenses yet.</p> : (
          <table className="mt-2 w-full text-sm"><thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">Date</th><th>Category</th><th>Reference</th><th>Status</th><th className="text-right">Amount</th></tr></thead>
            <tbody className="divide-y">{s.expenses.map((e) => <tr key={e.id}><td className="py-2">{formatDate(e.date)}</td><td>{e.category}</td><td>{e.tx ? <Link className="text-electric hover:underline" href={`/dashboard/transactions/${e.tx.id}`}>{e.tx.reference}</Link> : "-"}</td><td>{e.tx && <StatusBadge status={e.tx.status} />}</td><td className="text-right">{formatNaira(e.amount)}</td></tr>)}</tbody></table>
        )}
      </div>
      <DeleteParty kind="supplier" id={s.id} hasHistory={s.hasHistory} />
    </div>
  );
}
