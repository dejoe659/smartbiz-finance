"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { markNotificationReadAction, markAllNotificationsReadAction } from "@/server/actions/notifications";

export function MarkRead({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <button disabled={pending} onClick={() => start(async () => { await markNotificationReadAction(id); router.refresh(); })} className="text-xs text-electric hover:underline disabled:opacity-60">Mark as read</button>;
}

export function MarkAllRead({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button disabled={pending || disabled} onClick={() => start(async () => { await markAllNotificationsReadAction(); router.refresh(); })} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">
      Mark all as read
    </button>
  );
}
