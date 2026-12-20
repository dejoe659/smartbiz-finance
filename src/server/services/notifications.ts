import "server-only";
import { prisma } from "@/lib/db";
import { refreshOverdue } from "@/server/services/invoices";
import { formatNaira } from "@/lib/format";

export async function unreadCount(businessId: string) {
  return prisma.notification.count({ where: { businessId, isRead: false } });
}

/** Creates reminders for overdue invoices and old pending payments, once each, so the list stays useful instead of noisy. */
export async function syncReminders(businessId: string) {
  await refreshOverdue(businessId);
  const [overdue, existing, pendingOld, pendingNote] = await Promise.all([
    prisma.invoice.findMany({ where: { businessId, status: "OVERDUE" }, select: { invoiceNumber: true, total: true, amountPaid: true, customer: { select: { name: true } } }, take: 100 }),
    prisma.notification.findMany({ where: { businessId, type: "OVERDUE_INVOICE" }, select: { message: true }, take: 2000 }),
    prisma.transaction.count({ where: { businessId, status: "PENDING", transactionDate: { lt: new Date(Date.now() - 2 * 864e5) } } }),
    prisma.notification.count({ where: { businessId, type: "PENDING_PAYMENT", isRead: false } }),
  ]);
  const seen = existing.map((e) => e.message);
  const fresh = overdue.filter((i) => !seen.some((m) => m.includes(i.invoiceNumber)));
  if (fresh.length) {
    await prisma.notification.createMany({
      data: fresh.map((i) => ({
        businessId, type: "OVERDUE_INVOICE" as const, title: "Invoice overdue",
        message: `${i.invoiceNumber}${i.customer ? ` for ${i.customer.name}` : ""} is overdue. ${formatNaira(Number(i.total) - Number(i.amountPaid))} is still unpaid.`,
      })),
    });
  }
  if (pendingOld > 0 && pendingNote === 0) {
    await prisma.notification.create({
      data: { businessId, type: "PENDING_PAYMENT", title: "Payments still pending", message: `${pendingOld} payments have been pending for more than 2 days. Confirm or mark them failed.` },
    });
  }
}

export async function listNotifications(businessId: string, page: number) {
  const take = 20;
  const [total, rows] = await Promise.all([
    prisma.notification.count({ where: { businessId } }),
    prisma.notification.findMany({ where: { businessId }, orderBy: { createdAt: "desc" }, take, skip: (page - 1) * take }),
  ]);
  return { total, pages: Math.max(1, Math.ceil(total / take)), rows };
}
