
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

/**
 * GreenPath supports employment, research,
 * funding, events and other opportunities.
 */
export const JOB_TYPES = [
  "Full-time",
  "Part-time",
  "Contract",
  "Internship",
  "Volunteer",
  "Fellowship",
  "Conference",
  "Competition",
  "Grant",
  "Research",
] as const;

export type JobType = (typeof JOB_TYPES)[number];

/** Where an aggregated opportunity came from. */
export interface JobSourceRef {
  id: string;
  name: string;
  url: string;
  externalId: string;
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
  postedAt: string;
  deadline: string;
  updatedAt: string;
  source?: JobSourceRef;
}

/** Normalized opportunity from an aggregation source. */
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
  excerpt: string;
  url: string;
  tags: string[];
  postedAt: string;
  deadline: string;
}

export interface SyncInfo {
  at: string;
  added: number;
  updated: number;
  removed: number;
  errors: {
    source: string;
    message: string;
  }[];
}

export type JobStatus =
  | "new"
  | "active"
  | "expiring"
  | "expired";

/**
 * Payload for creating an opportunity.
 * The server assigns id, postedAt and updatedAt.
 */
export type JobInput = Omit<
  Job,
  "id" | "postedAt" | "updatedAt"
>;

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
  categories: {
    name: string;
    count: number;
  }[];
}

/** Event pushed when the opportunity store changes. */
export interface StoreEvent {
  type:
    | "created"
    | "updated"
    | "deleted"
    | "synced"
    | "connected";
  jobId?: string;
  at: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export const EXPIRING_WINDOW_DAYS = 7;
export const NEW_WINDOW_DAYS = 3;

/** Derive an opportunity's status from its dates. */
export function getJobStatus(
  job: Job,
  now: Date = new Date()
): JobStatus {
  const deadline = new Date(job.deadline).getTime();
  const posted = new Date(job.postedAt).getTime();
  const t = now.getTime();

  if (deadline < t) {
    return "expired";
  }

  if (deadline - t <= EXPIRING_WINDOW_DAYS * DAY_MS) {
    return "expiring";
  }

  if (t - posted <= NEW_WINDOW_DAYS * DAY_MS) {
    return "new";
  }

  return "active";
}

export function daysUntil(
  iso: string,
  now: Date = new Date()
): number {
  return Math.ceil(
    (new Date(iso).getTime() - now.getTime()) / DAY_MS
  );
}
