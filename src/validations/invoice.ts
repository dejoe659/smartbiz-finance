import { z } from "zod";

export const TAX_RATES = [0, 7.5] as const;
export const INVOICE_FILTERS = ["DRAFT", "UNPAID", "PARTIALLY_PAID", "PAID", "OVERDUE", "VOID"] as const;

const money = (msg: string) =>
  z.number(msg).positive("Must be greater than zero").max(999_999_999.99, "Too large")
    .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "Use at most 2 decimal places");

export const invoiceSchema = z.object({
  customerId: z.string().min(1, "Choose a customer"),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose an issue date"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a due date"),
  taxRate: z.number().refine((n) => (TAX_RATES as readonly number[]).includes(n), "Invalid tax rate"),
  notes: z.string().trim().max(400).optional(),
  asDraft: z.boolean(),
  items: z.array(z.object({
    description: z.string().trim().min(2, "Describe the item").max(150),
    quantity: money("Enter a quantity"),
    unitPrice: money("Enter a price"),
  })).min(1, "Add at least one item").max(30, "At most 30 items"),
});
export type InvoiceInput = z.infer<typeof invoiceSchema>;
