"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createInvoiceAction } from "@/server/actions/invoices";
import { invoiceSchema, TAX_RATES, type InvoiceInput } from "@/validations/invoice";
import { formatNaira } from "@/lib/format";
import { Field, inputClass, buttonClass } from "@/components/auth/auth-shell";

const today = (plusDays = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date(Date.now() + plusDays * 864e5));

export function InvoiceForm({ customers }: { customers: { id: string; name: string }[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const { register, handleSubmit, control, setValue, formState: { errors, isSubmitting } } = useForm<InvoiceInput>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: { issueDate: today(), dueDate: today(14), taxRate: 7.5, asDraft: false, items: [{ description: "", quantity: 1, unitPrice: 0 }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const items = useWatch({ control, name: "items" });
  const taxRate = useWatch({ control, name: "taxRate" });
  const subtotal = (items ?? []).reduce((n, i) => n + (Number(i?.quantity) || 0) * (Number(i?.unitPrice) || 0), 0);
  const tax = Math.round(subtotal * (Number(taxRate) || 0)) / 100;

  async function onSubmit(v: InvoiceInput) {
    setError("");
    const res = await createInvoiceAction(v);
    if (!res.ok) return setError(res.error);
    router.push(res.id ? `/dashboard/invoices/${res.id}` : "/dashboard/invoices");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Customer" error={errors.customerId?.message}>
          <select className={inputClass} {...register("customerId")}><option value="">Choose…</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </Field>
        <Field label="VAT" error={errors.taxRate?.message}>
          <select className={inputClass} {...register("taxRate", { valueAsNumber: true })}>{TAX_RATES.map((r) => <option key={r} value={r}>{r === 0 ? "No VAT" : `${r}% VAT`}</option>)}</select>
        </Field>
        <Field label="Issue date" error={errors.issueDate?.message}><input type="date" className={inputClass} {...register("issueDate")} /></Field>
        <Field label="Due date" error={errors.dueDate?.message}><input type="date" className={inputClass} {...register("dueDate")} /></Field>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">Items</p>
        <div className="space-y-3">
          {fields.map((f, idx) => (
            <div key={f.id} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1fr_90px_140px_auto]">
              <div><input placeholder="Description" className={inputClass} {...register(`items.${idx}.description`)} />{errors.items?.[idx]?.description && <p className="mt-1 text-xs text-red-600">{errors.items[idx]?.description?.message}</p>}</div>
              <div><input type="number" step="0.01" min="0" placeholder="Qty" className={inputClass} {...register(`items.${idx}.quantity`, { valueAsNumber: true })} />{errors.items?.[idx]?.quantity && <p className="mt-1 text-xs text-red-600">{errors.items[idx]?.quantity?.message}</p>}</div>
              <div><input type="number" step="0.01" min="0" placeholder="Unit price ₦" className={inputClass} {...register(`items.${idx}.unitPrice`, { valueAsNumber: true })} />{errors.items?.[idx]?.unitPrice && <p className="mt-1 text-xs text-red-600">{errors.items[idx]?.unitPrice?.message}</p>}</div>
              <button type="button" onClick={() => remove(idx)} disabled={fields.length === 1} className="rounded-lg px-3 text-sm text-red-600 hover:bg-red-50 disabled:opacity-30">Remove</button>
            </div>
          ))}
        </div>
        {errors.items?.message && <p className="mt-1 text-xs text-red-600">{errors.items.message}</p>}
        <button type="button" onClick={() => append({ description: "", quantity: 1, unitPrice: 0 })} className="mt-3 text-sm text-electric hover:underline">+ Add item</button>
      </div>

      <div className="ml-auto max-w-xs space-y-1 text-sm">
        <div className="flex justify-between"><span className="text-slate-600">Subtotal</span><span>{formatNaira(subtotal)}</span></div>
        <div className="flex justify-between"><span className="text-slate-600">VAT</span><span>{formatNaira(tax)}</span></div>
        <div className="flex justify-between border-t pt-1 font-semibold"><span>Total</span><span>{formatNaira(subtotal + tax)}</span></div>
      </div>

      <Field label="Notes (optional)" error={errors.notes?.message}><textarea rows={2} className={inputClass} placeholder="Bank details, payment terms…" {...register("notes")} /></Field>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button className={buttonClass} disabled={isSubmitting} onClick={() => setValue("asDraft", false)}>{isSubmitting ? "Saving..." : "Create and issue"}</button>
        <button type="submit" disabled={isSubmitting} onClick={() => setValue("asDraft", true)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-60">Save as draft</button>
      </div>
    </form>
  );
}
