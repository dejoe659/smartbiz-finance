import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/db";
import { sendPasswordResetEmail } from "@/lib/email";

export const auth = betterAuth({
  baseURL: process.env.NEXT_PUBLIC_SITE_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true, // passwords are hashed with scrypt by Better Auth
    minPasswordLength: 8,
    maxPasswordLength: 128,
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordResetEmail(user.email, user.name, url);
    },
  },
  user: {
    additionalFields: {
      // Never settable from client input.
      systemRole: { type: "string", required: false, defaultValue: "USER", input: false },
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  rateLimit: { enabled: true, window: 60, max: 30 },
  databaseHooks: {
    session: {
      create: {
        // Login activity tracking
        after: async (session) => {
          await prisma.auditLog.create({
            data: {
              userId: session.userId,
              action: "USER_LOGIN",
              entity: "Session",
              entityId: session.id,
              ipAddress: session.ipAddress ?? null,
            },
          });
        },
      },
    },
  },
  plugins: [nextCookies()],
});
