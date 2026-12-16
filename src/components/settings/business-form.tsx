"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { updateBusinessAction } from "@/server/actions/business";
import { businessSchema, type BusinessInput } from "@/validations/business";
import { BUSINESS_CATEGORIES } from "@/validations/auth";
import { Field, inputClass, buttonClass } from "@/components/auth/auth-shell";

export function BusinessForm({ defaults }: { defaults: BusinessInput }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<BusinessInput>({ resolver: zodResolver(businessSchema), defaultValues: defaults });

  async function onSubmit(v: BusinessInput) {
    setMsg(null);
    const res = await updateBusinessAction(v);
    setMsg(res.ok ? { ok: true, text: "Business profile saved." } : { ok: false, text: res.error });
    if (res.ok) router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="Business name" error={errors.name?.message}><input className={inputClass} {...register("name")} /></Field>
      <Field label="Category" error={errors.category?.message}>
        <select className={inputClass} {...register("category")}>{BUSINESS_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
      </Field>
      <Field label="Phone" error={errors.phone?.message}><input className={inputClass} {...register("phone")} /></Field>
      <Field label="Business email" error={errors.email?.message}><input type="email" className={inputClass} {...register("email")} /></Field>
      <Field label="Address" error={errors.address?.message}><input className={inputClass} {...register("address")} /></Field>
      <p className="text-xs text-slate-500">Currency: Nigerian Naira (₦) · Timezone: Africa/Lagos</p>
      {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
      <button className={buttonClass} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save changes"}</button>
    </form>
  );
}
