import { z } from "zod";
import { CHANNELS } from "@/validations/transaction";

export const INCOME_CATEGORIES = ["Sales", "Service fees", "Rent received", "Commission", "Other income"] as const;

const amount = z
  .number("Enter an amount")
  .positive("Amount must be greater than zero")
  .max(999_999_999_999.99, "Amount is too large")
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "Use at most 2 decimal places");
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date");

export const incomeSchema = z.object({
  category: z.enum(INCOME_CATEGORIES, "Choose a category"),
  customerId: z.string().optional(),
  amount,
  channel: z.enum(CHANNELS),
  bankAccountId: z.string().optional(),
  date,
  reference: z.string().trim().max(60).optional(),
  description: z.string().trim().max(200).optional(),
});
export type IncomeInput = z.infer<typeof incomeSchema>;

export const expenseSchema = z.object({
  categoryId: z.string().min(1, "Choose a category"),
  supplierId: z.string().optional(),
  amount,
  channel: z.enum(CHANNELS),
  bankAccountId: z.string().optional(),
  date,
  reference: z.string().trim().max(60).optional(),
  description: z.string().trim().max(200).optional(),
});
export type ExpenseInput = z.infer<typeof expenseSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Name is too short").max(40, "Name is too long"),
});
