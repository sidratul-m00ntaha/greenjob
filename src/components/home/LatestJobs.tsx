
"use client";

import Link from "next/link";
import { useMemo } from "react";

import { useJobs } from "@/hooks/useJobs";
import { JobCard } from "@/components/jobs/JobCard";
import { JobGridSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/EmptyState";

export function LatestJobs() {
  const query = useMemo(
    () => ({
      limit: 6,
      sort: "newest" as const,
    }),
    []
  );

  const { jobs, loading, error } = useJobs(query);

  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight text-deep">
            Latest Opportunities
          </h2>

          <p className="mt-2 text-sm text-deep/60">
            Discover recently added opportunities in the green economy.
          </p>
        </div>

        <Link
          href="/jobs"
          className="text-sm font-semibold text-forest hover:underline"
        >
          View All Jobs →
        </Link>
      </div>

      <div className="mt-10">
        {loading ? (
          <JobGridSkeleton count={6} />
        ) : error ? (
          <EmptyState
            title="Unable to load jobs"
            message="Please refresh the page to try again."
          />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="No open jobs right now"
            message="Check back soon for new opportunities."
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
