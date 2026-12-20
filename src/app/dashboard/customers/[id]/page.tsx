import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusinessContext } from "@/server/session";
import { getCustomer } from "@/server/services/parties";
import { formatNaira, formatDate } from "@/lib/format";
import { PartyForm, DeleteParty } from "@/components/parties/party-form";
import { StatusBadge } from "@/components/transactions/badges";

export const metadata = { title: "Customer | SmartBiz Finance" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { businessId } = await requireBusinessContext("customers:manage");
  const c = await getCustomer(businessId, (await params).id);
  if (!c) notFound();
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link href="/dashboard/customers" className="text-sm text-electric hover:underline">← Customers</Link>
        <h1 className="mt-2 text-2xl font-bold text-navy">{c.name}</h1>
        <p className="mt-1 text-sm text-slate-600">Outstanding on open invoices: <span className={`font-semibold ${c.owing > 0 ? "text-amber-700" : "text-emerald-700"}`}>{formatNaira(c.owing)}</span></p>
      </div>
      <div className="rounded-2xl bg-white p-6 shadow-sm"><h2 className="mb-3 font-semibold text-navy">Details</h2><PartyForm kind="customer" id={c.id} initial={{ name: c.name, phone: c.phone ?? "", email: c.email ?? "", address: c.address ?? "" }} /></div>
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-navy">Invoices</h2>
        {c.invoices.length === 0 ? <p className="mt-2 text-sm text-slate-500">No invoices yet.</p> : (
          <table className="mt-2 w-full text-sm"><thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">Number</th><th>Due</th><th>Status</th><th className="text-right">Total</th><th className="text-right">Paid</th></tr></thead>
            <tbody className="divide-y">{c.invoices.map((i) => <tr key={i.id}><td className="py-2">{i.invoiceNumber}</td><td>{formatDate(i.dueDate)}</td><td><StatusBadge status={i.status} /></td><td className="text-right">{formatNaira(i.total)}</td><td className="text-right">{formatNaira(i.amountPaid)}</td></tr>)}</tbody></table>
        )}
      </div>
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-navy">Recent payments</h2>
        {c.payments.length === 0 ? <p className="mt-2 text-sm text-slate-500">No payments yet.</p> : (
          <ul className="mt-2 divide-y text-sm">{c.payments.map((p) => <li key={p.id} className="flex justify-between py-2"><span>{p.txId ? <Link className="text-electric hover:underline" href={`/dashboard/transactions/${p.txId}`}>{p.reference}</Link> : p.reference} · {formatDate(p.date)}</span><span>{formatNaira(p.amount)}</span></li>)}</ul>
        )}
      </div>
      <DeleteParty kind="customer" id={c.id} hasHistory={c.hasHistory} />
    </div>
  );
}
