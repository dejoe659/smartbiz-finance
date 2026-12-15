import { requireBusinessContext } from "@/server/session";
import { SignOutButton } from "@/components/auth/sign-out-button";

export const metadata = { title: "Dashboard | SmartBiz Finance" };
// Signed-in pages depend on the request cookies, so they render per request.
export const instant = false;

export default async function DashboardPage() {
  const { user, business, role } = await requireBusinessContext();
  return (
    <main className="min-h-screen bg-surface">
      <header className="flex items-center justify-between bg-navy px-6 py-4 text-white">
        <span className="font-semibold">SmartBiz Finance</span>
        <SignOutButton />
      </header>
      <section className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="text-2xl font-bold text-navy">Welcome, {user.name}</h1>
        <p className="mt-1 text-slate-600">{business.name} · {role.toLowerCase()}</p>
        <p className="mt-6 rounded-xl bg-white p-6 text-sm text-slate-600 shadow-sm">
          Authentication works. The financial dashboard is built in Phase 6.
        </p>
      </section>
    </main>
  );
}
