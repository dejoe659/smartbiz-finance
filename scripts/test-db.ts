import { config } from "dotenv";
config({ path: ".env.local" });

import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter });

  const now = await prisma.$queryRaw`SELECT NOW() as now`;
  console.log("Connected to Neon:", now);

  const b = await prisma.business.create({
    data: { name: "DB Test Business", category: "Testing" },
  });
  console.log("Saved business:", b.id);

  const found = await prisma.business.findUnique({ where: { id: b.id } });
  console.log("Retrieved business:", found?.name);

  await prisma.business.delete({ where: { id: b.id } }); // test row only
  console.log("Cleanup done. Database read/write verified.");
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error("DB test failed:", e);
  process.exit(1);
});
