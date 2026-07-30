"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchStats } from "@/lib/api";
import { useJobs } from "@/hooks/useJobs";
import { useRealtime } from "@/hooks/useRealtime";
import type { JobStatus, Stats } from "@/lib/types";
import { daysUntil, getJobStatus } from "@/lib/types";
import { isExternal, jobHref } from "@/lib/links";
import { CategoryBadge, StatusBadge } from "@/components/ui/Badge";
import { TableSkeleton, StatSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/EmptyState";
import { LiveIndicator } from "@/components/ui/LiveIndicator";

const tabs: { key: JobStatus | "all"; label: string }[] = [
  { key: "all", label: "All open" },
  { key: "new", label: "Newly added" },
  { key: "expiring", label: "Expiring" },
  { key: "active", label: "Active" },
];

export default function DashboardPage() {
  const [tab, setTab] = useState<JobStatus | "all">("all");
  const [stats, setStats] = useState<Stats | null>(null);

  const query = useMemo(
    () => ({ status: tab, sort: "deadline" as const, limit: 50 }),
    [tab]
  );
  const { jobs, loading, live } = useJobs(query);

  const loadStats = useCallback(() => {
    fetchStats().then(setStats).catch(() => {});
  }, []);
  useEffect(loadStats, [loadStats]);
  useRealtime(loadStats);

  const summary = [
    { label: "Open positions", value: stats?.activeJobs, className: "text-forest" },
    { label: "New this week", value: stats?.newThisWeek, className: "text-sea" },
    { label: "Expiring in 7 days", value: stats?.expiringSoon, className: "text-sun" },
    { label: "Employers", value: stats?.companies, className: "text-deep" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-deep sm:text-4xl">
            Opportunity dashboard
          </h1>
          <p className="mt-2 font-light text-deep/60">
            Track active, expiring, and newly added green jobs — live.
          </p>
        </div>
        <LiveIndicator connected={live} />
      </div>

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {summary.map((item) => (
          <div key={item.label} className="rounded-2xl border border-deep/5 bg-white p-5 shadow-sm">
            {item.value === undefined ? (
              <StatSkeleton />
            ) : (
              <p className={`text-3xl font-extrabold ${item.className}`}>{item.value}</p>
            )}
            <p className="mt-1 text-xs font-medium uppercase tracking-wide text-deep/50">
              {item.label}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-full px-5 py-2 text-sm font-medium transition-colors ${
              tab === t.key
                ? "bg-deep text-white"
                : "border border-deep/10 text-deep/70 hover:border-lime hover:text-forest"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {loading ? (
          <TableSkeleton rows={8} />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="Nothing here yet"
            message="No jobs match this view right now. New opportunities appear the moment they're posted."
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-deep/5 bg-white shadow-sm">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-deep/5 text-xs uppercase tracking-wide text-deep/50">
                  <th className="px-6 py-4 font-semibold">Position</th>
                  <th className="px-6 py-4 font-semibold">Category</th>
                  <th className="px-6 py-4 font-semibold">Location</th>
                  <th className="px-6 py-4 font-semibold">Deadline</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => {
                  const status = getJobStatus(job);
                  const days = daysUntil(job.deadline);
                  return (
                    <tr key={job.id} className="rise-in border-b border-deep/5 last:border-0 hover:bg-plant/15">
                      <td className="px-6 py-4">
                        {isExternal(job) ? (
                          <a href={jobHref(job)} target="_blank" rel="noopener noreferrer" className="font-semibold text-deep hover:text-forest">
                            {job.title} <span aria-hidden="true">↗</span>
                          </a>
                        ) : (
                          <Link href={jobHref(job)} className="font-semibold text-deep hover:text-forest">
                            {job.title}
                          </Link>
                        )}
                        <p className="mt-0.5 text-xs font-light text-deep/60">
                          {job.company}
                          {isExternal(job) && <span className="ml-1.5 text-sea">via {job.source!.name}</span>}
                        </p>
                      </td>
                      <td className="px-6 py-4"><CategoryBadge category={job.category} /></td>
                      <td className="px-6 py-4 text-deep/70">{job.location}</td>
                      <td className="px-6 py-4">
                        <p className="text-deep/80">
                          {new Date(job.deadline).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                        </p>
                        <p className={`text-xs ${days <= 3 ? "text-canyon font-semibold" : days <= 7 ? "text-sun" : "text-deep/50"}`}>
                          {days <= 0 ? "Today" : `${days} ${days === 1 ? "day" : "days"} left`}
                        </p>
                      </td>
                      <td className="px-6 py-4"><StatusBadge status={status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
