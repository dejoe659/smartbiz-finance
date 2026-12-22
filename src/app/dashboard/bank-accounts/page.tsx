import { requireBusinessContext } from "@/server/session";
import { listBankAccounts } from "@/server/services/bank-accounts";
import { AddBankAccountForm, ToggleAccountButton } from "@/components/bank-accounts/account-form";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Bank accounts | SmartBiz Finance" };

export default async function BankAccountsPage() {
  const { businessId } = await requireBusinessContext("business:manage");
  const accounts = await listBankAccounts(businessId);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">Bank accounts</h1>
        <p className="mt-1 text-sm text-slate-600">
          Add every account your business uses, as many as you need. Staff can then choose an account when they record a payment, income or expense,
          and you can tag each statement you upload with its account. This is a list you keep yourself: the system does not connect to your bank and
          never asks for a PIN, password or card details.
        </p>
      </div>

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-navy">Your accounts ({accounts.length})</h2>
        {accounts.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">No accounts yet. Add the first one below.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {accounts.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className={a.isActive ? "" : "opacity-60"}>
                  <p className="font-medium text-navy">{a.nickname || a.bankName} {!a.isActive && <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">Off</span>}</p>
                  <p className="text-slate-600">{a.bankName} · {a.accountNumber} · {a.accountName}</p>
                  <p className="text-xs text-slate-500">Added {formatDate(a.createdAt)} · used by {a.uses} record{a.uses === 1 ? "" : "s"}</p>
                </div>
                <ToggleAccountButton id={a.id} isActive={a.isActive} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-navy">Add a bank account</h2>
        <p className="mb-4 mt-1 text-sm text-slate-600">Accounts are switched off, not deleted, so old records keep their link.</p>
        <AddBankAccountForm />
      </section>
    </div>
  );
}
