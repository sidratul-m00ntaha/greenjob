
import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FREE_JOB_LIMIT = 5;
const COOKIE_NAME = "greenpath_guest_jobs";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

const UUID_PATTERN =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

type RouteContext = {
  params: Promise<{ id: string }>;
};

type GuestRecord = {
  version: number;
  jobIds: string[];
};

function sign(value: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(value)
    .digest("hex");
}

function readGuestJobs(
  cookie: string | undefined,
  secret: string
): string[] {
  if (!cookie) return [];

  const parts = cookie.split(".");

  if (parts.length !== 2) return [];

  const [payload, signature] = parts;

  if (
    !/^[A-Za-z0-9_-]{2,1000}$/.test(payload) ||
    !/^[a-f0-9]{64}$/.test(signature)
  ) {
    return [];
  }

  const expected = Buffer.from(
    sign(payload, secret),
    "hex"
  );

  const received = Buffer.from(signature, "hex");

  if (!timingSafeEqual(expected, received)) {
    return [];
  }

  try {
    const data: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    );

    if (
      !data ||
      typeof data !== "object" ||
      !("version" in data) ||
      !("jobIds" in data) ||
      data.version !== 1 ||
      !Array.isArray(data.jobIds)
    ) {
      return [];
    }

    const ids = data.jobIds;

    if (
      ids.length > FREE_JOB_LIMIT ||
      !ids.every(
        (id): id is string =>
          typeof id === "string" &&
          UUID_PATTERN.test(id)
      ) ||
      new Set(ids).size !== ids.length
    ) {
      return [];
    }

    return ids;
  } catch {
    return [];
  }
}

function createGuestCookie(
  jobIds: string[],
  secret: string
): string {
  const record: GuestRecord = {
    version: 1,
    jobIds,
  };

  const payload = Buffer.from(
    JSON.stringify(record),
    "utf8"
  ).toString("base64url");

  return `${payload}.${sign(payload, secret)}`;
}

function noCache(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

/**
 * GET /api/apply/[id]
 *
 * Registered users: unlimited application links.
 *
 * Guests: five different jobs per browser cookie.
 *
 * This counts access to application links,
 * not confirmed applications.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  const { id } = await params;

  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json(
      { error: "Invalid job ID" },
      { status: 400 }
    );
  }

  try {
    const supabase = await createClient();

    // Only approved jobs can use this route.
    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("id, apply_url")
      .eq("id", id)
      .eq("review_status", "approved")
      .maybeSingle();

    if (jobError) {
      return NextResponse.json(
        { error: "Unable to retrieve job" },
        { status: 500 }
      );
    }

    if (!job) {
      return NextResponse.json(
        { error: "Job not found" },
        { status: 404 }
      );
    }

    // Validate the destination.
    let destination: URL;

    try {
      destination = new URL(job.apply_url);

      if (
        !["http:", "https:"].includes(
          destination.protocol
        ) ||
        !destination.hostname ||
        destination.username ||
        destination.password
      ) {
        throw new Error("Invalid destination");
      }
    } catch {
      return NextResponse.json(
        { error: "Invalid application link" },
        { status: 400 }
      );
    }

    // Verify authentication on the server.
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Verified registered users have unlimited access.
    if (user?.email_confirmed_at) {
      return noCache(
        NextResponse.redirect(destination, 303)
      );
    }

    // Guest usage must use a server-side secret.
    const secret =
      process.env.GREENPATH_GUEST_APPLY_SECRET;

    if (!secret || secret.length < 32) {
      console.error(
        "GREENPATH_GUEST_APPLY_SECRET is missing"
      );

      return NextResponse.json(
        { error: "Application service unavailable" },
        { status: 503 }
      );
    }

    const visitedJobs = readGuestJobs(
      request.cookies.get(COOKIE_NAME)?.value,
      secret
    );

    const alreadyVisited = visitedJobs.includes(id);

    // A sixth different job requires registration.
    if (
      !alreadyVisited &&
      visitedJobs.length >= FREE_JOB_LIMIT
    ) {
      const signupUrl = new URL(
        "/signup",
        request.url
      );

      signupUrl.searchParams.set(
        "next",
        `/jobs/${id}`
      );

      signupUrl.searchParams.set(
        "reason",
        "application-limit"
      );

      return noCache(
        NextResponse.redirect(signupUrl, 303)
      );
    }

    const response = noCache(
      NextResponse.redirect(destination, 303)
    );

    // Repeated access to the same job does not
    // consume another free application.
    if (!alreadyVisited) {
      response.cookies.set({
        name: COOKIE_NAME,
        value: createGuestCookie(
          [...visitedJobs, id],
          secret
        ),
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: COOKIE_MAX_AGE,
      });
    }

    return response;
  } catch (error) {
    console.error("Application redirect failed:", error);

    return NextResponse.json(
      { error: "Unable to open application link" },
      { status: 500 }
    );
  }
}
