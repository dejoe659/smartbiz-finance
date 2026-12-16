"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setMemberRoleAction, setMemberActiveAction } from "@/server/actions/business";

export function MemberActions({ membershipId, role, isActive }: { membershipId: string; role: string; isActive: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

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
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
