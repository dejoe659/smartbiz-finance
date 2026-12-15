import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotForm } from "@/components/auth/forgot-form";

export const metadata = { title: "Forgot password | SmartBiz Finance" };
export default function ForgotPasswordPage() {
  return <AuthShell title="Forgot password" subtitle="Enter your email and we will send a reset link."><ForgotForm /></AuthShell>;
}
