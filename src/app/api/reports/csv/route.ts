import { NextResponse } from "next/server";
import { requireActionContext } from "@/server/session";
import { logAudit } from "@/server/audit";
import { toCsv } from "@/lib/csv";
import { getReceivables, getReportSummary, getTransactionsForExport, lagosDay, parseRange } from "@/server/services/reports";

const TYPES = ["transactions", "profit-loss", "receivables", "reconciliation"] as const;

export async function GET(req: Request) {
  let ctx;
  try {
    ctx = await requireActionContext("reports:view");
  } catch {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }
  const url = new URL(req.url);
  const type = url.searchParams.get("type") as (typeof TYPES)[number];
  if (!TYPES.includes(type)) return NextResponse.json({ error: "Unknown report" }, { status: 400 });
  const sp = Object.fromEntries(url.searchParams);
  const range = parseRange(sp);
  const day = (d: Date) => lagosDay(d);

  let csv = "";
  if (type === "transactions" || type === "reconciliation") {
    const rows = await getTransactionsForExport(ctx.businessId, range, type === "reconciliation");
    csv = type === "transactions"
      ? toCsv(["Date", "Reference", "Type", "Channel", "Bank account", "Status", "Reconciliation", "Amount (NGN)", "Description", "Void reason"], rows.map((t) => [day(t.transactionDate), t.reference, t.type, t.channel, t.bankAccount ? t.bankAccount.nickname || t.bankAccount.bankName : "", t.status, t.reconStatus, t.amount.toFixed(2), t.description, t.voidReason]))
      : toCsv(["Date", "Reference", "Channel", "Bank account", "Reconciliation status", "Amount (NGN)", "Description"], rows.map((t) => [day(t.transactionDate), t.reference, t.channel, t.bankAccount ? t.bankAccount.nickname || t.bankAccount.bankName : "", t.reconStatus, t.amount.toFixed(2), t.description]));
  } else if (type === "profit-loss") {
    const s = await getReportSummary(ctx.businessId, range);
    csv = toCsv(["Section", "Item", "Entries", "Amount (NGN)"], [
      ...s.incomeSources.map((i) => ["Income", i.source, i.count, i.amount.toFixed(2)]),
      ["Income", "TOTAL REVENUE", "", s.revenue.toFixed(2)],
      ...s.expenses.map((e) => ["Expenses", e.category, e.count, e.amount.toFixed(2)]),
      ["Expenses", "TOTAL EXPENSES", "", s.totalExpenses.toFixed(2)],
      ["Result", "NET PROFIT", "", s.netProfit.toFixed(2)],
    ]);
  } else {
    const r = await getReceivables(ctx.businessId);
    csv = toCsv(["Invoice", "Customer", "Phone", "Issued", "Due", "Status", "Days overdue", "Total (NGN)", "Paid (NGN)", "Balance (NGN)"], r.rows.map((i) => [i.number, i.customer, i.phone, day(i.issued), day(i.due), i.status, i.daysOverdue, i.total.toFixed(2), i.paid.toFixed(2), i.balance.toFixed(2)]));
  }

  await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "REPORT_EXPORTED", entity: "Report", details: { type, from: range.fromRaw, to: range.toRaw } });
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="smartbiz-${type}-${range.fromRaw}_to_${range.toRaw}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
