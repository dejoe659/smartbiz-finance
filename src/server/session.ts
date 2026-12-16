import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { can, type AppRole, type Permission } from "@/lib/permissions";
import { ActionError } from "@/server/action-utils";

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

/** Requires a signed-in user with an active business membership. Server-side authorization. */
export async function requireBusinessContext(permission?: Permission) {
  const session = await getSession();
  if (!session) redirect("/login");

  const membership = await prisma.businessMembership.findFirst({
    where: { userId: session.user.id, isActive: true },
    include: { business: true },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) redirect("/register");

  const role = membership.role as AppRole;
  if (permission && !can(role, permission)) redirect("/dashboard?denied=1");

  return { user: session.user, business: membership.business, role, businessId: membership.businessId };
}

/** For server actions: throws instead of redirecting when the user is not allowed. */
export async function requireActionContext(permission: Permission) {
  const session = await getSession();
  if (!session) throw new ActionError("Please sign in again.");
  const membership = await prisma.businessMembership.findFirst({
    where: { userId: session.user.id, isActive: true },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) throw new ActionError("No business found for this account.");
  const role = membership.role as AppRole;
  if (!can(role, permission)) throw new ActionError("You do not have permission to do that.");
  return { user: session.user, role, businessId: membership.businessId };
}
