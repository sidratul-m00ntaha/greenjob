"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useJobs } from "@/hooks/useJobs";
import type { Job } from "@/lib/types";
import { daysUntil, getJobStatus } from "@/lib/types";
import { isExternal, jobHref } from "@/lib/links";
import { CategoryBadge } from "@/components/ui/Badge";
import { TimelineSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/EmptyState";
import { LiveIndicator } from "@/components/ui/LiveIndicator";

function groupByDeadlineDay(jobs: Job[]): Map<string, Job[]> {
  const groups = new Map<string, Job[]>();
  for (const job of jobs) {
    const key = new Date(job.deadline).toDateString();
    const list = groups.get(key) ?? [];
    list.push(job);
    groups.set(key, list);
  }
  return groups;
}

function urgencyDot(days: number): string {
  if (days <= 3) return "bg-canyon";
  if (days <= 7) return "bg-sun";
  return "bg-lime";
}

export default function TimelinePage() {
  const query = useMemo(() => ({ sort: "deadline" as const, limit: 50 }), []);
  const { jobs, loading, live } = useJobs(query);
  const groups = useMemo(() => groupByDeadlineDay(jobs), [jobs]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-deep sm:text-4xl">
            Deadline timeline
          </h1>
          <p className="mt-2 font-light text-deep/60">
            Upcoming application deadlines in chronological order — don&apos;t miss out.
          </p>
        </div>
        <LiveIndicator connected={live} />
      </div>

      <div className="mt-6 flex flex-wrap gap-4 text-xs text-deep/60">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-canyon" /> ≤ 3 days</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-sun" /> ≤ 7 days</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-lime" /> More time</span>
      </div>

      <div className="mt-10">
        {loading ? (
          <TimelineSkeleton />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="No upcoming deadlines"
            message="There are no open positions with deadlines right now. Check back soon."
          />
        ) : (
          <ol className="relative border-l-2 border-deep/10 pl-8">
            {[...groups.entries()].map(([day, dayJobs]) => {
              const days = daysUntil(dayJobs[0].deadline);
              const heading = new Date(day).toLocaleDateString("en-GB", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              });
              return (
                <li key={day} className="relative mb-10 last:mb-0">
                  <span
                    className={`absolute -left-[2.45rem] top-1 h-4 w-4 rounded-full border-4 border-white ${urgencyDot(days)}`}
                    aria-hidden="true"
                  />
                  <div className="flex flex-wrap items-baseline gap-3">
                    <h2 className="text-lg font-semibold text-deep">{heading}</h2>
                    <span className={`text-xs font-medium ${days <= 3 ? "text-canyon" : days <= 7 ? "text-sun" : "text-forest"}`}>
                      {days <= 0 ? "Today" : days === 1 ? "Tomorrow" : `in ${days} days`}
                    </span>
                  </div>

                  <div className="mt-4 space-y-3">
                    {dayJobs.map((job) => {
                      const status = getJobStatus(job);
                      const rowClass =
                        "rise-in group flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-deep/5 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md";
                      const rowContent = (
                        <>
                          <div>
                            <p className="font-semibold text-deep transition-colors group-hover:text-forest">
                              {job.title}
                            </p>
                            <p className="mt-0.5 text-sm font-light text-deep/60">
                              {job.company} · {job.location}
                              {isExternal(job) && (
                                <span className="ml-2 font-medium text-sea">via {job.source!.name} ↗</span>
                              )}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <CategoryBadge category={job.category} />
                            {status === "expiring" && (
                              <span className="text-xs font-semibold text-sun">Closing soon</span>
                            )}
                          </div>
                        </>
                      );
                      return isExternal(job) ? (
                        <a key={job.id} href={jobHref(job)} target="_blank" rel="noopener noreferrer" className={rowClass}>
                          {rowContent}
                        </a>
                      ) : (
                        <Link key={job.id} href={jobHref(job)} className={rowClass}>
                          {rowContent}
                        </Link>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
