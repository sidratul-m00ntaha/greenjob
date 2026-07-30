import { NextResponse } from "next/server";
import { runSync } from "@/lib/aggregator/sync";
import { getSyncInfo } from "@/lib/store";
import { activeSources, sources } from "@/lib/aggregator";

export const dynamic = "force-dynamic";

/** Last sync summary + registered sources (for the admin panel). */
export async function GET() {
  return NextResponse.json({
    lastSync: await getSyncInfo(),
    sources: sources.map((s) => ({
      id: s.id,
      name: s.name,
      compliance: s.compliance,
      active: activeSources().includes(s),
    })),
  });
}

/** Trigger an aggregation run now (also runs automatically on a schedule). */
export async function POST() {
  return NextResponse.json(await runSync());
}
