"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireActionContext } from "@/server/session";
import { toResult } from "@/server/action-utils";
import type { ActionResult } from "@/server/actions/auth";

export async function markNotificationReadAction(id: string): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext("transactions:view");
    await prisma.notification.updateMany({ where: { id, businessId: ctx.businessId }, data: { isRead: true } });
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return toResult(e);
  }
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext("transactions:view");
    await prisma.notification.updateMany({ where: { businessId: ctx.businessId, isRead: false }, data: { isRead: true } });
    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return toResult(e);
  }
}
