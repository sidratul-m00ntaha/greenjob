export const JOB_CATEGORIES = [
  "Renewable Energy",
  "Climate & Carbon",
  "Sustainable Agriculture",
  "Green Building",
  "Environmental Policy",
  "Conservation & Biodiversity",
  "Circular Economy",
  "Clean Transport",
  "ESG & Green Finance",
  "Water & Sanitation",
] as const;

export type JobCategory = (typeof JOB_CATEGORIES)[number];

export const JOB_TYPES = [
  "Full-time",
  "Part-time",
  "Contract",
  "Internship",
  "Volunteer",
] as const;

export type JobType = (typeof JOB_TYPES)[number];

/** Where an aggregated job came from. Absent on manually posted jobs. */
export interface JobSourceRef {
  id: string; // adapter id, e.g. "reliefweb"
  name: string; // display name, e.g. "ReliefWeb"
  url: string; // original posting URL on the source site
  externalId: string; // stable id at the source, used for dedup
}

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  category: JobCategory;
  type: JobType;
  salary?: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  tags: string[];
  applyUrl: string;
  vacancies: number;
  featured: boolean;
  postedAt: string; // ISO datetime
  deadline: string; // ISO datetime
  updatedAt: string; // ISO datetime
  source?: JobSourceRef;
}

/** Normalized job produced by an aggregation source adapter. */
export interface AggregatedJob {
  sourceId: string;
  sourceName: string;
  externalId: string;
  title: string;
  company: string;
  location: string;
  category: JobCategory;
  type: JobType;
  salary?: string;
  excerpt: string; // short plain-text summary; full description stays on the source site
  url: string; // original posting URL
  tags: string[];
  postedAt: string;
  deadline: string;
}

export interface SyncInfo {
  at: string;
  added: number;
  updated: number;
  removed: number;
  errors: { source: string; message: string }[];
}

export type JobStatus = "new" | "active" | "expiring" | "expired";

/** Payload for creating a job — server assigns id/postedAt/updatedAt. */
export type JobInput = Omit<Job, "id" | "postedAt" | "updatedAt">;

export interface JobsQuery {
  q?: string;
  location?: string;
  category?: string;
  status?: JobStatus | "all";
  featured?: boolean;
  sort?: "newest" | "deadline";
  page?: number;
  limit?: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface Stats {
  totalJobs: number;
  activeJobs: number;
  newThisWeek: number;
  expiringSoon: number;
  companies: number;
  categories: { name: string; count: number }[];
}

/** Event pushed over the SSE stream when the job store changes. */
export interface StoreEvent {
  type: "created" | "updated" | "deleted" | "synced" | "connected";
  jobId?: string;
  at: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const EXPIRING_WINDOW_DAYS = 7;
export const NEW_WINDOW_DAYS = 3;

/** Derive a job's lifecycle status from its dates. */
export function getJobStatus(job: Job, now: Date = new Date()): JobStatus {
  const deadline = new Date(job.deadline).getTime();
  const posted = new Date(job.postedAt).getTime();
  const t = now.getTime();
  if (deadline < t) return "expired";
  if (deadline - t <= EXPIRING_WINDOW_DAYS * DAY_MS) return "expiring";
  if (t - posted <= NEW_WINDOW_DAYS * DAY_MS) return "new";
  return "active";
}

export function daysUntil(iso: string, now: Date = new Date()): number {
  return Math.ceil((new Date(iso).getTime() - now.getTime()) / DAY_MS);
}
