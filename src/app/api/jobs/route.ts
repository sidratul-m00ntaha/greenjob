
import { NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin";

import {
  JOB_CATEGORIES,
  JOB_TYPES,
  NEW_WINDOW_DAYS,
  EXPIRING_WINDOW_DAYS,
  type Job,
  type JobInput,
} from "@/lib/types";

import { MANUAL_LINK_SOURCE_ID } from "@/lib/links";

export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;

// Database columns use snake_case.
// Our existing frontend uses camelCase.
type DatabaseJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  category: string;
  job_type: string;
  salary: string | null;
  description: string;
  responsibilities: string[];
  requirements: string[];
  tags: string[];
  apply_url: string;
  vacancies: number;
  featured: boolean;
  posted_at: string;
  deadline: string | null;
  updated_at: string;
  source: Job["source"] | null;
};

// Convert a Supabase row into the existing Job type.
function toJob(row: DatabaseJob): Job {
  if (!row.deadline) {
    throw new Error("Job deadline is missing");
  }

  return {
    id: row.id,
    title: row.title,
    company: row.company,
    location: row.location,
    category: row.category as Job["category"],
    type: row.job_type as Job["type"],
    salary: row.salary ?? undefined,
    description: row.description,
    responsibilities: row.responsibilities ?? [],
    requirements: row.requirements ?? [],
    tags: row.tags ?? [],
    applyUrl: row.apply_url,
    vacancies: row.vacancies,
    featured: row.featured,
    postedAt: row.posted_at,
    deadline: row.deadline,
    updatedAt: row.updated_at,
    source: row.source ?? undefined,
  };
}

// Read positive numeric query parameters safely.
function positiveInteger(
  value: string | null,
  fallback: number,
  maximum: number
): number {
  if (value === null || value.trim() === "") {
    return fallback;
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return fallback;
  }

  return Math.min(parsed, maximum);
}

/**
 * GET /api/jobs
 *
 * Public job browsing.
 * Only approved listings are returned.
 *
 * Supabase handles filtering, sorting
 * and pagination.
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const params = request.nextUrl.searchParams;

    const page = positiveInteger(
      params.get("page"),
      1,
      100000
    );

    const limit = positiveInteger(
      params.get("limit"),
      12,
      100
    );

    const offset = (page - 1) * limit;

    const sort =
      params.get("sort") === "deadline"
        ? "deadline"
        : "newest";

    const status = params.get("status") ?? "all";

    const now = new Date();

    const soon = new Date(
      now.getTime() +
        EXPIRING_WINDOW_DAYS * DAY_MS
    );

    const recentlyPosted = new Date(
      now.getTime() -
        NEW_WINDOW_DAYS * DAY_MS
    );

    // Start with approved listings only.
    // RLS also protects access in PostgreSQL.
    let query = supabase
      .from("jobs")
      .select("*", { count: "exact" })
      .eq("review_status", "approved")

      // Our current frontend requires a deadline.
      // Listings without one will be supported
      // when we update the shared Job type.
      .not("deadline", "is", null);

    // Search by title, company, category,
    // location and description.
    const search = (params.get("q") ?? "")
      .replace(/[^\p{L}\p{N}\s-]/gu, " ")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 100);

    if (search) {
      const pattern = `%${search}%`;

      query = query.or(
        [
          `title.ilike.${pattern}`,
          `company.ilike.${pattern}`,
          `category.ilike.${pattern}`,
          `location.ilike.${pattern}`,
          `description.ilike.${pattern}`,
        ].join(",")
      );
    }

    // Location filter.
    const location = params.get("location")?.trim();

    if (location) {
      query = query.ilike(
        "location",
        `%${location}%`
      );
    }

    // Sustainability category filter.
    const category = params.get("category");

    if (category) {
      query = query.eq("category", category);
    }

    // Featured job filter.
    const featured = params.get("featured");

    if (featured === "true") {
      query = query.eq("featured", true);
    }

    if (featured === "false") {
      query = query.eq("featured", false);
    }

    // Job status filters.
    if (status === "expired") {
      query = query.lt(
        "deadline",
        now.toISOString()
      );
    } else {
      // By default, do not show expired jobs.
      query = query.gte(
        "deadline",
        now.toISOString()
      );

      if (status === "expiring") {
        query = query.lte(
          "deadline",
          soon.toISOString()
        );
      }

      if (status === "new") {
        query = query
          .gt("deadline", soon.toISOString())
          .gte(
            "posted_at",
            recentlyPosted.toISOString()
          );
      }

      if (status === "active") {
        query = query
          .gt("deadline", soon.toISOString())
          .lt(
            "posted_at",
            recentlyPosted.toISOString()
          );
      }
    }

    // Sorting.
    if (sort === "deadline") {
      query = query
        .order("deadline", { ascending: true })
        .order("posted_at", { ascending: false });
    } else {
      query = query
        .order("posted_at", { ascending: false });
    }

    // Stable ordering for pagination.
    query = query.order("id", {
      ascending: true,
    });

    // Retrieve the requested page.
    const {
      data,
      error,
      count,
    } = await query.range(
      offset,
      offset + limit - 1
    );

    if (error) {
      console.error("Supabase job listing error:", error);

      return NextResponse.json(
        { error: "Unable to load jobs" },
        { status: 500 }
      );
    }

    const jobs = ((data ?? []) as DatabaseJob[]).map(
      toJob
    );

    const total = count ?? 0;

    return NextResponse.json({
      items: jobs,
      total,
      page,
      limit,
      hasMore: offset + jobs.length < total,
    });
  } catch (error) {
    console.error("GET /api/jobs failed:", error);

    return NextResponse.json(
      { error: "Unable to load jobs" },
      { status: 500 }
    );
  }
}

/**
 * Validate new job information before
 * inserting it into PostgreSQL.
 */
