
"use client";

import { useEffect, useMemo, useState } from "react";

import { useJobs } from "@/hooks/useJobs";
import { JobCard } from "@/components/jobs/JobCard";
import {
  JobFilters,
  type FilterValues,
} from "@/components/jobs/JobFilters";
import { JobGridSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/EmptyState";

export default function JobsPage() {
  // Job search and filtering state.
  const [filters, setFilters] = useState<FilterValues>({
    q: "",
    location: "",
    category: "",
  });

  // Job sorting state.
  const [sort, setSort] = useState<"newest" | "deadline">(
    "newest"
  );

  /**
   * Read search filters from the URL.
   *
   * This preserves category links from the homepage.
   */
  useEffect(() => {
    const params = new URLSearchParams(
      window.location.search
    );

    const q = params.get("q") ?? "";
    const location = params.get("location") ?? "";
    const category = params.get("category") ?? "";

    if (q || location || category) {
      setFilters({
        q,
        location,
        category,
      });
    }
  }, []);

  /**
   * Prepare the job-search query.
   *
   * useMemo prevents unnecessary query changes.
   */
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

  // Retrieve jobs from the existing jobs API.
  const {
    jobs,
    total,
    hasMore,
    loading,
    loadingMore,
    error,
    live,
    loadMore,
  } = useJobs(query);

  // Independent rendering states avoid nested ternaries.
  const showError = !loading && Boolean(error);
  const showEmpty =
    !loading && !error && jobs.length === 0;
  const showJobs =
    !loading && !error && jobs.length > 0;

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">

      {/* Page heading and sorting controls */}
      <div className="flex flex-wrap items-center justify-between gap-6">

        {/* Page title */}
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-deep sm:text-4xl">
            Green Jobs
          </h1>

          <p className="mt-2 text-sm text-deep/60">
            {loading
              ? "Searching..."
              : `${total} open ${
                  total === 1 ? "position" : "positions"
                }`}
          </p>
        </div>

        {/* Aligned Live indicator and sorting dropdown */}
        <div className="flex flex-wrap items-center gap-3">

          {/* Real-time connection status */}
          <span
            role="status"
            className={`inline-flex h-12 min-w-28 items-center justify-center gap-2 rounded-full border px-5 text-sm font-semibold leading-none ${
              live
                ? "border-green-200 bg-green-50 text-green-800"
                : "border-gray-200 bg-gray-50 text-gray-600"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 rounded-full ${
                live
                  ? "bg-green-500"
                  : "bg-gray-400"
              }`}
            />

            {live ? "Live" : "Disconnected"}
          </span>

          {/* Job sorting */}
          <select
            id="job-sort"
            value={sort}
            onChange={(event) =>
              setSort(
                event.target.value as "newest" | "deadline"
              )
            }
            aria-label="Sort jobs"
            className="h-12 min-w-44 cursor-pointer rounded-xl border border-deep/15 bg-white px-4 text-sm font-medium text-deep transition-colors hover:border-deep/30 focus:border-lime focus:outline-none focus:ring-2 focus:ring-lime/30"
          >
            <option value="newest">
              Newest First
            </option>

            <option value="deadline">
              Deadline Soonest
            </option>
          </select>

        </div>
      </div>

      {/* Search filters */}
      <div className="mt-6">
        <JobFilters
          value={filters}
          onChange={setFilters}
        />
      </div>

      {/* Job search results */}
      <div className="mt-8">

        {/* Loading state */}
        {loading && (
          <JobGridSkeleton count={9} />
        )}

        {/* Error state */}
        {showError && (
          <EmptyState
            title="Something went wrong"
            message={error || "Unable to load jobs"}
          />
        )}

        {/* No matching jobs */}
        {showEmpty && (
          <EmptyState
            title="No jobs match your search"
            message="Try a different keyword, location or category. You can also clear the filters to see all available opportunities."
          />
        )}

        {/* Available jobs */}
        {showJobs && (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {jobs.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                />
              ))}
            </div>

            {/* Pagination */}
            {hasMore && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="inline-flex min-h-12 items-center justify-center rounded-full bg-deep px-8 text-sm font-semibold text-white transition-colors hover:bg-forest disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loadingMore
                    ? "Loading..."
                    : "Load More Jobs"}
                </button>
              </div>
            )}
          </>
        )}

      </div>
    </main>
  );
}
