import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest, isAuthConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return NextResponse.json({
    authenticated: isAdminRequest(request),
    configured: isAuthConfigured(),
  });
}
