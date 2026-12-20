import "server-only";
import { prisma } from "@/lib/db";
import { parseLagosDate } from "@/validations/transaction";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const PAGE = 25;

export function parseAuditFilters(sp: SP) {
  const fromRaw = parseLagosDate(one(sp.from)) ? one(sp.from) : "";
  const toRaw = parseLagosDate(one(sp.to)) ? one(sp.to) : "";
  return {
    action: one(sp.action).trim().toUpperCase().replace(/[^A-Z_]/g, "").slice(0, 40), userId: one(sp.user).slice(0, 40), fromRaw, toRaw,
    from: fromRaw ? new Date(`${fromRaw}T00:00:00+01:00`) : undefined, to: toRaw ? parseLagosDate(toRaw, true) ?? undefined : undefined,
    page: Math.max(1, Math.floor(Number(one(sp.page))) || 1),
  };
}

export async function listAudit(businessId: string, f: ReturnType<typeof parseAuditFilters>) {
  const where = {
    businessId,
    ...(f.action ? { action: { contains: f.action } } : {}),
    ...(f.userId ? { userId: f.userId } : {}),
    ...(f.from || f.to ? { createdAt: { ...(f.from ? { gte: f.from } : {}), ...(f.to ? { lte: f.to } : {}) } } : {}),
  };
  const [total, rows, members] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, take: PAGE, skip: (f.page - 1) * PAGE, include: { user: { select: { name: true } } } }),
    prisma.businessMembership.findMany({ where: { businessId }, select: { user: { select: { id: true, name: true } } } }),
  ]);
  return {
    total, pages: Math.max(1, Math.ceil(total / PAGE)), users: members.map((m) => m.user),
    rows: rows.map((r) => ({ id: r.id, date: r.createdAt, user: r.user?.name ?? "System", action: r.action, entity: r.entity, entityId: r.entityId, details: r.details })),
  };
}

/** Short, readable summary of the details JSON. Long values are cut so one row cannot flood the page. */
export function summarize(details: unknown): string {
  if (!details || typeof details !== "object") return "";
  return Object.entries(details as Record<string, unknown>)
    .filter(([, v]) => v !== null && v !== "" && typeof v !== "object")
    .slice(0, 6).map(([k, v]) => `${k}: ${String(v).slice(0, 60)}`).join(" · ");
}
