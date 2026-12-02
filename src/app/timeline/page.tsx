
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { useJobs } from "@/hooks/useJobs";
import type { Job } from "@/lib/types";
import { daysUntil } from "@/lib/types";
import { isExternal, jobHref } from "@/lib/links";

import { CategoryBadge } from "@/components/ui/Badge";
import { TimelineSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/EmptyState";

type DeadlineFilter = "all" | "3days" | "7days";
type DeadlineSort = "deadline" | "newest";

// Display clear urgency messages.
function getDeadlineLabel(days: number): string {
  if (days <= 0) return "Closes today";
  if (days === 1) return "Closes tomorrow";
  return `${days} days left`;
}

// Highlight approaching deadlines.
function getUrgencyStyle(days: number): string {
  if (days <= 3) {
    return "bg-red-50 text-red-700";
  }

  if (days <= 7) {
    return "bg-orange-50 text-orange-700";
  }

  return "bg-green-50 text-green-700";
}

// Format dates consistently.
function formatDeadline(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Compact deadline job listing.
function DeadlineJobRow({ job }: { job: Job }) {
  const days = daysUntil(job.deadline);
  const external = isExternal(job);

  const rowClass =
    "group flex flex-col gap-4 px-5 py-5 transition-colors hover:bg-plant/20 sm:flex-row sm:items-center sm:gap-5";

  return (
    // All jobs open their GreenPath details page.
    // Browsing does not use the guest application allowance.
    <Link href={jobHref(job)} className={rowClass}>

      {/* Deadline date */}
      <div className="flex min-w-20 shrink-0 flex-col items-center justify-center rounded-xl bg-gray-50 px-3 py-3 text-center">
        <span className="text-lg font-bold text-deep">
          {new Date(job.deadline).toLocaleDateString(
            "en-GB",
            { day: "numeric" }
          )}
        </span>

        <span className="text-xs font-semibold uppercase text-deep/60">
          {new Date(job.deadline).toLocaleDateString(
            "en-GB",
            { month: "short" }
          )}
        </span>
      </div>

      {/* Job information */}
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-semibold text-deep transition-colors group-hover:text-forest">
          {job.title}
        </h2>

        <p className="mt-1 text-sm text-deep/60">
          {job.company} · {job.location}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <CategoryBadge category={job.category} />

          {external && job.source && (
            <span className="text-xs font-medium text-sea">
              via {job.source.name}
            </span>
          )}
        </div>
      </div>

      {/* Deadline and urgency */}
      <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end sm:justify-center">
        <span className="text-xs text-deep/55">
          {formatDeadline(job.deadline)}
        </span>

        <span
          className={`inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ${getUrgencyStyle(days)}`}
        >
          {getDeadlineLabel(days)}
        </span>
      </div>

      <span
        aria-hidden="true"
        className="hidden text-lg text-deep/30 sm:block"
      >
        →
      </span>
    </Link>
  );
}

export default function TimelinePage() {
  const [search, setSearch] = useState("");
  const [deadlineFilter, setDeadlineFilter] =
    useState<DeadlineFilter>("all");

  const [sort, setSort] =
    useState<DeadlineSort>("deadline");

  // Load upcoming deadlines from the existing jobs API.
  const query = useMemo(
    () => ({
      sort: "deadline" as const,
      limit: 50,
    }),
    []
  );

  const {
    jobs,
    loading,
    loadingMore,
    hasMore,
    loadMore,
    error,
  } = useJobs(query);

  // Apply search, deadline filters and sorting.
  const filteredJobs = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    const results = jobs.filter((job) => {
      const days = daysUntil(job.deadline);

      // Exclude expired jobs.
      if (days < 0) return false;

      // Filter by closing date.
      if (deadlineFilter === "3days" && days > 3) {
        return false;
      }

      if (deadlineFilter === "7days" && days > 7) {
        return false;
      }

      // Search title, company, location and category.
      if (searchText) {
        const searchableText = [
          job.title,
          job.company,
          job.location,
          job.category,
        ]
          .join(" ")
          .toLowerCase();

        if (!searchableText.includes(searchText)) {
          return false;
        }
      }

      return true;
    });

    if (sort === "newest") {
      results.sort(
        (a, b) =>
          Date.parse(b.postedAt) -
          Date.parse(a.postedAt)
      );
    } else {
      results.sort(
        (a, b) =>
          Date.parse(a.deadline) -
          Date.parse(b.deadline)
      );
    }

    return results;
  }, [jobs, search, deadlineFilter, sort]);

  const showError = !loading && Boolean(error);

  const showEmpty =
    !loading && !error && filteredJobs.length === 0;

  const showResults =
    !loading && !error && filteredJobs.length > 0;

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">

      {/* Page heading */}
      <h1 className="text-3xl font-semibold tracking-tight text-deep sm:text-4xl">
        Application Deadlines
      </h1>

      {/* Search and filtering controls */}
      <div className="mt-8 rounded-2xl border border-deep/10 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-3">

          {/* Search */}
          <div>
            <label
              htmlFor="deadline-search"
              className="sr-only"
            >
              Search deadlines
            </label>

            <input
              id="deadline-search"
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search jobs or companies..."
              className="h-12 w-full rounded-xl border border-deep/15 bg-white px-4 text-sm text-deep outline-none transition-colors placeholder:text-deep/40 focus:border-forest focus:ring-2 focus:ring-lime/20"
            />
          </div>

          {/* Deadline filter */}
          <div>
            <label
              htmlFor="deadline-filter"
              className="sr-only"
            >
              Filter by deadline
            </label>

            <select
              id="deadline-filter"
              value={deadlineFilter}
              onChange={(event) =>
                setDeadlineFilter(
                  event.target.value as DeadlineFilter
                )
              }
              className="h-12 w-full cursor-pointer rounded-xl border border-deep/15 bg-white px-4 text-sm font-medium text-deep outline-none transition-colors focus:border-forest focus:ring-2 focus:ring-lime/20"
            >
              <option value="all">
                All Upcoming
              </option>

              <option value="3days">
                Closing in 3 Days
              </option>

              <option value="7days">
                Closing This Week
              </option>
            </select>
          </div>

          {/* Sorting */}
          <div>
            <label
              htmlFor="deadline-sort"
              className="sr-only"
            >
              Sort deadlines
            </label>

            <select
              id="deadline-sort"
              value={sort}
              onChange={(event) =>
                setSort(
                  event.target.value as DeadlineSort
                )
              }
              className="h-12 w-full cursor-pointer rounded-xl border border-deep/15 bg-white px-4 text-sm font-medium text-deep outline-none transition-colors focus:border-forest focus:ring-2 focus:ring-lime/20"
            >
              <option value="deadline">
                Deadline Soonest
              </option>

              <option value="newest">
                Newest Posted
              </option>
            </select>
          </div>
        </div>
      </div>

      {/* Results summary */}
      {!loading && !error && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p
            className="text-sm text-deep/60"
            role="status"
          >
            {filteredJobs.length}{" "}
            {filteredJobs.length === 1
              ? "matching deadline"
              : "matching deadlines"}
          </p>

          <span className="text-xs text-deep/50">
            {sort === "deadline"
              ? "Nearest deadlines first"
              : "Newest postings first"}
          </span>
        </div>
      )}

      {/* Deadline results */}
      <div className="mt-4">
        {loading && <TimelineSkeleton />}

        {showError && (
          <EmptyState
            title="Unable to load deadlines"
            message={error || "Please try again."}
          />
        )}

        {showEmpty && (
          <EmptyState
            title="No matching deadlines"
            message="Try another keyword or change your deadline filter."
          />
        )}

        {showResults && (
          <div className="overflow-hidden rounded-2xl border border-deep/10 bg-white shadow-sm">
            <div className="divide-y divide-deep/10">
              {filteredJobs.map((job) => (
                <DeadlineJobRow
                  key={job.id}
                  job={job}
                />
              ))}
            </div>
          </div>
        )}

        {/* Load additional jobs */}
        {!loading && !error && hasMore && (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="inline-flex h-12 items-center justify-center rounded-full bg-deep px-7 text-sm font-semibold text-white transition-colors hover:bg-forest disabled:opacity-60"
            >
              {loadingMore
                ? "Loading..."
                : "Load More Deadlines"}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
