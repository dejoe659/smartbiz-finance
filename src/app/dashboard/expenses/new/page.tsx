import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { getFinanceFormOptions } from "@/server/services/finance";
import { getBankAccountOptions } from "@/server/services/bank-accounts";
import { ExpenseForm, CategoryForm } from "@/components/finance/forms";

export const metadata = { title: "Record expense | SmartBiz Finance" };

export default async function NewExpensePage() {
  const { businessId } = await requireBusinessContext("expenses:manage");
  const [{ categories, suppliers }, bankAccounts] = await Promise.all([getFinanceFormOptions(businessId), getBankAccountOptions(businessId)]);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/dashboard/expenses" className="text-sm text-electric hover:underline">← Expenses</Link>
        <h1 className="mt-2 text-2xl font-bold text-navy">Record an expense</h1>
        <p className="mt-1 text-sm text-slate-600">Amounts cannot be edited later; void the entry from its transaction page and re-enter it.</p>
      </div>
      <div className="rounded-2xl bg-white p-6 shadow-sm"><ExpenseForm categories={categories} suppliers={suppliers} bankAccounts={bankAccounts} /></div>
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-navy">Need another category?</h2>
        <div className="mt-3"><CategoryForm /></div>
      </div>
    </div>
  );
}
