import { requireBusinessContext } from "@/server/session";
import { can } from "@/lib/permissions";
import { unreadCount } from "@/server/services/notifications";
import { Sidebar } from "@/components/dashboard/sidebar";

// Everything under /dashboard needs the signed-in user, so it renders per request.
export const instant = false;

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, business, role } = await requireBusinessContext();
  const unread = await unreadCount(business.id);
  const items = [
    { href: "/dashboard", label: "Dashboard", icon: "dashboard" as const },
    ...(can(role, "transactions:view") ? [{ href: "/dashboard/transactions", label: "Transactions", icon: "transactions" as const }] : []),
    ...(can(role, "invoices:manage") ? [{ href: "/dashboard/invoices", label: "Invoices", icon: "invoices" as const }] : []),
    ...(can(role, "income:manage") ? [{ href: "/dashboard/income", label: "Income", icon: "income" as const }] : []),
    ...(can(role, "expenses:manage") ? [{ href: "/dashboard/expenses", label: "Expenses", icon: "expenses" as const }] : []),
    ...(can(role, "customers:manage") ? [{ href: "/dashboard/customers", label: "Customers", icon: "customers" as const }] : []),
    ...(can(role, "expenses:manage") ? [{ href: "/dashboard/suppliers", label: "Suppliers", icon: "suppliers" as const }] : []),
    ...(can(role, "reconciliation:run") ? [{ href: "/dashboard/reconciliation", label: "Reconciliation", icon: "reconciliation" as const }] : []),
    ...(can(role, "reports:view") ? [{ href: "/dashboard/reports", label: "Reports", icon: "reports" as const }] : []),
    { href: "/dashboard/notifications", label: "Notifications", icon: "notifications" as const, badge: unread },
    ...(can(role, "reports:view") ? [{ href: "/dashboard/audit", label: "Audit trail", icon: "audit" as const }] : []),
    ...(can(role, "members:manage") ? [{ href: "/dashboard/team", label: "Team", icon: "team" as const }] : []),
    ...(can(role, "business:manage") ? [{ href: "/dashboard/bank-accounts", label: "Bank accounts", icon: "bank" as const }] : []),
    ...(can(role, "business:manage") ? [{ href: "/dashboard/settings", label: "Settings", icon: "settings" as const }] : []),
    { href: "/dashboard/account", label: "My account", icon: "account" as const },
  ];
  return (
    <div className="min-h-screen bg-surface lg:flex">
      <Sidebar items={items} businessName={business.name} userName={user.name} role={role} />
      <main className="min-w-0 flex-1 px-4 py-8 lg:px-10 print:p-0">{children}</main>
    </div>
  );
}
