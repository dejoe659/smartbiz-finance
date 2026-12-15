import { z } from "zod";

const serverSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DIRECT_URL: z.string().min(1, "DIRECT_URL is required"),
  BETTER_AUTH_SECRET: z.string().min(16, "BETTER_AUTH_SECRET must be at least 16 characters"),
  NEXT_PUBLIC_SITE_URL: z.string().url(),
});

/** Validated server-side environment variables. Import only from server code. */
export function getServerEnv() {
  return serverSchema.parse(process.env);
}
