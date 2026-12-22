"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Landmark, LayoutDashboard, Users, Settings, Menu, X, ArrowLeftRight, GitCompare, TrendingUp, Receipt, Contact, Truck, FileText, BarChart3, Bell, Building2, ScrollText, UserCircle } from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";

type Item = { badge?: number; href: string; label: string; icon: "dashboard" | "team" | "settings" | "transactions" | "reconciliation" | "income" | "expenses" | "customers" | "suppliers" | "invoices" | "reports" | "notifications" | "audit" | "account" | "bank" };
const icons = { dashboard: LayoutDashboard, transactions: ArrowLeftRight, reconciliation: GitCompare, income: TrendingUp, expenses: Receipt, customers: Contact, suppliers: Truck, invoices: FileText, reports: BarChart3, notifications: Bell, audit: ScrollText, account: UserCircle, bank: Building2, team: Users, settings: Settings };

export function Sidebar({ items, businessName, userName, role }: { items: Item[]; businessName: string; userName: string; role: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  const nav = (
    <nav className="flex-1 space-y-1 px-3">
      {items.map((it) => {
        const Icon = icons[it.icon];
        const active = it.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            onClick={() => setOpen(false)}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${active ? "bg-electric text-white" : "text-blue-100 hover:bg-white/10"}`}
          >
            <Icon className="h-4 w-4" /> {it.label}
            {!!it.badge && <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-xs font-semibold text-white">{it.badge > 99 ? "99+" : it.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      <div className="flex items-center justify-between bg-navy px-4 py-3 text-white lg:hidden print:hidden">
        <span className="flex items-center gap-2 font-semibold"><Landmark className="h-5 w-5 text-electric" /> SmartBiz Finance</span>
        <button onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X /> : <Menu />}</button>
      </div>
      <aside className={`${open ? "flex" : "hidden"} print:!hidden w-full flex-col gap-4 bg-navy py-5 text-white lg:flex lg:min-h-screen lg:w-64 lg:shrink-0`}>
        <div className="hidden items-center gap-2 px-5 text-lg font-semibold lg:flex"><Landmark className="h-6 w-6 text-electric" /> SmartBiz Finance</div>
        <div className="px-5">
          <p className="truncate text-sm font-semibold">{businessName}</p>
          <p className="truncate text-xs text-blue-200">{userName} · {role.toLowerCase()}</p>
        </div>
        {nav}
        <div className="px-3"><SignOutButton /></div>
      </aside>
    </>
  );
}
