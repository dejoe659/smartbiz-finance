import { NextResponse } from "next/server";
import { seedDemo } from "@/server/seed/demo";

// TEMPORARY: one-time demo data loader, protected by SEED_TOKEN. Delete this route after use.
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  if (!process.env.SEED_TOKEN || token !== process.env.SEED_TOKEN) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    return NextResponse.json(await seedDemo());
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Seed failed" }, { status: 500 });
  }
}
