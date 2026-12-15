import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata = { title: "Create account | SmartBiz Finance" };
export default function RegisterPage() {
  return <AuthShell title="Create your account" subtitle="Register yourself and your business."><RegisterForm /></AuthShell>;
}
