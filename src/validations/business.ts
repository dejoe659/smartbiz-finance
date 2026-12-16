import { z } from "zod";
import { BUSINESS_CATEGORIES } from "@/validations/auth";

export const businessSchema = z.object({
  name: z.string().trim().min(2, "Enter the business name").max(120),
  category: z.enum(BUSINESS_CATEGORIES),
  phone: z.string().trim().max(20).optional(),
  email: z.string().trim().email("Enter a valid email").or(z.literal("")).optional(),
  address: z.string().trim().max(200).optional(),
});
export type BusinessInput = z.infer<typeof businessSchema>;

export const EMPLOYEE_ROLES = ["ACCOUNTANT", "CASHIER"] as const;

export const addMemberSchema = z.object({
  name: z.string().trim().min(2, "Enter the employee's name").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters").max(128),
  role: z.enum(EMPLOYEE_ROLES),
});
export type AddMemberInput = z.infer<typeof addMemberSchema>;
