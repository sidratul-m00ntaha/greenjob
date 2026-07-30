import { NextRequest, NextResponse } from "next/server";
import { createJob, listJobs } from "@/lib/store";
import { JOB_CATEGORIES, JOB_TYPES, type JobInput, type JobsQuery } from "@/lib/types";
import { MANUAL_LINK_SOURCE_ID } from "@/lib/links";
import { isAdminRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const query: JobsQuery = {
    q: params.get("q") ?? undefined,
    location: params.get("location") ?? undefined,
    category: params.get("category") ?? undefined,
    status: (params.get("status") as JobsQuery["status"]) ?? undefined,
    featured: params.has("featured") ? params.get("featured") === "true" : undefined,
    sort: (params.get("sort") as JobsQuery["sort"]) ?? undefined,
    page: params.has("page") ? Number(params.get("page")) : undefined,
    limit: params.has("limit") ? Number(params.get("limit")) : undefined,
  };
  return NextResponse.json(await listJobs(query));
}

function validateJobInput(body: Record<string, unknown>): string | null {
  for (const field of ["title", "company", "location", "description", "applyUrl"]) {
    if (typeof body[field] !== "string" || !(body[field] as string).trim()) {
      return `"${field}" is required`;
    }
  }
  if (!JOB_CATEGORIES.includes(body.category as (typeof JOB_CATEGORIES)[number])) {
    return `"category" must be one of: ${JOB_CATEGORIES.join(", ")}`;
  }
  if (!JOB_TYPES.includes(body.type as (typeof JOB_TYPES)[number])) {
    return `"type" must be one of: ${JOB_TYPES.join(", ")}`;
  }
  if (!body.deadline || Number.isNaN(Date.parse(body.deadline as string))) {
    return `"deadline" must be a valid date`;
  }
  return null;
}

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "Admin sign-in required" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const error = validateJobInput(body);
  if (error) return NextResponse.json({ error }, { status: 400 });

  const input: JobInput = {
    title: (body.title as string).trim(),
    company: (body.company as string).trim(),
    location: (body.location as string).trim(),
    category: body.category as JobInput["category"],
    type: body.type as JobInput["type"],
    salary: typeof body.salary === "string" && body.salary.trim() ? body.salary.trim() : undefined,
    description: (body.description as string).trim(),
    responsibilities: Array.isArray(body.responsibilities)
      ? body.responsibilities.filter((r): r is string => typeof r === "string" && !!r.trim())
      : [],
    requirements: Array.isArray(body.requirements)
      ? body.requirements.filter((r): r is string => typeof r === "string" && !!r.trim())
      : [],
    tags: Array.isArray(body.tags)
      ? body.tags.filter((t): t is string => typeof t === "string" && !!t.trim())
      : [],
    applyUrl: (body.applyUrl as string).trim(),
    vacancies: Number(body.vacancies) > 0 ? Math.floor(Number(body.vacancies)) : 1,
    featured: body.featured === true,
    deadline: new Date(body.deadline as string).toISOString(),
  };

  // link-only listing: hosted on another site, clicks redirect there
  const sourceName =
    typeof (body.source as { name?: unknown } | undefined)?.name === "string"
      ? ((body.source as { name: string }).name.trim())
      : "";
  if (sourceName) {
    input.source = {
      id: MANUAL_LINK_SOURCE_ID,
      name: sourceName,
      url: input.applyUrl,
      externalId: input.applyUrl,
    };
  }

  const job = await createJob(input);
  return NextResponse.json(job, { status: 201 });
}
