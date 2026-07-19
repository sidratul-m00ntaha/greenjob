import { EventEmitter } from "events";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type { Job, JobInput, JobsQuery, Paginated, Stats, StoreEvent } from "./types";
import { getJobStatus } from "./types";
import { buildSeedJobs } from "./seed";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "jobs.json");

/**
 * File-backed job store with an in-process event bus.
 * Kept on globalThis so Next.js dev-mode HMR and separate route bundles
 * share one instance (one cache, one emitter — SSE clients and mutating
 * routes must see the same bus).
 */
interface StoreState {
  jobs: Job[] | null;
  bus: EventEmitter;
  writeLock: Promise<void>;
}

const globalStore = globalThis as unknown as { __greenjobStore?: StoreState };

function state(): StoreState {
  if (!globalStore.__greenjobStore) {
    const bus = new EventEmitter();
    bus.setMaxListeners(0); // one listener per connected SSE client
    globalStore.__greenjobStore = { jobs: null, bus, writeLock: Promise.resolve() };
  }
  return globalStore.__greenjobStore;
}

async function load(): Promise<Job[]> {
  const s = state();
  if (s.jobs) return s.jobs;
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    s.jobs = JSON.parse(raw) as Job[];
  } catch {
    s.jobs = buildSeedJobs();
    await persist(s.jobs);
  }
  return s.jobs;
}

async function persist(jobs: Job[]): Promise<void> {
  const s = state();
  // serialize writes so concurrent mutations can't interleave file output
  s.writeLock = s.writeLock.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(jobs, null, 2), "utf-8");
  });
  return s.writeLock;
}

function emit(event: Omit<StoreEvent, "at">): void {
  state().bus.emit("change", { ...event, at: new Date().toISOString() } satisfies StoreEvent);
}

export function subscribe(listener: (event: StoreEvent) => void): () => void {
  const bus = state().bus;
  bus.on("change", listener);
  return () => bus.off("change", listener);
}

export async function listJobs(query: JobsQuery = {}): Promise<Paginated<Job>> {
  const all = await load();
  const now = new Date();
  const q = query.q?.trim().toLowerCase();
  const loc = query.location?.trim().toLowerCase();

  let jobs = all.filter((job) => {
    if (q) {
      const haystack = [job.title, job.company, job.category, ...job.tags]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    if (loc && !job.location.toLowerCase().includes(loc)) return false;
    if (query.category && job.category !== query.category) return false;
    if (query.featured !== undefined && job.featured !== query.featured) return false;
    const status = getJobStatus(job, now);
    if (query.status && query.status !== "all") {
      if (query.status !== status) return false;
    } else if (status === "expired") {
      // expired jobs are hidden unless explicitly requested
      return false;
    }
    return true;
  });

  jobs = jobs.sort((a, b) =>
    query.sort === "deadline"
      ? new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
      : new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime()
  );

  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(50, Math.max(1, query.limit ?? 9));
  const start = (page - 1) * limit;
  const items = jobs.slice(start, start + limit);

  return { items, total: jobs.length, page, limit, hasMore: start + limit < jobs.length };
}

export async function getJob(id: string): Promise<Job | undefined> {
  const jobs = await load();
  return jobs.find((j) => j.id === id);
}

export async function createJob(input: JobInput): Promise<Job> {
  const jobs = await load();
  const now = new Date().toISOString();
  const job: Job = { ...input, id: randomUUID(), postedAt: now, updatedAt: now };
  jobs.unshift(job);
  await persist(jobs);
  emit({ type: "created", jobId: job.id });
  return job;
}

export async function updateJob(
  id: string,
  patch: Partial<JobInput>
): Promise<Job | undefined> {
  const jobs = await load();
  const index = jobs.findIndex((j) => j.id === id);
  if (index === -1) return undefined;
  jobs[index] = { ...jobs[index], ...patch, id, updatedAt: new Date().toISOString() };
  await persist(jobs);
  emit({ type: "updated", jobId: id });
  return jobs[index];
}

export async function deleteJob(id: string): Promise<boolean> {
  const jobs = await load();
  const index = jobs.findIndex((j) => j.id === id);
  if (index === -1) return false;
  jobs.splice(index, 1);
  await persist(jobs);
  emit({ type: "deleted", jobId: id });
  return true;
}

export async function getStats(): Promise<Stats> {
  const jobs = await load();
  const now = new Date();
  const live = jobs.filter((j) => getJobStatus(j, now) !== "expired");
  const weekAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

  const byCategory = new Map<string, number>();
  for (const job of live) {
    byCategory.set(job.category, (byCategory.get(job.category) ?? 0) + 1);
  }

  return {
    totalJobs: jobs.length,
    activeJobs: live.length,
    newThisWeek: live.filter((j) => new Date(j.postedAt).getTime() >= weekAgo).length,
    expiringSoon: live.filter((j) => getJobStatus(j, now) === "expiring").length,
    companies: new Set(live.map((j) => j.company)).size,
    categories: [...byCategory.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
  };
}
