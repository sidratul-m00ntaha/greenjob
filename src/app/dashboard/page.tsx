
"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import { fetchStats } from "@/lib/api";
import { useJobs } from "@/hooks/useJobs";
import { useRealtime } from "@/hooks/useRealtime";

import type { JobStatus, Stats } from "@/lib/types";
import { daysUntil, getJobStatus } from "@/lib/types";
import { isExternal, jobHref } from "@/lib/links";

import {
  CategoryBadge,
  StatusBadge,
} from "@/components/ui/Badge";

import {
  TableSkeleton,
  StatSkeleton,
} from "@/components/ui/Skeletons";

import { EmptyState } from "@/components/ui/EmptyState";

// Existing job status filters.
const tabs: {
  key: JobStatus | "all";
  label: string;
}[] = [
  { key: "all", label: "All Open" },
  { key: "new", label: "Newly Added" },
  { key: "expiring", label: "Expiring" },
  { key: "active", label: "Active" },
];

// Display remaining days clearly.
function getDeadlineText(days: number): string {
  if (days <= 0) return "Closes today";
  if (days === 1) return "1 day left";

  return `${days} days left`;
}

// Set deadline urgency colours.
function getDeadlineClass(days: number): string {
  if (days <= 3) {
    return "text-canyon font-semibold";
  }

  if (days <= 7) {
    return "text-sun font-medium";
  }

  return "text-deep/50";
}

