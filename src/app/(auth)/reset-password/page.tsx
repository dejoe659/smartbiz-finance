import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetForm } from "@/components/auth/reset-form";

export const metadata = { title: "Reset password | SmartBiz Finance" };
export default function ResetPasswordPage() {
  return <AuthShell title="Reset password" subtitle="Choose a new password."><Suspense><ResetForm /></Suspense></AuthShell>;
}
