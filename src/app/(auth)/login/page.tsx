import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Sign in | SmartBiz Finance" };
export default function LoginPage() {
  return <AuthShell title="Welcome back" subtitle="Sign in to manage your business finances."><LoginForm /></AuthShell>;
}
