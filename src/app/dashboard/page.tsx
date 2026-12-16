import { requireBusinessContext } from "@/server/session";

export const metadata = { title: "Dashboard | SmartBiz Finance" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { user, business } = await requireBusinessContext();
  const { denied } = await searchParams;
  return (
    <div className="mx-auto max-w-4xl">
      {denied && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">You do not have access to that page.</p>}
      <h1 className="text-2xl font-bold text-navy">Welcome, {user.name}</h1>
      <p className="mt-1 text-slate-600">{business.name}</p>
      <p className="mt-6 rounded-xl bg-white p-6 text-sm text-slate-600 shadow-sm">
        The financial dashboard with live figures is built in Phase 6.
      </p>
    </div>
  );
}
