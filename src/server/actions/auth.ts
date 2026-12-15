"use server";

import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAudit } from "@/server/audit";
import { registerSchema, type RegisterInput } from "@/validations/auth";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** Creates the user (password hashed by Better Auth), then the business and OWNER membership atomically. */
export async function registerAction(input: RegisterInput): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const d = parsed.data;

  let userId: string;
  try {
    const res = await auth.api.signUpEmail({
      body: { name: d.name, email: d.email, password: d.password },
    });
    userId = res.user.id;
  } catch (e) {
    if (e instanceof APIError) return { ok: false, error: e.message || "Could not create account" };
    return { ok: false, error: "Could not create account" };
  }

  const business = await prisma.$transaction(async (tx) => {
    const b = await tx.business.create({
      data: {
        name: d.businessName,
        category: d.businessCategory,
        phone: d.businessPhone || null,
        address: d.businessAddress || null,
      },
    });
    await tx.businessMembership.create({ data: { userId, businessId: b.id, role: "OWNER" } });
    const defaults = ["Rent", "Salaries", "Transport", "Utilities", "Stock Purchase", "Marketing", "Other"];
    await tx.expenseCategory.createMany({
      data: defaults.map((name) => ({ businessId: b.id, name })),
    });
    return b;
  });

  await logAudit({
    businessId: business.id,
    userId,
    action: "BUSINESS_REGISTERED",
    entity: "Business",
    entityId: business.id,
  });
  return { ok: true };
}
