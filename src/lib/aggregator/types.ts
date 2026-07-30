import type { AggregatedJob } from "../types";

/**
 * A pluggable job source. To add a new portal, implement this interface
 * in src/lib/aggregator/sources/ and register it in src/lib/aggregator/index.ts.
 *
 * Rules for adapters:
 * - Only use official APIs or RSS feeds the source permits programmatic access to.
 * - Return a short plain-text excerpt, never the full description — users are
 *   redirected to the original posting on the source site.
 * - `externalId` must be stable across fetches (used for dedup/upsert).
 */
export interface JobSource {
  id: string;
  name: string;
  /** Human-readable note on why this source is permitted (API/RSS/license). */
  compliance: string;
  /** Return false to skip this source (e.g. required credentials not configured). */
  enabled?(): boolean;
  fetchJobs(): Promise<AggregatedJob[]>;
}
