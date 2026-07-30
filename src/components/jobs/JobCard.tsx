import Link from "next/link";
import type { Job } from "@/lib/types";
import { getJobStatus } from "@/lib/types";
import { isExternal, jobHref } from "@/lib/links";
import { CategoryBadge, StatusBadge, TypeBadge } from "@/components/ui/Badge";
import { DeadlineChip } from "./DeadlineChip";

export function JobCard({ job }: { job: Job }) {
  const status = getJobStatus(job);
  const external = isExternal(job);

  const className =
    "rise-in group relative flex flex-col overflow-hidden rounded-2xl border border-deep/5 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg";

  const content = (
    <>
      {/* lime accent line per brand card guideline */}
      <span className="absolute inset-y-0 left-0 w-1 bg-lime opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />

      <div className="flex items-start justify-between gap-3">
        <CategoryBadge category={job.category} />
        {status !== "active" && <StatusBadge status={status} />}
      </div>

      <h3 className="mt-4 text-lg font-semibold leading-snug text-deep transition-colors group-hover:text-forest">
        {job.title}
      </h3>

      <p className="mt-1 text-sm font-medium text-deep/70">{job.company}</p>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-deep/60">
        <span className="inline-flex items-center gap-1.5">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          {job.location}
        </span>
        {job.salary && (
          <span className="inline-flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M9 9.5h6M9 13h6M12 6v12" />
            </svg>
            {job.salary}
          </span>
        )}
        {external && (
          <span className="inline-flex items-center gap-1 rounded-full bg-salt/60 px-2 py-0.5 font-medium text-sea">
            via {job.source!.name} ↗
          </span>
        )}
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-deep/5 pt-4 mt-5">
        <DeadlineChip deadline={job.deadline} />
        <TypeBadge type={job.type} />
      </div>
    </>
  );

  // aggregated listings open the original posting on the source site
  if (external) {
    return (
      <a href={jobHref(job)} target="_blank" rel="noopener noreferrer" className={className}>
        {content}
      </a>
    );
  }
  return (
    <Link href={jobHref(job)} className={className}>
      {content}
    </Link>
  );
}
