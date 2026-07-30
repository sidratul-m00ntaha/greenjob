"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useJobs } from "@/hooks/useJobs";
import { JobCard } from "@/components/jobs/JobCard";
import { JobGridSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/EmptyState";
import { LiveIndicator } from "@/components/ui/LiveIndicator";

export function LatestJobs() {
  const query = useMemo(() => ({ limit: 6, sort: "newest" as const }), []);
  const { jobs, loading, live } = useJobs(query);

  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight text-deep">
            Latest opportunities
          </h2>
          <p className="mt-2 font-light text-deep/60">
            Fresh green roles, aggregated live from trusted job sources.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <LiveIndicator connected={live} />
          <Link href="/jobs" className="text-sm font-semibold text-forest hover:underline">
            View all jobs →
          </Link>
        </div>
      </div>

      <div className="mt-10">
        {loading ? (
          <JobGridSkeleton count={6} />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="No open jobs right now"
            message="The aggregator is warming up — new green opportunities appear here automatically."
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
