import { z } from "zod";

export const BUSINESS_CATEGORIES = [
  "Retail", "Food and Beverages", "Fashion and Tailoring", "Services",
  "Agriculture", "Technology", "Education", "Health", "Transport", "Other",
] as const;

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters").max(128),
  businessName: z.string().trim().min(2, "Enter your business name").max(120),
  businessCategory: z.enum(BUSINESS_CATEGORIES),
  businessPhone: z.string().trim().max(20).optional(),
  businessAddress: z.string().trim().max(200).optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

export const forgotSchema = z.object({ email: z.string().trim().email("Enter a valid email") });

export const resetSchema = z.object({
  password: z.string().min(8, "At least 8 characters").max(128),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z.string().min(8, "At least 8 characters").max(128),
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { message: "Passwords do not match", path: ["confirm"] })
  .refine((v) => v.newPassword !== v.currentPassword, { message: "Choose a different password", path: ["newPassword"] });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
