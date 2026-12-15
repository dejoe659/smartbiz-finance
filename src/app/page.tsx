import { Landmark, ShieldCheck, FileSpreadsheet } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen bg-surface">
      <section className="bg-navy text-white">
        <div className="mx-auto max-w-5xl px-6 py-20">
          <div className="flex items-center gap-2 text-electric">
            <Landmark className="h-6 w-6" />
            <span className="text-lg font-semibold text-white">SmartBiz Finance</span>
          </div>
          <h1 className="mt-8 text-4xl font-bold tracking-tight sm:text-5xl">
            Payment reconciliation and financial management for Nigerian SMEs
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-blue-100">
            Record income and expenses, reconcile payments against bank statements, and
            generate reports, built for businesses in Nsukka and beyond.
          </p>
        </div>
      </section>
      <section className="mx-auto grid max-w-5xl gap-6 px-6 py-12 sm:grid-cols-2">
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <ShieldCheck className="h-6 w-6 text-electric" />
          <h2 className="mt-3 font-semibold">Secure by design</h2>
          <p className="mt-1 text-sm text-slate-600">Role-based access and per-business data isolation.</p>
        </div>
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <FileSpreadsheet className="h-6 w-6 text-electric" />
          <h2 className="mt-3 font-semibold">CSV statement matching</h2>
          <p className="mt-1 text-sm text-slate-600">Compare your records with bank statements and review matches.</p>
        </div>
      </section>
    </main>
  );
}
