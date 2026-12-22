import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { getPaymentFormOptions } from "@/server/services/transactions";
import { getBankAccountOptions } from "@/server/services/bank-accounts";
import { RecordPaymentForm } from "@/components/transactions/record-payment-form";

export const metadata = { title: "Record payment | SmartBiz Finance" };

export default async function NewTransactionPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const invoice = Array.isArray(sp.invoice) ? sp.invoice[0] : sp.invoice;
  const { businessId } = await requireBusinessContext("transactions:record");
  const [options, bankAccounts] = await Promise.all([getPaymentFormOptions(businessId), getBankAccountOptions(businessId)]);
  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/dashboard/transactions" className="text-sm text-electric hover:underline">← Transactions</Link>
      <h1 className="mt-2 text-2xl font-bold text-navy">Record a payment</h1>
      <p className="mt-1 text-sm text-slate-600">Link it to an invoice to update the invoice balance automatically. Amounts cannot be edited afterwards; void and re-enter if you make a mistake.</p>
      <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm"><RecordPaymentForm defaultInvoiceId={invoice} customers={options.customers} invoices={options.invoices} bankAccounts={bankAccounts} /></div>
    </div>
  );
}
