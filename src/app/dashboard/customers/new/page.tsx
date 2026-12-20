import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { PartyForm } from "@/components/parties/party-form";

export const metadata = { title: "Add customer | SmartBiz Finance" };

export default async function NewCustomerPage() {
  await requireBusinessContext("customers:manage");
  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/dashboard/customers" className="text-sm text-electric hover:underline">← Customers</Link>
      <h1 className="mt-2 text-2xl font-bold text-navy">Add a customer</h1>
      <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm"><PartyForm kind="customer" /></div>
    </div>
  );
}