export default function DashboardPage() {
  // Current job status filter.
  const [tab, setTab] =
    useState<JobStatus | "all">("all");

  // Search input and submitted search.
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // Platform-wide statistics.
  const [stats, setStats] = useState<Stats | null>(
    null
  );

  /**
   * Prepare the job query.
   *
   * The search term and selected tab are sent
   * to the existing jobs API.
   */
  const query = useMemo(
    () => ({
      status: tab,
      q: searchTerm || undefined,
      sort: "deadline" as const,
      limit: 50,
    }),
    [tab, searchTerm]
  );

  // Retrieve available jobs.
  const {
    jobs,
    loading,
    error,
    hasMore,
    loadingMore,
    loadMore,
  } = useJobs(query);

  /**
   * Load general platform statistics.
   */
  const loadStats = useCallback(() => {
    fetchStats()
      .then(setStats)
      .catch(() => {
        // Keep existing statistics if refresh fails.
      });
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Keep automatic updates without showing a Live badge.
  useRealtime(loadStats);

  /**
   * Search available jobs.
   *
   * Search runs when the button is clicked
   * or the user presses Enter.
   */
  function handleSearch(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSearchTerm(searchInput.trim());
  }

  /**
   * Clear the current search.
   */
  function handleClearSearch() {
    setSearchInput("");
    setSearchTerm("");
  }

  // General dashboard summary.
  const summary = [
    {
      label: "Open Positions",
      value: stats?.activeJobs,
      className: "text-forest",
    },
    {
      label: "New This Week",
      value: stats?.newThisWeek,
      className: "text-sea",
    },
    {
      label: "Expiring in 7 Days",
      value: stats?.expiringSoon,
      className: "text-sun",
    },
    {
      label: "Employers",
      value: stats?.companies,
      className: "text-deep",
    },
  ];

  // Independent display conditions.
  const showError = !loading && Boolean(error);

  const showEmpty =
    !loading && !error && jobs.length === 0;

  const showJobs =
    !loading && !error && jobs.length > 0;

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">

      {/* Dashboard heading */}
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-deep sm:text-4xl">
          Opportunity Dashboard
        </h1>

        <p className="mt-2 text-sm text-deep/60">
          Explore available jobs, discover new openings
          and track upcoming deadlines.
        </p>
      </div>

      {/* Platform statistics */}
      <section
        aria-label="Job statistics"
        className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        {summary.map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-deep/5 bg-white p-5 shadow-sm"
          >
            {item.value === undefined && (
              <StatSkeleton />
            )}

            {item.value !== undefined && (
              <p
                className={`text-3xl font-extrabold ${item.className}`}
              >
                {item.value}
              </p>
            )}

            <p className="mt-2 text-xs font-medium uppercase tracking-wide text-deep/50">
              {item.label}
            </p>
          </div>
        ))}
      </section>

      {/* Search jobs */}
      <form
        onSubmit={handleSearch}
        className="mt-8 rounded-2xl border border-deep/10 bg-white p-4 shadow-sm"
      >
        <div className="flex flex-col gap-3 sm:flex-row">

          <div className="min-w-0 flex-1">
            <label
              htmlFor="dashboard-search"
              className="sr-only"
            >
              Search job opportunities
            </label>

            <input
              id="dashboard-search"
              type="search"
              value={searchInput}
              onChange={(event) =>
                setSearchInput(event.target.value)
              }
              placeholder="Search by job title, company or category..."
              className="h-12 w-full rounded-xl border border-deep/15 bg-white px-4 text-sm text-deep outline-none transition-colors placeholder:text-deep/40 focus:border-forest focus:ring-2 focus:ring-lime/20"
            />
          </div>

          <button
            type="submit"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-lime px-7 text-sm font-semibold text-deep transition-colors hover:brightness-95"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>

            Search Jobs
          </button>

          {(searchInput || searchTerm) && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="inline-flex h-12 items-center justify-center rounded-xl border border-deep/15 px-5 text-sm font-medium text-deep/70 hover:border-forest hover:text-forest"
            >
              Clear
            </button>
          )}
        </div>
      </form>

      {/* Job status filters */}
      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            aria-pressed={tab === item.key}
            className={`rounded-full px-5 py-2.5 text-sm font-medium transition-colors ${
              tab === item.key
                ? "bg-deep text-white"
                : "border border-deep/10 text-deep/70 hover:border-lime hover:text-forest"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Active search indicator */}
      {searchTerm && (
        <p className="mt-5 text-sm text-deep/60">
          Showing results for{" "}
          <span className="font-semibold text-deep">
            {searchTerm}
          </span>
        </p>
      )}

      {/* Job results */}
      <div className="mt-6">

        {/* Loading state */}
        {loading && (
          <TableSkeleton rows={8} />
        )}

        {/* Error state */}
        {showError && (
          <EmptyState
            title="Unable to load opportunities"
            message={
              error || "Please try again."
            }
          />
        )}

        {/* Empty state */}
        {showEmpty && (
          <EmptyState
            title="No matching opportunities"
            message="Try another keyword or select a different job status."
          />
        )}

        {/* Job results table */}
        {showJobs && (
          <div className="overflow-x-auto rounded-2xl border border-deep/5 bg-white shadow-sm">

            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-deep/5 text-xs uppercase tracking-wide text-deep/50">
                  <th className="px-6 py-4 font-semibold">
                    Position
                  </th>

                  <th className="px-6 py-4 font-semibold">
                    Category
                  </th>

                  <th className="px-6 py-4 font-semibold">
                    Location
                  </th>

                  <th className="px-6 py-4 font-semibold">
                    Deadline
                  </th>

                  <th className="px-6 py-4 font-semibold">
                    Status
                  </th>
                </tr>
              </thead>

              <tbody>
                {jobs.map((job) => {
                  const status = getJobStatus(job);
                  const days = daysUntil(job.deadline);

                  return (
                    <tr
                      key={job.id}
                      className="border-b border-deep/5 last:border-0 hover:bg-plant/15"
                    >
                      {/* Position */}
                      <td className="px-6 py-4">
                        {isExternal(job) && (
                          <a
                            href={jobHref(job)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-deep hover:text-forest"
                          >
                            {job.title}{" "}
                            <span aria-hidden="true">
                              ↗
                            </span>
                          </a>
                        )}

                        {!isExternal(job) && (
                          <Link
                            href={jobHref(job)}
                            className="font-semibold text-deep hover:text-forest"
                          >
                            {job.title}
                          </Link>
                        )}

                        <p className="mt-1 text-xs text-deep/60">
                          {job.company}

                          {isExternal(job) &&
                            job.source && (
                              <span className="ml-1.5 text-sea">
                                via {job.source.name}
                              </span>
                            )}
                        </p>
                      </td>

                      {/* Category */}
                      <td className="px-6 py-4">
                        <CategoryBadge
                          category={job.category}
                        />
                      </td>

                      {/* Location */}
                      <td className="px-6 py-4 text-deep/70">
                        {job.location}
                      </td>

                      {/* Deadline */}
                      <td className="px-6 py-4">
                        <p className="text-deep/80">
                          {new Date(
                            job.deadline
                          ).toLocaleDateString(
                            "en-GB",
                            {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            }
                          )}
                        </p>

                        <p
                          className={`mt-1 text-xs ${getDeadlineClass(days)}`}
                        >
                          {getDeadlineText(days)}
                        </p>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4">
                        <StatusBadge status={status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Load more results */}
        {showJobs && hasMore && (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="inline-flex h-12 items-center justify-center rounded-full bg-deep px-7 text-sm font-semibold text-white transition-colors hover:bg-forest disabled:opacity-60"
            >
              {loadingMore
                ? "Loading..."
                : "Load More Jobs"}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
