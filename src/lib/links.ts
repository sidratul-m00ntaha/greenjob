import type { Job } from "./types";

/** Aggregated jobs link out to the original posting; manual jobs open locally. */
export function isExternal(job: Job): boolean {
  return !!job.source;
}

export function jobHref(job: Job): string {
  return job.source ? job.source.url : `/jobs/${job.id}`;
}
