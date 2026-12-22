import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusinessContext } from "@/server/session";
import { can } from "@/lib/permissions";
import { getTransactionDetail } from "@/server/services/transactions";
import { formatNaira, formatDate, formatDateTime } from "@/lib/format";
import { channelLabel } from "@/validations/transaction";
import { bankAccountLabel } from "@/validations/bank-account";
import { StatusBadge, ReconBadge } from "@/components/transactions/badges";
import { TransactionActions } from "@/components/transactions/void-panel";

export const metadata = { title: "Transaction | SmartBiz Finance" };

export default async function TransactionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, role, businessId } = await requireBusinessContext("transactions:view");
  const data = await getTransactionDetail(businessId, id, role === "CASHIER" ? user.id : null);
  if (!data) notFound();
  const { t, history } = data;

  const customer = t.payment?.customer?.name ?? t.income?.customer?.name ?? t.payment?.payerName ?? null;
  const rows: [string, React.ReactNode][] = [
    ["Reference", <span key="r" className="font-mono text-xs">{t.reference}</span>],
    ["Type", t.type === "INCOME" ? "Income" : "Expense"],
    ["Amount", <span key="a" className="font-semibold">{formatNaira(Number(t.amount))}</span>],
    ["Channel", channelLabel[t.channel]],
    ["Bank account", t.bankAccount ? bankAccountLabel(t.bankAccount) : "-"],
    ["Date", formatDate(t.transactionDate)],
    ["Status", <StatusBadge key="s" status={t.status} />],
    ["Reconciliation", t.type === "INCOME" && t.channel !== "CASH" ? <ReconBadge key="c" status={t.reconStatus} /> : "Not applicable"],
    ["Customer", customer ?? "-"],
    ["Invoice", t.payment?.invoice ? t.payment.invoice.invoiceNumber : "-"],
    ["Category", t.income?.category ?? t.expense?.category?.name ?? "-"],
    ["Supplier", t.expense?.supplier?.name ?? "-"],
    ["Description", t.description ?? "-"],
  ];
  if (t.voidedAt) rows.push(["Voided", `${formatDateTime(t.voidedAt)} · ${t.voidReason ?? ""}`]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/dashboard/transactions" className="text-sm text-electric hover:underline">← Transactions</Link>
        <h1 className="mt-2 text-2xl font-bold text-navy">Transaction details</h1>
      </div>
      <dl className="divide-y divide-slate-100 rounded-2xl bg-white px-6 shadow-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-3 gap-4 py-3 text-sm"><dt className="text-slate-500">{k}</dt><dd className="col-span-2 break-words">{v}</dd></div>
        ))}
      </dl>
      <TransactionActions id={t.id} status={t.status} canManage={can(role, "transactions:void")} />
      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-navy">History</h2>
        {history.length === 0 ? <p className="mt-2 text-sm text-slate-500">No recorded changes.</p> : (
          <ul className="mt-3 space-y-2 text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap justify-between gap-2"><span>{h.action.replaceAll("_", " ").toLowerCase()} · {h.user?.name ?? "system"}</span><span className="text-slate-500">{formatDateTime(h.createdAt)}</span></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
