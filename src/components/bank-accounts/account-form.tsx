"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addBankAccountAction, setBankAccountActiveAction } from "@/server/actions/bank-accounts";
import { bankAccountSchema, BANKS, type BankAccountInput } from "@/validations/bank-account";
import { Field, inputClass, buttonClass } from "@/components/auth/auth-shell";

export function AddBankAccountForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<BankAccountInput>({ resolver: zodResolver(bankAccountSchema) });

  async function onSubmit(v: BankAccountInput) {
    setError("");
    const res = await addBankAccountAction({ ...v, nickname: v.nickname || undefined });
    if (!res.ok) return setError(res.error);
    reset();
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Bank or provider" error={errors.bankName?.message}>
          <input list="bank-list" className={inputClass} placeholder="Choose or type a name" {...register("bankName")} />
          <datalist id="bank-list">{BANKS.map((b) => <option key={b} value={b} />)}</datalist>
        </Field>
        <Field label="Account number (10 digits)" error={errors.accountNumber?.message}>
          <input inputMode="numeric" maxLength={10} className={inputClass} {...register("accountNumber")} />
        </Field>
        <Field label="Account name" error={errors.accountName?.message}><input className={inputClass} {...register("accountName")} /></Field>
        <Field label="Nickname (optional)" error={errors.nickname?.message}><input className={inputClass} placeholder="e.g. Shop GTB" {...register("nickname")} /></Field>
      </div>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button className={buttonClass} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Add bank account"}</button>
    </form>
  );
}

export function ToggleAccountButton({ id, isActive }: { id: string; isActive: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <span>
      <button
        disabled={pending}
        onClick={() => { setError(""); start(async () => { const r = await setBankAccountActiveAction(id, !isActive); if (!r.ok) setError(r.error); else router.refresh(); }); }}
        className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-50 disabled:opacity-60"
      >
        {isActive ? "Switch off" : "Switch on"}
      </button>
      {error && <span className="ml-2 text-xs text-red-700">{error}</span>}
    </span>
  );
}
