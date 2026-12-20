import Link from "next/link";
import { Landmark, ShieldCheck, FileSpreadsheet, GitCompare, FileText, BarChart3, Users, ArrowRight } from "lucide-react";

const features = [
  { icon: GitCompare, title: "Payment reconciliation", text: "Import a bank statement CSV and match it against your recorded payments. Uncertain matches wait for your approval." },
  { icon: FileText, title: "Invoices", text: "Create numbered invoices with VAT, track what customers owe, and print or save them as PDF." },
  { icon: FileSpreadsheet, title: "Income and expenses", text: "Record sales and spending by category, with every entry kept in one ledger." },
  { icon: BarChart3, title: "Live dashboard", text: "Revenue, expenses, profit and outstanding balances, all worked out from your own records." },
  { icon: Users, title: "Team roles", text: "Owner, accountant and cashier accounts, each seeing only what their role allows." },
  { icon: ShieldCheck, title: "Private by design", text: "Each business only ever sees its own data, and every important action is logged." },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-surface">
      <header className="bg-navy text-white">
        <nav className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <span className="flex items-center gap-2 text-lg font-semibold"><Landmark className="h-6 w-6 text-electric" /> SmartBiz Finance</span>
          <div className="flex items-center gap-2">
            <Link href="/login" className="rounded-lg px-4 py-2 text-sm font-medium hover:bg-white/10">Sign in</Link>
            <Link href="/register" className="rounded-lg bg-electric px-4 py-2 text-sm font-semibold hover:bg-blue-600">Create account</Link>
          </div>
        </nav>
        <div className="mx-auto max-w-5xl px-6 pb-20 pt-12">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Payment reconciliation and financial management for Nigerian SMEs</h1>
          <p className="mt-4 max-w-2xl text-lg text-blue-100">
            Record income and expenses, reconcile payments against your bank statements, and keep invoices in order. Built for businesses in Nsukka and beyond.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register" className="inline-flex items-center gap-2 rounded-lg bg-electric px-6 py-3 font-semibold hover:bg-blue-600">Get started <ArrowRight className="h-4 w-4" /></Link>
            <Link href="/login" className="rounded-lg border border-white/30 px-6 py-3 font-semibold hover:bg-white/10">Sign in</Link>
            <Link href="/dashboard" className="rounded-lg px-6 py-3 font-semibold text-blue-100 hover:bg-white/10">Open dashboard</Link>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-6 py-14">
        <h2 className="text-2xl font-bold text-navy">What you can do</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-xl bg-white p-6 shadow-sm">
              <Icon className="h-6 w-6 text-electric" />
              <h3 className="mt-3 font-semibold text-navy">{title}</h3>
              <p className="mt-1 text-sm text-slate-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-navy p-8 text-white">
          <div><h2 className="text-xl font-bold">Ready to see where every naira goes?</h2><p className="mt-1 text-sm text-blue-100">Register your business in a minute and start recording.</p></div>
          <Link href="/register" className="rounded-lg bg-electric px-6 py-3 font-semibold hover:bg-blue-600">Create your business account</Link>
        </div>
      </section>
      <footer className="pb-8 text-center text-xs text-slate-500">SmartBiz Finance · Nsukka, Enugu State, Nigeria · Figures are not audited accounts.</footer>
    </main>
  );
}
