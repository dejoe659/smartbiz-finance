import "dotenv/config";
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Next.js uses .env.local; load it for Prisma CLI commands too.
config({ path: ".env.local" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: {
    // Direct (non-pooled) connection is used for migrations.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
