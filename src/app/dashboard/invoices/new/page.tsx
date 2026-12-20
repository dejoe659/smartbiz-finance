import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { prisma } from "@/lib/db";
import { InvoiceForm } from "@/components/invoices/invoice-form";

export const metadata = { title: "New invoice | SmartBiz Finance" };

export default async function NewInvoicePage() {
  const { businessId } = await requireBusinessContext("invoices:manage");
  const customers = await prisma.customer.findMany({ where: { businessId }, orderBy: { name: "asc" }, select: { id: true, name: true }, take: 500 });
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/dashboard/invoices" className="text-sm text-electric hover:underline">← Invoices</Link>
      <h1 className="mt-2 text-2xl font-bold text-navy">New invoice</h1>
      {customers.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-white p-6 text-sm shadow-sm">Add a customer first. <Link className="text-electric hover:underline" href="/dashboard/customers/new">Add customer</Link></p>
      ) : (
        <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm"><InvoiceForm customers={customers} /></div>
      )}
    </div>
  );
}
