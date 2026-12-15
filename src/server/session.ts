import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { can, type AppRole, type Permission } from "@/lib/permissions";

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
