
import { NextResponse } from "next/server";
import { runSync } from "@/lib/aggregator/sync";
import { getSyncInfo } from "@/lib/store";
import { activeSources, sources } from "@/lib/aggregator";
import { requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

/**
 * Return aggregation information to authorized administrators.
 */
export async function GET() {
  const access = await requireAdmin();

  if (!access.authorized) {
    return NextResponse.json(
      { error: access.error },
      { status: access.status }
    );
  }

  return NextResponse.json({
    lastSync: await getSyncInfo(),
    sources: sources.map((source) => ({
      id: source.id,
      name: source.name,
      compliance: source.compliance,
      active: activeSources().includes(source),
    })),
  });
}

/**
 * Allow administrators to manually trigger job aggregation.
 */
export async function POST() {
  const access = await requireAdmin();

  if (!access.authorized) {
    return NextResponse.json(
      { error: access.error },
      { status: access.status }
    );
  }

  const result = await runSync();

  return NextResponse.json(result);
}
