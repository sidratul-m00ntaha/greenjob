"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { fetchJob } from "@/lib/api";
import type { Job, StoreEvent } from "@/lib/types";
import { daysUntil, getJobStatus } from "@/lib/types";
import { useRealtime } from "@/hooks/useRealtime";
import { CategoryBadge, StatusBadge, TypeBadge } from "@/components/ui/Badge";
import { DeadlineChip } from "@/components/jobs/DeadlineChip";
import { EmptyState } from "@/components/ui/EmptyState";
import { LiveIndicator } from "@/components/ui/LiveIndicator";

function DetailSkeleton() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="skeleton h-6 w-32 rounded-full" />
      <div className="skeleton mt-6 h-10 w-3/4 rounded-lg" />
      <div className="skeleton mt-3 h-5 w-1/3 rounded-md" />
      <div className="mt-10 space-y-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton h-4 w-full rounded-md" />
        ))}
      </div>
    </div>
  );
}

export default function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [job, setJob] = useState<Job | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    fetchJob(id)
      .then((j) => {
        setJob(j);
        setNotFound(false);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(load, [load]);
  // deadline edits or deletion of this job reflect instantly
  const live = useRealtime(
    useCallback(
      (event: StoreEvent) => {
        if (!event.jobId || event.jobId === id) load();
      },
      [id, load]
    )
  );

  if (loading) return <DetailSkeleton />;

  if (notFound || !job) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <EmptyState
          title="Job not found"
          message="This listing may have been removed or the link is incorrect."
          action={
            <Link href="/jobs" className="rounded-full bg-lime px-6 py-3 text-sm font-semibold text-deep">
              Browse all jobs
            </Link>
          }
        />
      </div>
    );
  }

  const status = getJobStatus(job);
  const days = daysUntil(job.deadline);
  const closed = status === "expired";
  const external = !!job.source;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <Link href="/jobs" className="text-sm font-medium text-forest hover:underline">
          ← All jobs
        </Link>
        <LiveIndicator connected={live} />
      </div>

      <header className="mt-6 rounded-3xl border border-deep/5 bg-white p-8 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge category={job.category} />
          <TypeBadge type={job.type} />
          <StatusBadge status={status} />
        </div>

        <h1 className="mt-5 text-3xl font-bold tracking-tight text-deep sm:text-4xl">
          {job.title}
        </h1>
        <p className="mt-2 text-lg font-medium text-deep/70">{job.company}</p>
        {external && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-salt/60 px-3 py-1 text-xs font-medium text-sea">
            Aggregated listing — original posting hosted on {job.source!.name}
          </p>
        )}

        <dl className="mt-6 grid gap-4 border-t border-deep/5 pt-6 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="font-light text-deep/50">Location</dt>
            <dd className="mt-1 font-medium text-deep">{job.location}</dd>
          </div>
          <div>
            <dt className="font-light text-deep/50">Salary</dt>
            <dd className="mt-1 font-medium text-deep">{job.salary ?? "Negotiable"}</dd>
          </div>
          <div>
            <dt className="font-light text-deep/50">Vacancies</dt>
            <dd className="mt-1 font-medium text-deep">{job.vacancies}</dd>
          </div>
          <div>
            <dt className="font-light text-deep/50">Deadline</dt>
            <dd className="mt-1 font-medium">
              <DeadlineChip deadline={job.deadline} />
            </dd>
          </div>
        </dl>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          {closed ? (
            <span className="rounded-full bg-stone/40 px-8 py-3.5 text-base font-semibold text-deep/50">
              Applications closed
            </span>
          ) : (
            <a
              href={job.applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-lime px-8 py-3.5 text-base font-semibold text-deep transition-transform hover:scale-105"
            >
              {external ? `View & apply on ${job.source!.name} →` : "Apply now →"}
            </a>
          )}
          {!closed && days <= 7 && (
            <span className="text-sm font-medium text-canyon">
              {days <= 0 ? "Closing today!" : `Only ${days} ${days === 1 ? "day" : "days"} left to apply`}
            </span>
          )}
        </div>
      </header>

      <section className="mt-8 rounded-3xl border border-deep/5 bg-white p-8 shadow-sm">
        <h2 className="text-xl font-semibold text-deep">
          {external ? "Summary" : "About the role"}
        </h2>
        <p className="mt-4 whitespace-pre-line font-light leading-relaxed text-deep/80">
          {job.description}
        </p>
        {external && (
          <p className="mt-4 text-sm font-light text-deep/50">
            This is a short summary only. Read the full description and apply on{" "}
            <a href={job.source!.url} target="_blank" rel="noopener noreferrer" className="font-medium text-sea hover:underline">
              {job.source!.name} ↗
            </a>
            .
          </p>
        )}

        {job.responsibilities.length > 0 && (
          <>
            <h2 className="mt-8 text-xl font-semibold text-deep">Responsibilities</h2>
            <ul className="mt-4 space-y-2.5">
              {job.responsibilities.map((item) => (
                <li key={item} className="flex gap-3 font-light text-deep/80">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-lime" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </>
        )}

        {job.requirements.length > 0 && (
          <>
            <h2 className="mt-8 text-xl font-semibold text-deep">Requirements</h2>
            <ul className="mt-4 space-y-2.5">
              {job.requirements.map((item) => (
                <li key={item} className="flex gap-3 font-light text-deep/80">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-forest" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </>
        )}

        {job.tags.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-2 border-t border-deep/5 pt-6">
            {job.tags.map((tag) => (
              <span key={tag} className="rounded-full bg-dirt/60 px-3 py-1 text-xs font-medium text-soil">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
