"use client";
import { Field, inputClass } from "@/components/auth/auth-shell";
import { bankAccountLabel } from "@/validations/bank-account";

export type AccountOption = { id: string; bankName: string; nickname: string | null; accountNumber: string };

/** Optional bank account picker. Hidden for cash and when the business has not added any account. */
export function AccountSelect({ accounts, channel, reg, label = "Bank account (optional)" }: { accounts: AccountOption[]; channel: string; reg: object; label?: string }) {
  if (channel === "CASH" || accounts.length === 0) return null;
  return (
    <Field label={label}>
      <select className={inputClass} {...reg}>
        <option value="">Not specified</option>
        {accounts.map((a) => <option key={a.id} value={a.id}>{bankAccountLabel(a)}</option>)}
      </select>
    </Field>
  );
}
