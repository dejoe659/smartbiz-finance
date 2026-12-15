"use client";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      onClick={async () => { await authClient.signOut(); router.push("/login"); router.refresh(); }}
      className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50"
    >
      <LogOut className="h-4 w-4" /> Sign out
    </button>
  );
}
