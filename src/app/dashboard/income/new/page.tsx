import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { getFinanceFormOptions } from "@/server/services/finance";
import { getBankAccountOptions } from "@/server/services/bank-accounts";
import { IncomeForm } from "@/components/finance/forms";

export const metadata = { title: "Record income | SmartBiz Finance" };

export default async function NewIncomePage() {
  const { businessId } = await requireBusinessContext("income:manage");
  const [{ customers }, bankAccounts] = await Promise.all([getFinanceFormOptions(businessId), getBankAccountOptions(businessId)]);
  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/dashboard/income" className="text-sm text-electric hover:underline">← Income</Link>
      <h1 className="mt-2 text-2xl font-bold text-navy">Record income</h1>
      <p className="mt-1 text-sm text-slate-600">For money that is not an invoice payment, such as walk-in sales. For invoice payments use Record payment under Transactions. Amounts cannot be edited later; void and re-enter.</p>
      <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm"><IncomeForm customers={customers} bankAccounts={bankAccounts} /></div>
    </div>
  );
}
