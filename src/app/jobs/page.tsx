"use client";

import { useEffect, useMemo, useState } from "react";
import { useJobs } from "@/hooks/useJobs";
import { JobCard } from "@/components/jobs/JobCard";
import { JobFilters, type FilterValues } from "@/components/jobs/JobFilters";
import { JobGridSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/EmptyState";
import { LiveIndicator } from "@/components/ui/LiveIndicator";

export default function JobsPage() {
  const [filters, setFilters] = useState<FilterValues>({ q: "", location: "", category: "" });
  const [sort, setSort] = useState<"newest" | "deadline">("newest");

  // read initial filters from the URL after mount (?category=… links from home);
  // reading them during render would require a Suspense boundary around
  // useSearchParams whose streamed resolution proved unreliable
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q") ?? "";
    const location = params.get("location") ?? "";
    const category = params.get("category") ?? "";
    if (q || location || category) setFilters({ q, location, category });
  }, []);

  const query = useMemo(
    () => ({
      q: filters.q || undefined,
      location: filters.location || undefined,
      category: filters.category || undefined,
      sort,
      limit: 9,
    }),
    [filters, sort]
  );

  const { jobs, total, hasMore, loading, loadingMore, error, live, loadMore } =
    useJobs(query);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-deep sm:text-4xl">
            Green jobs
          </h1>
          <p className="mt-2 font-light text-deep/60">
            {loading ? "Searching…" : `${total} open ${total === 1 ? "position" : "positions"}`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <LiveIndicator connected={live} />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as "newest" | "deadline")}
            className="rounded-xl border border-deep/10 bg-white px-3 py-2 text-sm text-deep focus:border-lime focus:outline-none focus:ring-2 focus:ring-lime/30"
            aria-label="Sort jobs"
          >
            <option value="newest">Newest first</option>
            <option value="deadline">Deadline soonest</option>
          </select>
        </div>
      </div>

      <div className="mt-6">
        <JobFilters value={filters} onChange={setFilters} />
      </div>

      <div className="mt-8">
        {loading ? (
          <JobGridSkeleton count={9} />
        ) : error ? (
          <EmptyState title="Something went wrong" message={error} />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="No jobs match your search"
            message="Try a different keyword, location, or category — or clear the filters to see everything."
          />
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {jobs.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
            {hasMore && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="rounded-full bg-deep px-8 py-3 text-sm font-semibold text-white transition-transform hover:scale-105 disabled:opacity-60"
                >
                  {loadingMore ? "Loading…" : "Load more jobs"}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
