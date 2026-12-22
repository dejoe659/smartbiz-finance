import { z } from "zod";

export const CHANNELS = ["CASH", "BANK_TRANSFER", "POS", "USSD", "ONLINE", "MOBILE_MONEY", "CHEQUE", "QR_CODE", "OTHER"] as const;
export const TX_STATUSES = ["SUCCESSFUL", "PENDING", "FAILED", "VOID", "REVERSED"] as const;
export const RECON_STATUSES = ["MATCHED", "UNMATCHED", "PARTIALLY_MATCHED", "DUPLICATE", "PENDING_REVIEW", "DISPUTED"] as const;
export const TX_TYPES = ["INCOME", "EXPENSE"] as const;

export const channelLabel: Record<string, string> = {
  CASH: "Cash", BANK_TRANSFER: "Bank transfer", POS: "POS", USSD: "USSD", ONLINE: "Online", MOBILE_MONEY: "Mobile money / wallet", CHEQUE: "Cheque", QR_CODE: "QR code", OTHER: "Other",
};

export const recordPaymentSchema = z.object({
  invoiceId: z.string().optional(),
  customerId: z.string().optional(),
  payerName: z.string().trim().max(100).optional(),
  amount: z
    .number("Enter an amount")
    .positive("Amount must be greater than zero")
    .max(999_999_999_999.99, "Amount is too large")
    .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "Use at most 2 decimal places"),
  channel: z.enum(CHANNELS),
  bankAccountId: z.string().optional(),
  status: z.enum(["SUCCESSFUL", "PENDING", "FAILED"]),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date"),
  reference: z.string().trim().max(60).optional(),
  description: z.string().trim().max(200).optional(),
});
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;

export const voidSchema = z.object({
  reason: z.string().trim().min(5, "Give a reason (at least 5 characters)").max(300),
});

/** Parses YYYY-MM-DD as midday in Africa/Lagos (UTC+1). Returns null if invalid. */
export function parseLagosDate(s: string, endOfDay = false): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T${endOfDay ? "23:59:59.999" : "12:00:00"}+01:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}
