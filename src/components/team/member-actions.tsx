"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setMemberRoleAction, setMemberActiveAction, resetMemberPasswordAction } from "@/server/actions/business";
import { PasswordInput } from "@/components/ui/password-input";

export function MemberActions({ membershipId, role, isActive }: { membershipId: string; role: string; isActive: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [resetting, setResetting] = useState(false);
  const [pw, setPw] = useState("");
  const [done, setDone] = useState(false);

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError("");
    start(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error ?? "Failed");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={role}
        disabled={pending}
        onChange={(e) => run(() => setMemberRoleAction(membershipId, e.target.value))}
        className="rounded-lg border border-slate-300 px-2 py-1 text-sm"
      >
        <option value="CASHIER">Cashier</option>
        <option value="ACCOUNTANT">Accountant</option>
      </select>
      <button
        disabled={pending}
        onClick={() => run(() => setMemberActiveAction(membershipId, !isActive))}
        className="rounded-lg border border-slate-300 px-3 py-1 text-sm hover:bg-slate-50 disabled:opacity-60"
      >
        {isActive ? "Deactivate" : "Reactivate"}
      </button>
      <button disabled={pending} onClick={() => { setResetting((v) => !v); setDone(false); setError(""); }} className="rounded-lg border border-slate-300 px-3 py-1 text-sm hover:bg-slate-50">Reset password</button>
      {resetting && (
        <div className="flex w-full flex-wrap items-center gap-2">
          <div className="w-56"><PasswordInput value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password (8+ characters)" autoComplete="new-password" /></div>
          <button
            disabled={pending || pw.length < 8}
            onClick={() => run(async () => { const r = await resetMemberPasswordAction(membershipId, pw); if (r.ok) { setPw(""); setResetting(false); setDone(true); } return r; })}
            className="rounded-lg bg-electric px-3 py-1 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            Save
          </button>
        </div>
      )}
      {done && <span className="text-xs text-emerald-700">Password reset. Share it with them securely.</span>}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
