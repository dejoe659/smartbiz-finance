"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addMemberAction } from "@/server/actions/business";
import { addMemberSchema, type AddMemberInput } from "@/validations/business";
import { Field, inputClass, buttonClass } from "@/components/auth/auth-shell";

export function AddMemberForm() {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<AddMemberInput>({ resolver: zodResolver(addMemberSchema), defaultValues: { role: "CASHIER" } });

  async function onSubmit(v: AddMemberInput) {
    setMsg(null);
    const res = await addMemberAction(v);
    if (res.ok) { setMsg({ ok: true, text: "Employee added. Share the email and password with them securely." }); reset(); router.refresh(); }
    else setMsg({ ok: false, text: res.error });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="Full name" error={errors.name?.message}><input className={inputClass} {...register("name")} /></Field>
      <Field label="Email" error={errors.email?.message}><input type="email" className={inputClass} {...register("email")} /></Field>
      <Field label="Temporary password" error={errors.password?.message}><input type="text" autoComplete="off" className={inputClass} {...register("password")} /></Field>
      <Field label="Role" error={errors.role?.message}>
        <select className={inputClass} {...register("role")}>
          <option value="CASHIER">Cashier: records sales and payments</option>
          <option value="ACCOUNTANT">Accountant: finances, reconciliation, reports</option>
        </select>
      </Field>
      {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
      <button className={buttonClass} disabled={isSubmitting}>{isSubmitting ? "Adding..." : "Add employee"}</button>
    </form>
  );
}
