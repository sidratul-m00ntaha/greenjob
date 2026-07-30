import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  checkPassword,
  createSessionToken,
  isAuthConfigured,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Simple in-memory brute-force throttle: 5 failures locks an IP for 15 minutes. */
const MAX_FAILURES = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

interface Attempts {
  failures: number;
  lockedUntil: number;
}

const globalAuth = globalThis as unknown as { __greenjobLoginAttempts?: Map<string, Attempts> };

function attemptsFor(ip: string): Attempts {
  if (!globalAuth.__greenjobLoginAttempts) globalAuth.__greenjobLoginAttempts = new Map();
  const map = globalAuth.__greenjobLoginAttempts;
  let entry = map.get(ip);
  if (!entry) {
    entry = { failures: 0, lockedUntil: 0 };
    map.set(ip, entry);
  }
  return entry;
}

export async function POST(request: NextRequest) {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { error: "Admin login is not configured. Set the ADMIN_PASSWORD environment variable." },
      { status: 503 }
    );
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const attempts = attemptsFor(ip);
  if (attempts.lockedUntil > Date.now()) {
    return NextResponse.json(
      { error: "Too many failed attempts. Try again in a few minutes." },
      { status: 429 }
    );
  }

  let body: { password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (typeof body.password !== "string" || !checkPassword(body.password)) {
    attempts.failures += 1;
    if (attempts.failures >= MAX_FAILURES) {
      attempts.lockedUntil = Date.now() + LOCKOUT_MS;
      attempts.failures = 0;
    }
    return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
  }

  attempts.failures = 0;
  attempts.lockedUntil = 0;

  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE, createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_MAX_AGE_SECONDS,
    path: "/",
  });
  return response;
}
