import type { ActionResult } from "@/server/actions/auth";

/** An error whose message is safe to show to the user. Anything else is logged and hidden. */
export class ActionError extends Error {}

export function toResult(e: unknown): ActionResult {
  if (e instanceof ActionError) return { ok: false, error: e.message };
  console.error(e);
  const code = (e as { code?: string } | null)?.code;
  if (code === "P2002") return { ok: false, error: "That reference already exists for your business." };
  return { ok: false, error: "Something went wrong. Please try again." };
}
