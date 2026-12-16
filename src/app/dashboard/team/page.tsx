import { prisma } from "@/lib/db";
import { requireBusinessContext } from "@/server/session";
import { AddMemberForm } from "@/components/team/add-member-form";
import { MemberActions } from "@/components/team/member-actions";

export const metadata = { title: "Team | SmartBiz Finance" };

export default async function TeamPage() {
  const { businessId, user } = await requireBusinessContext("members:manage");
  const members = await prisma.businessMembership.findMany({
    where: { businessId },
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-bold text-navy">Team</h1>
      <p className="mt-1 text-sm text-slate-600">Add accountants and cashiers and control what they can access.</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <section className="rounded-2xl bg-white p-4 shadow-sm lg:col-span-3">
          <ul className="divide-y divide-slate-100">
            {members.map((m) => (
              <li key={m.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{m.user.name} {m.userId === user.id && <span className="text-xs font-normal text-slate-500">(you)</span>}</p>
                  <p className="truncate text-xs text-slate-500">{m.user.email} · {m.role.toLowerCase()}{!m.isActive && " · deactivated"}</p>
                </div>
                {m.role !== "OWNER" && m.userId !== user.id && <MemberActions membershipId={m.id} role={m.role} isActive={m.isActive} />}
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-2xl bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="mb-4 font-semibold text-navy">Add employee</h2>
          <AddMemberForm />
        </section>
      </div>
    </div>
  );
}
