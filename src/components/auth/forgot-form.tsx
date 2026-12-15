"use client";
import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";
import { forgotSchema } from "@/validations/auth";
import { Field, inputClass, buttonClass } from "./auth-shell";

type Values = z.infer<typeof forgotSchema>;

export function ForgotForm() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(forgotSchema) });

  async function onSubmit(v: Values) {
    await authClient.requestPasswordReset({ email: v.email, redirectTo: "/reset-password" });
    setSent(true); // same message whether or not the account exists
  }

  if (sent) return <p className="rounded-lg bg-blue-50 p-4 text-sm text-slate-700">If an account exists for that email, a reset link has been sent. <Link href="/login" className="text-electric hover:underline">Back to sign in</Link></p>;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="Email" error={errors.email?.message}><input type="email" className={inputClass} {...register("email")} /></Field>
      <button className={buttonClass} disabled={isSubmitting}>{isSubmitting ? "Sending..." : "Send reset link"}</button>
      <p className="text-center text-sm"><Link href="/login" className="text-electric hover:underline">Back to sign in</Link></p>
    </form>
  );
}
