
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import type { Stats } from "@/lib/types";

export const dynamic = "force-dynamic";

// Retrieve results in batches to avoid Supabase's
// default maximum of 1,000 returned rows.
const BATCH_SIZE = 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

type JobStatsRow = {
  company: string;
  category: string;
  posted_at: string;
  deadline: string | null;
};

/**
 * GET /api/stats
 *
 * Calculate public GreenPath statistics using
 * approved jobs stored in Supabase PostgreSQL.
 */
export async function GET() {
  try {
    const supabase = await createClient();

    const now = new Date();
    const nowMs = now.getTime();

    const weekAgoMs = nowMs - 7 * DAY_MS;
    const weekAheadMs = nowMs + 7 * DAY_MS;

    /*
     * Count all approved jobs.
     *
     * This includes previously approved listings
     * whose application deadlines have passed.
     *
     * Pending and rejected jobs are excluded.
     */
    const {
      count: totalCount,
      error: countError,
    } = await supabase
      .from("jobs")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("review_status", "approved");

    if (countError) {
      throw countError;
    }

    // Statistics calculated from currently open jobs.
    let activeJobs = 0;
    let newThisWeek = 0;
    let expiringSoon = 0;

    const employers = new Set<string>();
    const categoryCounts = new Map<string, number>();

    /*
     * Retrieve approved, unexpired jobs.
     *
     * Pagination ensures jobs beyond the first
     * 1,000 records are included in statistics.
     */
    let offset = 0;

    while (true) {
      const { data, error } = await supabase
        .from("jobs")
        .select(
          "company, category, posted_at, deadline"
        )
        .eq("review_status", "approved")
        .gte("deadline", now.toISOString())
        .order("id", { ascending: true })
        .range(
          offset,
          offset + BATCH_SIZE - 1
        );

      if (error) {
        throw error;
      }

      const rows = (data ?? []) as JobStatsRow[];

      for (const job of rows) {
        // Exclude records with missing or invalid dates.
        if (!job.deadline) {
          continue;
        }

        const deadlineMs = Date.parse(job.deadline);
        const postedMs = Date.parse(job.posted_at);

        if (!Number.isFinite(deadlineMs)) {
          continue;
        }

        // Total currently open positions.
        activeJobs += 1;

        // Newly published jobs in the past 7 days.
        if (
          Number.isFinite(postedMs) &&
          postedMs >= weekAgoMs &&
          postedMs <= nowMs
        ) {
          newThisWeek += 1;
        }

        // Jobs closing within the next 7 days.
        if (
          deadlineMs >= nowMs &&
          deadlineMs <= weekAheadMs
        ) {
          expiringSoon += 1;
        }

        // Count unique companies with open jobs.
        const company = job.company
          .trim()
          .toLowerCase();

        if (company) {
          employers.add(company);
        }

        // Count open jobs in each category.
        const category = job.category.trim();

        if (category) {
          categoryCounts.set(
            category,
            (categoryCounts.get(category) ?? 0) + 1
          );
        }
      }

      // Stop when the final page is reached.
      if (rows.length < BATCH_SIZE) {
        break;
      }

      offset += BATCH_SIZE;
    }

    // Convert category counts into the existing format.
    const categories = Array.from(
      categoryCounts.entries()
    )
      .map(([name, count]) => ({
        name,
        count,
      }))
      .sort((a, b) => {
        if (a.count !== b.count) {
          return b.count - a.count;
        }

        return a.name.localeCompare(b.name);
      });

    /*
     * Keep the same response structure used
     * by GreenPath's existing frontend.
     */
    const stats: Stats = {
      totalJobs: totalCount ?? 0,
      activeJobs,
      newThisWeek,
      expiringSoon,
      companies: employers.size,
      categories,
    };

    return NextResponse.json(stats, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(
      "Failed to calculate Supabase job statistics:",
      error
    );

    return NextResponse.json(
      {
        error: "Unable to load job statistics",
      },
      {
        status: 500,
      }
    );
  }
}
