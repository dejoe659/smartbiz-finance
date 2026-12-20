"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createPartyAction, updatePartyAction, deletePartyAction } from "@/server/actions/parties";
import { partySchema, type PartyInput, type PartyKind } from "@/validations/party";
import { Field, inputClass, buttonClass } from "@/components/auth/auth-shell";

const base = (kind: PartyKind) => (kind === "customer" ? "/dashboard/customers" : "/dashboard/suppliers");

export function PartyForm({ kind, id, initial }: { kind: PartyKind; id?: string; initial?: PartyInput }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<PartyInput>({
    resolver: zodResolver(partySchema), defaultValues: initial ?? { name: "", phone: "", email: "", address: "" },
  });
  async function onSubmit(v: PartyInput) {
    setError(""); setSaved(false);
    if (id) {
      const res = await updatePartyAction(kind, id, v);
      if (!res.ok) return setError(res.error);
      setSaved(true); router.refresh();
      return;
    }
    const res = await createPartyAction(kind, v);
    if (!res.ok) return setError(res.error);
    reset(); router.push(res.id ? `${base(kind)}/${res.id}` : base(kind)); router.refresh();
  }
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" error={errors.name?.message}><input className={inputClass} {...register("name")} /></Field>
        <Field label="Phone" error={errors.phone?.message}><input inputMode="tel" placeholder="0803 123 4567" className={inputClass} {...register("phone")} /></Field>
        <Field label="Email" error={errors.email?.message}><input type="email" className={inputClass} {...register("email")} /></Field>
        <Field label="Address" error={errors.address?.message}><input className={inputClass} {...register("address")} /></Field>
      </div>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {saved && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Saved.</p>}
      <button className={buttonClass} disabled={isSubmitting}>{isSubmitting ? "Saving..." : id ? "Save changes" : `Add ${kind}`}</button>
    </form>
  );
}

export function DeleteParty({ kind, id, hasHistory }: { kind: PartyKind; id: string; hasHistory: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  if (hasHistory) return <p className="text-xs text-slate-500">Records with history are kept so your books stay complete.</p>;
  return (
    <div>
      <button
        disabled={pending}
        onClick={() => { if (confirm(`Delete this ${kind}?`)) start(async () => { const r = await deletePartyAction(kind, id); if (!r.ok) setError(r.error); else { router.push(base(kind)); router.refresh(); } }); }}
        className="rounded-lg border border-red-300 px-4 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
      >
        Delete {kind}
      </button>
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}
