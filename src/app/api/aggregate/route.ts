import { NextRequest, NextResponse } from "next/server";
import { runSync } from "@/lib/aggregator/sync";
import { getSyncInfo } from "@/lib/store";
import { activeSources, sources } from "@/lib/aggregator";
import { isAdminRequest } from "@/lib/auth";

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
export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "Admin sign-in required" }, { status: 401 });
  }
  return NextResponse.json(await runSync());
}
