"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authClient } from "@/lib/auth-client";
import { changePasswordSchema, type ChangePasswordInput } from "@/validations/auth";
import { Field, buttonClass } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/ui/password-input";

export function ChangePasswordForm() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ChangePasswordInput>({ resolver: zodResolver(changePasswordSchema) });

  async function onSubmit(v: ChangePasswordInput) {
    setMsg(null);
    const { error } = await authClient.changePassword({ currentPassword: v.currentPassword, newPassword: v.newPassword, revokeOtherSessions: true });
    if (error) return setMsg({ ok: false, text: error.message ?? "Could not change the password. Check your current password." });
    reset();
    setMsg({ ok: true, text: "Password changed. Your other devices have been signed out." });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="max-w-md space-y-4">
      <Field label="Current password" error={errors.currentPassword?.message}><PasswordInput autoComplete="current-password" {...register("currentPassword")} /></Field>
      <Field label="New password" error={errors.newPassword?.message}><PasswordInput autoComplete="new-password" {...register("newPassword")} /></Field>
      <Field label="Confirm new password" error={errors.confirm?.message}><PasswordInput autoComplete="new-password" {...register("confirm")} /></Field>
      {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
      <button className={buttonClass} disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Change password"}</button>
    </form>
  );
}
