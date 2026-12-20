import { z } from "zod";

export type PartyKind = "customer" | "supplier";

const phone = z
  .string().trim().max(20)
  .refine((v) => v === "" || /^(\+?234|0)[789][01]\d{8}$/.test(v.replace(/[\s-]/g, "")), "Enter a valid Nigerian phone number")
  .optional();

export const partySchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(100),
  phone,
  email: z.string().trim().max(120).refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email").optional(),
  address: z.string().trim().max(200).optional(),
});
export type PartyInput = z.infer<typeof partySchema>;
