import { requireBusinessContext } from "@/server/session";
import { listNotifications, syncReminders } from "@/server/services/notifications";
import { formatDateTime } from "@/lib/format";
import { MarkRead, MarkAllRead } from "@/components/notifications/controls";
import { Pager } from "@/components/finance/list-bits";

export const metadata = { title: "Notifications | SmartBiz Finance" };

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessId } = await requireBusinessContext("transactions:view");
  const sp = await searchParams;
  const page = Math.max(1, Math.floor(Number(Array.isArray(sp.page) ? sp.page[0] : sp.page)) || 1);
  await syncReminders(businessId);
  const d = await listNotifications(businessId, page);
  const unread = d.rows.filter((n) => !n.isRead).length;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-navy">Notifications</h1><p className="mt-1 text-sm text-slate-600">Reconciliation results, overdue invoices and pending payments.</p></div>
        <MarkAllRead disabled={unread === 0} />
      </div>
      <div className="divide-y rounded-2xl bg-white shadow-sm">
        {d.rows.length === 0 && <p className="p-6 text-sm text-slate-500">Nothing yet.</p>}
        {d.rows.map((n) => (
          <div key={n.id} className={`flex items-start justify-between gap-4 p-4 ${n.isRead ? "" : "bg-blue-50/50"}`}>
            <div>
              <p className="text-sm font-semibold text-navy">{!n.isRead && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-electric align-middle" />}{n.title}</p>
              <p className="mt-0.5 text-sm text-slate-700">{n.message}</p>
              <p className="mt-1 text-xs text-slate-500">{formatDateTime(n.createdAt)}</p>
            </div>
            {!n.isRead && <MarkRead id={n.id} />}
          </div>
        ))}
      </div>
      <Pager base={new URLSearchParams()} page={page} pages={d.pages} />
    </div>
  );
}
