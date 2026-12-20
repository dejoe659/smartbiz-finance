import { requireBusinessContext } from "@/server/session";
import { ChangePasswordForm } from "@/components/account/change-password-form";

export const metadata = { title: "My account | SmartBiz Finance" };

export default async function AccountPage() {
  const { user, role, business } = await requireBusinessContext();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">My account</h1>
        <p className="mt-1 text-sm text-slate-600">{user.name} · {user.email} · {role.toLowerCase()} at {business.name}</p>
      </div>
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="mb-4 font-semibold text-navy">Change password</h2>
        <ChangePasswordForm />
        <p className="mt-4 text-xs text-slate-500">Forgot your current password? Sign out and use &ldquo;Forgot password?&rdquo; on the sign-in page. If email is not set up yet, ask your business owner to reset it for you from the Team page.</p>
      </div>
    </div>
  );
}
