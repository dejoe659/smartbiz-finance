import Link from "next/link";
import { requireBusinessContext } from "@/server/session";
import { can } from "@/lib/permissions";
import { getDashboardData } from "@/server/services/dashboard";
import { formatNaira, formatDate } from "@/lib/format";
import { RevenueExpenseChart, ProfitChart, CategoryChart } from "@/components/dashboard/charts";

export const metadata = { title: "Dashboard | SmartBiz Finance" };

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "good" | "bad" | "warn" }) {
  const color = tone === "good" ? "text-emerald-600" : tone === "bad" ? "text-red-600" : tone === "warn" ? "text-amber-600" : "text-navy";
  return (
    <div className="rounded-xl bg-white p-5 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-2 text-2xl font-bold ${color}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

const statusStyle: Record<string, string> = {
  SUCCESSFUL: "bg-emerald-50 text-emerald-700",
  PENDING: "bg-amber-50 text-amber-700",
  FAILED: "bg-red-50 text-red-700",
  VOID: "bg-slate-100 text-slate-600",
  REVERSED: "bg-slate-100 text-slate-600",
};

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { user, business, role, businessId } = await requireBusinessContext();
  const { denied } = await searchParams;

  if (!can(role, "reports:view")) {
    return (
      <div className="mx-auto max-w-3xl">
        {denied && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">You do not have access to that page.</p>}
        <h1 className="text-2xl font-bold text-navy">Welcome, {user.name}</h1>
        <p className="mt-1 text-slate-600">{business.name}</p>
        <p className="mt-6 rounded-xl bg-white p-6 text-sm text-slate-600 shadow-sm">Use the menu to record sales and payments.</p>
      </div>
    );
  }

  const d = await getDashboardData(businessId);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {denied && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">You do not have access to that page.</p>}
      <div>
        <h1 className="text-2xl font-bold text-navy">Financial dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">{business.name} · all figures calculated from your recorded transactions</p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total revenue" value={formatNaira(d.revenue)} />
        <Stat label="Total expenses" value={formatNaira(d.expenses)} />
        <Stat label="Net profit" value={formatNaira(d.netProfit)} tone={d.netProfit >= 0 ? "good" : "bad"} hint={`Gross profit ${formatNaira(d.grossProfit)}`} />
        <Stat label="Outstanding from customers" value={formatNaira(d.outstanding)} tone="warn" hint={`${d.outstandingCount} open invoice${d.outstandingCount === 1 ? "" : "s"}`} />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Transactions" value={String(d.totalTransactions)} />
        <Stat label="Successful" value={String(d.successful)} tone="good" />
        <Stat label="Pending" value={String(d.pending)} tone="warn" />
        <Stat label="Failed" value={String(d.failed)} tone="bad" />
        <Stat label="Reconciled / unmatched" value={`${d.reconciled} / ${d.unmatched}`} hint="Incoming non-cash payments" />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold text-navy">Revenue vs expenses (6 months)</h2>
          <RevenueExpenseChart data={d.monthly} />
        </div>
        <div className="rounded-xl bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold text-navy">Profit and loss by month</h2>
          <ProfitChart data={d.monthly} />
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-5">
        <div className="rounded-xl bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="mb-3 font-semibold text-navy">Expenses by category</h2>
          <CategoryChart data={d.categories} />
        </div>
        <div className="rounded-xl bg-white p-5 shadow-sm lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-navy">Recent transactions</h2>
            <Link href="/dashboard/transactions" className="text-sm text-electric hover:underline">View all</Link>
          </div>
          {d.recent.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No transactions yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-slate-500">
                  <tr><th className="py-2 pr-3">Date</th><th className="pr-3">Reference</th><th className="pr-3">Channel</th><th className="pr-3 text-right">Amount</th><th>Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {d.recent.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2 pr-3 whitespace-nowrap">{formatDate(t.transactionDate)}</td>
                      <td className="pr-3 max-w-[10rem] truncate font-mono text-xs">{t.reference}</td>
                      <td className="pr-3">{t.channel.replace("_", " ").toLowerCase()}</td>
                      <td className={`pr-3 text-right font-medium whitespace-nowrap ${t.type === "INCOME" ? "text-emerald-600" : "text-slate-800"}`}>{t.type === "INCOME" ? "+" : "-"}{formatNaira(t.amount)}</td>
                      <td><span className={`rounded-full px-2 py-0.5 text-xs ${statusStyle[t.status] ?? ""}`}>{t.status.toLowerCase()}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <p className="text-xs text-slate-500">
        Management figures from recorded transactions only. Gross profit = revenue minus stock purchases; net profit = revenue minus all expenses.
        These are not audited financial statements and exclude tax and depreciation.
      </p>
    </div>
  );
}
