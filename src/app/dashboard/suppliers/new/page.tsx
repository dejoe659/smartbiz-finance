import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { PartyForm } from "@/components/parties/party-form";

export const metadata = { title: "Add supplier | SmartBiz Finance" };

export default async function NewSupplierPage() {
  await requireBusinessContext("expenses:manage");
  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/dashboard/suppliers" className="text-sm text-electric hover:underline">← Suppliers</Link>
      <h1 className="mt-2 text-2xl font-bold text-navy">Add a supplier</h1>
      <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm"><PartyForm kind="supplier" /></div>
    </div>
  );
}
