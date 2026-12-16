"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import { requireActionContext } from "@/server/session";
import { logAudit } from "@/server/audit";
import { businessSchema, addMemberSchema, EMPLOYEE_ROLES, type BusinessInput, type AddMemberInput } from "@/validations/business";
import type { ActionResult } from "@/server/actions/auth";

function fail(e: unknown): ActionResult {
  return { ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
}

export async function updateBusinessAction(input: BusinessInput): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext("business:manage");
    const parsed = businessSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
    const d = parsed.data;
    await prisma.business.update({
      where: { id: ctx.businessId },
      data: { name: d.name, category: d.category, phone: d.phone || null, email: d.email || null, address: d.address || null },
    });
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "BUSINESS_UPDATED", entity: "Business", entityId: ctx.businessId });
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Creates an employee login without signing the owner out, and links them to this business only. */
export async function addMemberAction(input: AddMemberInput): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext("members:manage");
    const parsed = addMemberSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
    const d = parsed.data;

    const existing = await prisma.user.findUnique({ where: { email: d.email } });
    if (existing) return { ok: false, error: "That email already has an account." };

    const authCtx = await auth.$context;
    const hash = await authCtx.password.hash(d.password);
    const id = crypto.randomUUID();

    const membership = await prisma.$transaction(async (tx) => {
      await tx.user.create({
        data: {
          id,
          name: d.name,
          email: d.email,
          emailVerified: true,
          accounts: { create: { id: crypto.randomUUID(), accountId: id, providerId: "credential", password: hash } },
        },
      });
      return tx.businessMembership.create({ data: { userId: id, businessId: ctx.businessId, role: d.role } });
    });

    await logAudit({
      businessId: ctx.businessId, userId: ctx.user.id, action: "MEMBER_ADDED",
      entity: "BusinessMembership", entityId: membership.id, details: { email: d.email, role: d.role },
    });
    revalidatePath("/dashboard/team");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

async function loadManageableMember(membershipId: string, businessId: string, actingUserId: string) {
  const m = await prisma.businessMembership.findFirst({ where: { id: membershipId, businessId } });
  if (!m) throw new Error("Team member not found.");
  if (m.role === "OWNER") throw new Error("The business owner cannot be changed.");
  if (m.userId === actingUserId) throw new Error("You cannot change your own access.");
  return m;
}

export async function setMemberRoleAction(membershipId: string, role: string): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext("members:manage");
    if (!(EMPLOYEE_ROLES as readonly string[]).includes(role)) return { ok: false, error: "Invalid role." };
    const m = await loadManageableMember(membershipId, ctx.businessId, ctx.user.id);
    await prisma.businessMembership.update({ where: { id: m.id }, data: { role: role as (typeof EMPLOYEE_ROLES)[number] } });
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: "MEMBER_ROLE_CHANGED", entity: "BusinessMembership", entityId: m.id, details: { from: m.role, to: role } });
    revalidatePath("/dashboard/team");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function setMemberActiveAction(membershipId: string, active: boolean): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext("members:manage");
    const m = await loadManageableMember(membershipId, ctx.businessId, ctx.user.id);
    await prisma.businessMembership.update({ where: { id: m.id }, data: { isActive: active } });
    if (!active) await prisma.session.deleteMany({ where: { userId: m.userId } }); // sign them out everywhere
    await logAudit({ businessId: ctx.businessId, userId: ctx.user.id, action: active ? "MEMBER_REACTIVATED" : "MEMBER_DEACTIVATED", entity: "BusinessMembership", entityId: m.id });
    revalidatePath("/dashboard/team");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
