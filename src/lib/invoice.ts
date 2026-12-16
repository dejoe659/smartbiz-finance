export type InvoiceStatusValue = "DRAFT" | "UNPAID" | "PARTIALLY_PAID" | "PAID" | "OVERDUE" | "VOID";

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Status of an issued invoice from what has been paid so far. */
export function computeInvoiceStatus(total: number, paid: number, dueDate: Date, now = new Date()): InvoiceStatusValue {
  if (round2(paid) >= round2(total)) return "PAID";
  if (dueDate.getTime() < now.getTime()) return "OVERDUE";
  return paid > 0 ? "PARTIALLY_PAID" : "UNPAID";
}
