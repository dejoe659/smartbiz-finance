"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { recordPaymentAction } from "@/server/actions/transactions";
import { recordPaymentSchema, CHANNELS, channelLabel, type RecordPaymentInput } from "@/validations/transaction";
import { formatNaira } from "@/lib/format";
import { Field, inputClass, buttonClass } from "@/components/auth/auth-shell";
import { AccountSelect, type AccountOption } from "@/components/bank-accounts/account-select";

type Props = {
  defaultInvoiceId?: string;
  customers: { id: string; name: string }[];
  invoices: { id: string; label: string; balance: number }[];
  bankAccounts: AccountOption[];
};

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

export function RecordPaymentForm({ customers, invoices, defaultInvoiceId, bankAccounts }: Props) {
  const preset = invoices.find((i) => i.id === defaultInvoiceId);
  const router = useRouter();
  const [error, setError] = useState("");
  const { register, handleSubmit, control, setValue, formState: { errors, isSubmitting } } = useForm<RecordPaymentInput>({
    resolver: zodResolver(recordPaymentSchema),
    defaultValues: { channel: "CASH", status: "SUCCESSFUL", transactionDate: today(), ...(preset ? { invoiceId: preset.id, amount: preset.balance } : {}) },
  });
  const invoiceId = useWatch({ control, name: "invoiceId" });
  const invoice = invoices.find((i) => i.id === invoiceId);
  const channel = useWatch({ control, name: "channel" });

  async function onSubmit(v: RecordPaymentInput) {
    setError("");
    const res = await recordPaymentAction({ ...v, invoiceId: v.invoiceId || undefined, bankAccountId: v.bankAccountId || undefined, customerId: invoice ? undefined : v.customerId || undefined });
    if (!res.ok) return setError(res.error);
    router.push(res.id ? `/dashboard/transactions/${res.id}` : "/dashboard/transactions");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="Invoice (optional)" error={errors.invoiceId?.message}>
        <select className={inputClass} {...register("invoiceId", { onChange: (e) => { const inv = invoices.find((i) => i.id === e.target.value); if (inv) setValue("amount", inv.balance); } })}>
          <option value="">Not linked to an invoice</option>
          {invoices.map((i) => <option key={i.id} value={i.id}>{i.label} (owes {formatNaira(i.balance)})</option>)}
        </select>
      </Field>
      {!invoice && (
        <>
          <Field label="Customer (optional)" error={errors.customerId?.message}>
            <select className={inputClass} {...register("customerId")}>
              <option value="">No saved customer</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Payer name (optional)" error={errors.payerName?.message}><input className={inputClass} {...register("payerName")} /></Field>
        </>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount (₦)" error={errors.amount?.message}>
          <input type="number" step="0.01" min="0" inputMode="decimal" className={inputClass} {...register("amount", { valueAsNumber: true })} />
        </Field>
        <Field label="Payment channel" error={errors.channel?.message}>
          <select className={inputClass} {...register("channel")}>{CHANNELS.map((c) => <option key={c} value={c}>{channelLabel[c]}</option>)}</select>
        </Field>
        <AccountSelect accounts={bankAccounts} channel={channel} reg={register("bankAccountId")} label="Received into (optional)" />
        <Field label="Date" error={errors.transactionDate?.message}><input type="date" className={inputClass} {...register("transactionDate")} /></Field>
        <Field label="Status" error={errors.status?.message}>
          <select className={inputClass} {...register("status")}>
            <option value="SUCCESSFUL">Successful</option><option value="PENDING">Pending</option><option value="FAILED">Failed</option>
          </select>
        </Field>
      </div>
      <Field label="Reference (leave blank to generate)" error={errors.reference?.message}><input className={inputClass} placeholder="Bank reference, POS RRN, USSD code" {...register("reference")} /></Field>
      <Field label="Description (optional)" error={errors.description?.message}><input className={inputClass} {...register("description")} /></Field>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button className={buttonClass} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Record payment"}</button>
    </form>
  );
}
