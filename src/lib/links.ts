
import type { Job } from "./types";

/**
 * Identifier used when an administrator manually
 * adds a job hosted on another website.
 */
export const MANUAL_LINK_SOURCE_ID = "manual-link";

/**
 * True when a job originates from an external website.
 */
export function isExternal(job: Job): boolean {
  return Boolean(job.source);
}

/**
 * True only for jobs managed by an aggregation source.
 * Administrators cannot directly edit these listings.
 */
export function isAggregated(job: Job): boolean {
  return (
    Boolean(job.source) &&
    job.source?.id !== MANUAL_LINK_SOURCE_ID
  );
}

/**
 * Open the GreenPath job details page.
 *
 * Browsing job details does not count towards
 * the five-job guest application allowance.
 */
export function jobHref(job: Pick<Job, "id">): string {
  return `/jobs/${encodeURIComponent(job.id)}`;
}

/**
 * Open an employer's application website through
 * GreenPath's protected application route.
 *
 * Guests can access five different job application
 * links before registration is required.
 *
 * Registered users have unlimited access.
 */
export function applyHref(job: Pick<Job, "id">): string {
  return `/api/apply/${encodeURIComponent(job.id)}`;
}
