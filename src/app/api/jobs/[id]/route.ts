
import { NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin";

import {
  JOB_CATEGORIES,
  JOB_TYPES,
  type Job,
} from "@/lib/types";

import { MANUAL_LINK_SOURCE_ID } from "@/lib/links";

export const dynamic = "force-dynamic";

type Params = {
  params: Promise<{ id: string }>;
};

// PostgreSQL uses snake_case column names.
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
  origin: "manual" | "aggregated";
  review_status: "pending" | "approved" | "rejected";
};

// Convert database records to the existing frontend Job format.
function toJob(row: DatabaseJob): Job {
  if (!row.deadline) {
    throw new Error("Job has no application deadline");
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

// Validate the job ID before querying PostgreSQL.
function validJobId(id: string): boolean {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);
}

// Only allow ordinary HTTP or HTTPS application links.
function validApplicationUrl(value: string): boolean {
  try {
    const url = new URL(value);

    return (
      (url.protocol === "https:" ||
        url.protocol === "http:") &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

// Format database errors consistently.
function databaseError(operation: string) {
  return NextResponse.json(
    { error: `Unable to ${operation}` },
    { status: 500 }
  );
}

/**
 * GET /api/jobs/[id]
 *
 * Public job details.
 * Only approved jobs with a deadline are visible.
 */
export async function GET(
  _request: NextRequest,
  { params }: Params
) {
  const { id } = await params;

  if (!validJobId(id)) {
    return NextResponse.json(
      { error: "Invalid job ID" },
      { status: 400 }
    );
  }

  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("jobs")
      .select("*")
      .eq("id", id)
      .eq("review_status", "approved")
      .not("deadline", "is", null)
      .maybeSingle();

    if (error) {
      console.error("Job lookup failed:", error);
      return databaseError("load job");
    }

    if (!data) {
      return NextResponse.json(
        { error: "Job not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      toJob(data as DatabaseJob)
    );
  } catch (error) {
    console.error("GET job failed:", error);
    return databaseError("load job");
  }
}

/**
 * PATCH /api/jobs/[id]
 *
 * Administrators can update job information.
 * Only explicitly permitted fields are accepted.
 */
export async function PATCH(
  request: NextRequest,
  { params }: Params
) {
  const access = await requireAdmin();

  if (!access.authorized) {
    return NextResponse.json(
      { error: access.error },
      { status: access.status }
    );
  }

  const { id } = await params;

  if (!validJobId(id)) {
    return NextResponse.json(
      { error: "Invalid job ID" },
      { status: 400 }
    );
  }

  try {
    const supabase = await createClient();

    // Read the existing job using the verified admin session.
    const {
      data: existingData,
      error: readError,
    } = await supabase
      .from("jobs")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (readError) {
      console.error("Job lookup failed:", readError);
      return databaseError("load job");
    }

    if (!existingData) {
      return NextResponse.json(
        { error: "Job not found" },
        { status: 404 }
      );
    }

    const existing = existingData as DatabaseJob;

    // Parse JSON safely.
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

    const body = parsedBody as Record<string, unknown>;

    // Only these database fields can be changed.
    const updates: Record<string, unknown> = {};

    // Required text fields.
    const textFields = [
      ["title", "title"],
      ["company", "company"],
      ["location", "location"],
      ["description", "description"],
      ["applyUrl", "apply_url"],
    ] as const;

    for (const [field, column] of textFields) {
      if (body[field] === undefined) continue;

      const value = body[field];

      if (
        typeof value !== "string" ||
        !value.trim()
      ) {
        return NextResponse.json(
          { error: `"${field}" cannot be empty` },
          { status: 400 }
        );
      }

      updates[column] = value.trim();
    }

    // Application URL validation.
    if (
      typeof updates.apply_url === "string" &&
      !validApplicationUrl(updates.apply_url)
    ) {
      return NextResponse.json(
        { error: "Invalid application URL" },
        { status: 400 }
      );
    }

    // Optional salary.
    if (body.salary !== undefined) {
      if (body.salary === null) {
        updates.salary = null;
      } else if (typeof body.salary === "string") {
        updates.salary = body.salary.trim() || null;
      } else {
        return NextResponse.json(
          { error: "Invalid salary" },
          { status: 400 }
        );
      }
    }

    // Job category.
    if (body.category !== undefined) {
      if (
        !JOB_CATEGORIES.includes(
          body.category as (typeof JOB_CATEGORIES)[number]
        )
      ) {
        return NextResponse.json(
          { error: "Invalid job category" },
          { status: 400 }
        );
      }

      updates.category = body.category;
    }

    // Employment type.
    if (body.type !== undefined) {
      if (
        !JOB_TYPES.includes(
          body.type as (typeof JOB_TYPES)[number]
        )
      ) {
        return NextResponse.json(
          { error: "Invalid employment type" },
          { status: 400 }
        );
      }

      updates.job_type = body.type;
    }

    // Application deadline.
    if (body.deadline !== undefined) {
      if (
        typeof body.deadline !== "string" ||
        !body.deadline.trim() ||
        !Number.isFinite(
          Date.parse(body.deadline)
        )
      ) {
        return NextResponse.json(
          { error: "Invalid application deadline" },
          { status: 400 }
        );
      }

      updates.deadline = new Date(
        body.deadline
      ).toISOString();
    }

    // Featured status.
    if (body.featured !== undefined) {
      if (typeof body.featured !== "boolean") {
        return NextResponse.json(
          { error: "Invalid featured value" },
          { status: 400 }
        );
      }

      updates.featured = body.featured;
    }

    // Number of vacancies.
    if (body.vacancies !== undefined) {
      const vacancies = Number(body.vacancies);

      if (
        !Number.isSafeInteger(vacancies) ||
        vacancies < 1
      ) {
        return NextResponse.json(
          { error: "Vacancies must be a positive integer" },
          { status: 400 }
        );
      }

      updates.vacancies = vacancies;
    }

    // Responsibilities, requirements and tags.
    const arrayFields = [
      "responsibilities",
      "requirements",
      "tags",
    ] as const;

    for (const field of arrayFields) {
      if (body[field] === undefined) continue;

      const value = body[field];

      if (
        !Array.isArray(value) ||
        !value.every(
          (item) => typeof item === "string"
        )
      ) {
        return NextResponse.json(
          { error: `Invalid "${field}" list` },
          { status: 400 }
        );
      }

      updates[field] = (value as string[])
        .map((item) => item.trim())
        .filter(Boolean);
    }

    /**
     * Manual external link handling.
     *
     * Aggregated listings cannot have their source
     * manually replaced.
     */
    if ("source" in body) {
      if (existing.origin === "aggregated") {
        return NextResponse.json(
          {
            error:
              "Aggregated job sources cannot be changed manually",
          },
          { status: 400 }
        );
      }

      // An explicit null removes a manual source.
      if (body.source === null) {
        updates.source = null;
      } else {
        const sourceValue = body.source;

        if (
          !sourceValue ||
          typeof sourceValue !== "object" ||
          Array.isArray(sourceValue) ||
          !("name" in sourceValue) ||
          typeof sourceValue.name !== "string" ||
          !sourceValue.name.trim()
        ) {
          return NextResponse.json(
            { error: "Invalid manual job source" },
            { status: 400 }
          );
        }

        const applyUrl =
          typeof updates.apply_url === "string"
            ? updates.apply_url
            : existing.apply_url;

        updates.source = {
          id: MANUAL_LINK_SOURCE_ID,
          name: sourceValue.name.trim(),
          url: applyUrl,
          externalId: applyUrl,
        };
      }
    }

    // Keep an existing manual source link in sync
    // when its application URL changes.
    if (
      !("source" in body) &&
      typeof updates.apply_url === "string" &&
      existing.source?.id === MANUAL_LINK_SOURCE_ID
    ) {
      updates.source = {
        ...existing.source,
        url: updates.apply_url,
        externalId: updates.apply_url,
      };
    }

    // Prevent an empty update request.
    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No fields provided to update" },
        { status: 400 }
      );
    }

    // The current frontend expects a deadline.
    if (!existing.deadline && !updates.deadline) {
      return NextResponse.json(
        {
          error:
            "Please add an application deadline before updating this job",
        },
        { status: 400 }
      );
    }

    /**
     * Save changes through Supabase.
     *
     * RLS checks administrator permissions again
     * at the PostgreSQL level.
     */
    const {
      data: updatedData,
      error: updateError,
    } = await supabase
      .from("jobs")
      .update(updates)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (updateError) {
      console.error("Job update failed:", updateError);
      return databaseError("update job");
    }

    if (!updatedData) {
      return NextResponse.json(
        { error: "Job not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      toJob(updatedData as DatabaseJob)
    );
  } catch (error) {
    console.error("PATCH job failed:", error);
    return databaseError("update job");
  }
}

/**
 * DELETE /api/jobs/[id]
 *
 * Administrators can remove jobs.
 *
 * Manual jobs are deleted.
 * Aggregated jobs are rejected rather than physically
 * deleted, preserving their source identifiers.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: Params
) {
  const access = await requireAdmin();

  if (!access.authorized) {
    return NextResponse.json(
      { error: access.error },
      { status: access.status }
    );
  }

  const { id } = await params;

  if (!validJobId(id)) {
    return NextResponse.json(
      { error: "Invalid job ID" },
      { status: 400 }
    );
  }

  try {
    const supabase = await createClient();

    // Check that the job exists.
    const {
      data: existingData,
      error: readError,
    } = await supabase
      .from("jobs")
      .select("id, origin")
      .eq("id", id)
      .maybeSingle();

    if (readError) {
      console.error("Delete lookup failed:", readError);
      return databaseError("load job");
    }

    if (!existingData) {
      return NextResponse.json(
        { error: "Job not found" },
        { status: 404 }
      );
    }

    if (existingData.origin === "aggregated") {
      /**
       * Unpublish aggregated jobs rather than deleting
       * their source identifiers.
       *
       * This helps prevent duplicates or unwanted
       * listings from being reimported.
       */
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

      const { error: rejectError } = await supabase
        .from("jobs")
        .update({
          review_status: "rejected",
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", id);

      if (rejectError) {
        console.error(
          "Unable to unpublish aggregated job:",
          rejectError
        );

        return databaseError("remove job");
      }

      return NextResponse.json({
        ok: true,
        action: "unpublished",
      });
    }

    // Manually posted jobs can be deleted permanently.
    const { error: deleteError } = await supabase
      .from("jobs")
      .delete()
      .eq("id", id);

    if (deleteError) {
      console.error("Job deletion failed:", deleteError);
      return databaseError("delete job");
    }

    return NextResponse.json({
      ok: true,
      action: "deleted",
    });
  } catch (error) {
    console.error("DELETE job failed:", error);
    return databaseError("delete job");
  }
}
