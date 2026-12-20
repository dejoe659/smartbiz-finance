"use client";
import { PasswordInput } from "@/components/ui/password-input";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";
import { loginSchema } from "@/validations/auth";
import { Field, inputClass, buttonClass } from "./auth-shell";

type Values = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(v: Values) {
    setError("");
    const { error } = await authClient.signIn.email({ email: v.email, password: v.password });
    if (error) return setError(error.message ?? "Invalid email or password");
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="Email" error={errors.email?.message}>
        <input type="email" autoComplete="email" className={inputClass} {...register("email")} />
      </Field>
      <Field label="Password" error={errors.password?.message}>
        <PasswordInput autoComplete="current-password" {...register("password")} />
      </Field>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button className={buttonClass} disabled={isSubmitting}>{isSubmitting ? "Signing in..." : "Sign in"}</button>
      <div className="flex justify-between text-sm">
        <Link href="/forgot-password" className="text-electric hover:underline">Forgot password?</Link>
        <Link href="/register" className="text-electric hover:underline">Create account</Link>
      </div>
    </form>
  );
}