function validateJobInput(
  body: Record<string, unknown>
): string | null {
  for (const field of [
    "title",
    "company",
    "location",
    "description",
    "applyUrl",
  ]) {
    if (
      typeof body[field] !== "string" ||
      !(body[field] as string).trim()
    ) {
      return `"${field}" is required`;
    }
  }

  if (
    !JOB_CATEGORIES.includes(
      body.category as (typeof JOB_CATEGORIES)[number]
    )
  ) {
    return "Invalid job category";
  }

  if (
    !JOB_TYPES.includes(
      body.type as (typeof JOB_TYPES)[number]
    )
  ) {
    return "Invalid job type";
  }

  if (
    typeof body.deadline !== "string" ||
    !body.deadline.trim() ||
    Number.isNaN(Date.parse(body.deadline))
  ) {
    return "A valid application deadline is required";
  }

  // Prevent unsafe or invalid application links.
  try {
    const url = new URL(body.applyUrl as string);

    if (
      url.protocol !== "https:" &&
      url.protocol !== "http:"
    ) {
      return "Application URL must use HTTPS or HTTP";
    }
  } catch {
    return "Invalid application URL";
  }

  return null;
}

/**
 * POST /api/jobs
 *
 * Create a job listing.
 * Only authorized administrators can publish.
 */
export async function POST(request: NextRequest) {
  try {
    // Check the existing server-side admin role.
    const access = await requireAdmin();

    if (!access.authorized) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status }
      );
    }

    const supabase = await createClient();

    // Retrieve the authenticated user securely.
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    // Parse request data.
    let parsedBody: unknown;

    try {
      parsedBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    if (
      !parsedBody ||
      typeof parsedBody !== "object" ||
      Array.isArray(parsedBody)
    ) {
      return NextResponse.json(
        { error: "Invalid job data" },
        { status: 400 }
      );
    }

    const body = parsedBody as Record<
      string,
      unknown
    >;

    const validationError = validateJobInput(body);

    if (validationError) {
      return NextResponse.json(
        { error: validationError },
        { status: 400 }
      );
    }

    // Preserve the job format used by JobForm.
    const input: JobInput = {
      title: (body.title as string).trim(),
      company: (body.company as string).trim(),
      location: (body.location as string).trim(),
      category: body.category as JobInput["category"],
      type: body.type as JobInput["type"],

      salary:
        typeof body.salary === "string" &&
        body.salary.trim()
          ? body.salary.trim()
          : undefined,

      description: (body.description as string).trim(),

      responsibilities: Array.isArray(
        body.responsibilities
      )
        ? body.responsibilities
            .filter(
              (item): item is string =>
                typeof item === "string" &&
                Boolean(item.trim())
            )
            .map((item) => item.trim())
        : [],

      requirements: Array.isArray(
        body.requirements
      )
        ? body.requirements
            .filter(
              (item): item is string =>
                typeof item === "string" &&
                Boolean(item.trim())
            )
            .map((item) => item.trim())
        : [],

      tags: Array.isArray(body.tags)
        ? body.tags
            .filter(
              (item): item is string =>
                typeof item === "string" &&
                Boolean(item.trim())
            )
            .map((item) => item.trim())
        : [],

      applyUrl: (body.applyUrl as string).trim(),

      vacancies:
        Number.isSafeInteger(Number(body.vacancies)) &&
        Number(body.vacancies) > 0
          ? Number(body.vacancies)
          : 1,

      featured: body.featured === true,

      deadline: new Date(
        body.deadline as string
      ).toISOString(),
    };

    // Optional external link source information.
    const sourceValue = body.source;

    const sourceName =
      sourceValue &&
      typeof sourceValue === "object" &&
      !Array.isArray(sourceValue) &&
      "name" in sourceValue &&
      typeof sourceValue.name === "string"
        ? sourceValue.name.trim()
        : "";

    if (sourceName) {
      input.source = {
        id: MANUAL_LINK_SOURCE_ID,
        name: sourceName,
        url: input.applyUrl,
        externalId: input.applyUrl,
      };
    }

    // Store the job in Supabase PostgreSQL.
    //
    // Identity, approval status and origin
    // are assigned by the server, not the browser.
    const {
      data,
      error,
    } = await supabase
      .from("jobs")
      .insert({
        title: input.title,
        company: input.company,
        location: input.location,
        category: input.category,
        job_type: input.type,
        salary: input.salary ?? null,
        description: input.description,
        responsibilities: input.responsibilities,
        requirements: input.requirements,
        tags: input.tags,
        apply_url: input.applyUrl,
        vacancies: input.vacancies,
        featured: input.featured,
        deadline: input.deadline,

        origin: "manual",
        source: input.source ?? null,

        posted_by: user.id,
        review_status: "approved",
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (error || !data) {
      console.error("Supabase job creation error:", error);

      return NextResponse.json(
        { error: "Unable to create job" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      toJob(data as DatabaseJob),
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/jobs failed:", error);

    return NextResponse.json(
      { error: "Unable to create job" },
      { status: 500 }
    );
  }
}
