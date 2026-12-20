"use client";
import { PasswordInput } from "@/components/ui/password-input";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerAction } from "@/server/actions/auth";
import { registerSchema, BUSINESS_CATEGORIES, type RegisterInput } from "@/validations/auth";
import { Field, inputClass, buttonClass } from "./auth-shell";

export function RegisterForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

  async function onSubmit(v: RegisterInput) {
    setError("");
    const res = await registerAction(v);
    if (!res.ok) return setError(res.error);
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="Full name" error={errors.name?.message}><input className={inputClass} {...register("name")} /></Field>
      <Field label="Email" error={errors.email?.message}><input type="email" className={inputClass} {...register("email")} /></Field>
      <Field label="Password" error={errors.password?.message}><PasswordInput autoComplete="new-password" {...register("password")} /></Field>
      <hr className="border-slate-200" />
      <Field label="Business name" error={errors.businessName?.message}><input className={inputClass} {...register("businessName")} /></Field>
      <Field label="Business category" error={errors.businessCategory?.message}>
        <select className={inputClass} defaultValue="" {...register("businessCategory")}>
          <option value="" disabled>Select category</option>
          {BUSINESS_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </Field>
      <Field label="Business phone (optional)" error={errors.businessPhone?.message}><input className={inputClass} {...register("businessPhone")} /></Field>
      <Field label="Business address (optional)" error={errors.businessAddress?.message}><input className={inputClass} {...register("businessAddress")} /></Field>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button className={buttonClass} disabled={isSubmitting}>{isSubmitting ? "Creating account..." : "Create account"}</button>
      <p className="text-center text-sm text-slate-600">Already registered? <Link href="/login" className="text-electric hover:underline">Sign in</Link></p>
    </form>
  );
}
