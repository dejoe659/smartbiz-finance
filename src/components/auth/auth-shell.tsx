import Link from "next/link";
import { Landmark } from "lucide-react";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden bg-navy p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Link href="/" className="flex items-center gap-2 text-lg font-semibold">
          <Landmark className="h-6 w-6 text-electric" /> SmartBiz Finance
        </Link>
        <div>
          <h2 className="text-3xl font-bold leading-tight">Know where every naira goes.</h2>
          <p className="mt-3 max-w-md text-blue-100">
            Record sales, track expenses and reconcile payments against your bank statements, built for Nigerian SMEs.
          </p>
        </div>
        <p className="text-sm text-blue-200">Nsukka, Enugu State, Nigeria</p>
      </div>
      <div className="flex items-center justify-center bg-surface px-6 py-12">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-navy">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <div className="mt-1">{children}</div>
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  );
}

export const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-electric focus:ring-2 focus:ring-electric/20";
export const buttonClass =
  "w-full rounded-lg bg-electric px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60";
