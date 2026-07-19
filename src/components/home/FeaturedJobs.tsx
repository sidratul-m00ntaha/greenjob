"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useJobs } from "@/hooks/useJobs";
import { JobCard } from "@/components/jobs/JobCard";
import { JobGridSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/EmptyState";
import { LiveIndicator } from "@/components/ui/LiveIndicator";

export function FeaturedJobs() {
  const query = useMemo(() => ({ featured: true, limit: 6 }), []);
  const { jobs, loading, live } = useJobs(query);

  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight text-deep">
            Featured opportunities
          </h2>
          <p className="mt-2 font-light text-deep/60">
            Hand-picked roles from leading green organizations.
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
            title="No featured jobs right now"
            message="Check back soon — new green opportunities are added all the time."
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
