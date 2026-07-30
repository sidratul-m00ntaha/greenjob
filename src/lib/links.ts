import type { Job } from "./types";

/** id used when an admin manually posts a link to a job on another site */
export const MANUAL_LINK_SOURCE_ID = "manual-link";

/** External jobs (aggregated or manually linked) open the original posting. */
export function isExternal(job: Job): boolean {
  return !!job.source;
}

/** True only for jobs managed by an aggregation source (admin can't edit those). */
export function isAggregated(job: Job): boolean {
  return !!job.source && job.source.id !== MANUAL_LINK_SOURCE_ID;
}

export function jobHref(job: Job): string {
  return job.source ? job.source.url : `/jobs/${job.id}`;
}
