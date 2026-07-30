import { NextRequest, NextResponse } from "next/server";
import { deleteJob, getJob, updateJob } from "@/lib/store";
import { JOB_CATEGORIES, JOB_TYPES, type JobInput } from "@/lib/types";
import { MANUAL_LINK_SOURCE_ID } from "@/lib/links";
import { isAdminRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const job = await getJob(id);
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });
  return NextResponse.json(job);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "Admin sign-in required" }, { status: 401 });
  }

  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const patch: Partial<JobInput> = {};
  for (const field of ["title", "company", "location", "salary", "description", "applyUrl"] as const) {
    if (typeof body[field] === "string") patch[field] = (body[field] as string).trim();
  }
  if (body.category !== undefined) {
    if (!JOB_CATEGORIES.includes(body.category as (typeof JOB_CATEGORIES)[number])) {
      return NextResponse.json({ error: "Invalid category" }, { status: 400 });
    }
    patch.category = body.category as JobInput["category"];
  }
  if (body.type !== undefined) {
    if (!JOB_TYPES.includes(body.type as (typeof JOB_TYPES)[number])) {
      return NextResponse.json({ error: "Invalid job type" }, { status: 400 });
    }
    patch.type = body.type as JobInput["type"];
  }
  if (body.deadline !== undefined) {
    if (Number.isNaN(Date.parse(body.deadline as string))) {
      return NextResponse.json({ error: "Invalid deadline" }, { status: 400 });
    }
    patch.deadline = new Date(body.deadline as string).toISOString();
  }
  if (body.featured !== undefined) patch.featured = body.featured === true;
  if (body.vacancies !== undefined && Number(body.vacancies) > 0) {
    patch.vacancies = Math.floor(Number(body.vacancies));
  }
  for (const field of ["responsibilities", "requirements", "tags"] as const) {
    if (Array.isArray(body[field])) {
      patch[field] = (body[field] as unknown[]).filter(
        (v): v is string => typeof v === "string" && !!v.trim()
      );
    }
  }

  // manual link listings: source can be set (by name), or cleared with null
  if ("source" in body) {
    const existing = await getJob(id);
    if (existing?.source && existing.source.id !== MANUAL_LINK_SOURCE_ID) {
      return NextResponse.json(
        { error: "Aggregated listings are managed by their source" },
        { status: 400 }
      );
    }
    const sourceName =
      typeof (body.source as { name?: unknown } | null)?.name === "string"
        ? ((body.source as { name: string }).name.trim())
        : "";
    if (sourceName) {
      const applyUrl = patch.applyUrl ?? existing?.applyUrl ?? "";
      patch.source = {
        id: MANUAL_LINK_SOURCE_ID,
        name: sourceName,
        url: applyUrl,
        externalId: applyUrl,
      };
    } else {
      patch.source = undefined;
    }
  }

  const job = await updateJob(id, patch);
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });
  return NextResponse.json(job);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "Admin sign-in required" }, { status: 401 });
  }

  const { id } = await params;
  const removed = await deleteJob(id);
  if (!removed) return NextResponse.json({ error: "Job not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
