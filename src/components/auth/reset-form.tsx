"use client";
import { PasswordInput } from "@/components/ui/password-input";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";
import { resetSchema } from "@/validations/auth";
import { Field, buttonClass } from "./auth-shell";

type Values = z.infer<typeof resetSchema>;

export function ResetForm() {
  const router = useRouter();
  const token = useSearchParams().get("token");
  const [error, setError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(resetSchema) });

  if (!token) return <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">This reset link is invalid or has expired.</p>;

  async function onSubmit(v: Values) {
    setError("");
    const { error } = await authClient.resetPassword({ newPassword: v.password, token: token! });
    if (error) return setError(error.message ?? "Reset link is invalid or expired");
    router.push("/login");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="New password" error={errors.password?.message}><PasswordInput autoComplete="new-password" {...register("password")} /></Field>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button className={buttonClass} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Set new password"}</button>
    </form>
  );
}
