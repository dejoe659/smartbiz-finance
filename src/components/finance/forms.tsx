"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { recordIncomeAction, recordExpenseAction, addExpenseCategoryAction } from "@/server/actions/finance";
import { incomeSchema, expenseSchema, INCOME_CATEGORIES, type IncomeInput, type ExpenseInput } from "@/validations/finance";
import { CHANNELS, channelLabel } from "@/validations/transaction";
import { Field, inputClass, buttonClass } from "@/components/auth/auth-shell";
import { AccountSelect, type AccountOption } from "@/components/bank-accounts/account-select";

type Opt = { id: string; name: string };
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
const ChannelSelect = ({ reg }: { reg: object }) => (
  <select className={inputClass} {...reg}>{CHANNELS.map((c) => <option key={c} value={c}>{channelLabel[c]}</option>)}</select>
);

export function IncomeForm({ customers, bankAccounts }: { customers: Opt[]; bankAccounts: AccountOption[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm<IncomeInput>({
    resolver: zodResolver(incomeSchema), defaultValues: { category: "Sales", channel: "CASH", date: today() },
  });
  const channel = useWatch({ control, name: "channel" });
  async function onSubmit(v: IncomeInput) {
    setError("");
    const res = await recordIncomeAction({ ...v, customerId: v.customerId || undefined, bankAccountId: v.bankAccountId || undefined });
    if (!res.ok) return setError(res.error);
    router.push("/dashboard/income");
    router.refresh();
  }
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" error={errors.category?.message}>
          <select className={inputClass} {...register("category")}>{INCOME_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        </Field>
        <Field label="Customer (optional)" error={errors.customerId?.message}>
          <select className={inputClass} {...register("customerId")}><option value="">No saved customer</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </Field>
        <Field label="Amount (₦)" error={errors.amount?.message}><input type="number" step="0.01" min="0" inputMode="decimal" className={inputClass} {...register("amount", { valueAsNumber: true })} /></Field>
        <Field label="Received by" error={errors.channel?.message}><ChannelSelect reg={register("channel")} /></Field>
        <AccountSelect accounts={bankAccounts} channel={channel} reg={register("bankAccountId")} label="Received into (optional)" />
        <Field label="Date" error={errors.date?.message}><input type="date" className={inputClass} {...register("date")} /></Field>
        <Field label="Reference (blank to generate)" error={errors.reference?.message}><input className={inputClass} {...register("reference")} /></Field>
      </div>
      <Field label="Description (optional)" error={errors.description?.message}><input className={inputClass} {...register("description")} /></Field>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button className={buttonClass} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Record income"}</button>
    </form>
  );
}

export function ExpenseForm({ categories, suppliers, bankAccounts }: { categories: Opt[]; suppliers: Opt[]; bankAccounts: AccountOption[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm<ExpenseInput>({
    resolver: zodResolver(expenseSchema), defaultValues: { channel: "CASH", date: today() },
  });
  const channel = useWatch({ control, name: "channel" });
  async function onSubmit(v: ExpenseInput) {
    setError("");
    const res = await recordExpenseAction({ ...v, supplierId: v.supplierId || undefined, bankAccountId: v.bankAccountId || undefined });
    if (!res.ok) return setError(res.error);
    router.push("/dashboard/expenses");
    router.refresh();
  }
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" error={errors.categoryId?.message}>
          <select className={inputClass} {...register("categoryId")}><option value="">Choose…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </Field>
        <Field label="Supplier (optional)" error={errors.supplierId?.message}>
          <select className={inputClass} {...register("supplierId")}><option value="">No saved supplier</option>{suppliers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </Field>
        <Field label="Amount (₦)" error={errors.amount?.message}><input type="number" step="0.01" min="0" inputMode="decimal" className={inputClass} {...register("amount", { valueAsNumber: true })} /></Field>
        <Field label="Paid by" error={errors.channel?.message}><ChannelSelect reg={register("channel")} /></Field>
        <AccountSelect accounts={bankAccounts} channel={channel} reg={register("bankAccountId")} label="Paid from (optional)" />
        <Field label="Date" error={errors.date?.message}><input type="date" className={inputClass} {...register("date")} /></Field>
        <Field label="Reference (blank to generate)" error={errors.reference?.message}><input className={inputClass} {...register("reference")} /></Field>
      </div>
      <Field label="Description (optional)" error={errors.description?.message}><input className={inputClass} {...register("description")} /></Field>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button className={buttonClass} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Record expense"}</button>
    </form>
  );
}

export function CategoryForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  return (
    <div>
      <div className="flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category, e.g. Generator fuel" maxLength={40} className={inputClass} />
        <button
          disabled={pending || !name.trim()}
          onClick={() => { setError(""); start(async () => { const r = await addExpenseCategoryAction(name); if (!r.ok) setError(r.error); else { setName(""); router.refresh(); } }); }}
          className="shrink-0 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-60"
        >
          Add
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}
