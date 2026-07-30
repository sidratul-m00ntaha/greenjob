import { EventEmitter } from "events";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type {
  AggregatedJob,
  Job,
  JobInput,
  JobsQuery,
  Paginated,
  Stats,
  StoreEvent,
  SyncInfo,
} from "./types";
import { getJobStatus } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "jobs.json");

interface DataFile {
  jobs: Job[];
  /** "sourceId:externalId" keys of aggregated jobs an admin deleted — never re-added by sync. */
  suppressed: string[];
  lastSync: SyncInfo | null;
}

/**
 * File-backed job store with an in-process event bus.
 * Kept on globalThis so Next.js dev-mode HMR and separate route bundles
 * share one instance (one cache, one emitter — SSE clients and mutating
 * routes must see the same bus).
 */
interface StoreState {
  data: DataFile | null;
  bus: EventEmitter;
  writeLock: Promise<void>;
}

const globalStore = globalThis as unknown as { __greenjobStore?: StoreState };

function state(): StoreState {
  if (!globalStore.__greenjobStore) {
    const bus = new EventEmitter();
    bus.setMaxListeners(0); // one listener per connected SSE client
    globalStore.__greenjobStore = { data: null, bus, writeLock: Promise.resolve() };
  }
  return globalStore.__greenjobStore;
}

function sourceKey(job: Job): string | null {
  return job.source ? `${job.source.id}:${job.source.externalId}` : null;
}

async function load(): Promise<DataFile> {
  const s = state();
  if (s.data) return s.data;
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw) as DataFile | Job[];
    // migrate legacy format (plain array of jobs)
    s.data = Array.isArray(parsed)
      ? { jobs: parsed, suppressed: [], lastSync: null }
      : { jobs: parsed.jobs ?? [], suppressed: parsed.suppressed ?? [], lastSync: parsed.lastSync ?? null };
  } catch {
    // fresh install: start empty — the aggregation scheduler populates it
    s.data = { jobs: [], suppressed: [], lastSync: null };
    await persist(s.data);
  }
  return s.data;
}

async function persist(data: DataFile): Promise<void> {
  const s = state();
  // serialize writes so concurrent mutations can't interleave file output
  s.writeLock = s.writeLock.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), "utf-8");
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
  const { jobs: all } = await load();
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
  const { jobs } = await load();
  return jobs.find((j) => j.id === id);
}

export async function createJob(input: JobInput): Promise<Job> {
  const data = await load();
  const now = new Date().toISOString();
  const job: Job = { ...input, id: randomUUID(), postedAt: now, updatedAt: now };
  data.jobs.unshift(job);
  await persist(data);
  emit({ type: "created", jobId: job.id });
  return job;
}

export async function updateJob(
  id: string,
  patch: Partial<JobInput>
): Promise<Job | undefined> {
  const data = await load();
  const index = data.jobs.findIndex((j) => j.id === id);
  if (index === -1) return undefined;
  data.jobs[index] = { ...data.jobs[index], ...patch, id, updatedAt: new Date().toISOString() };
  await persist(data);
  emit({ type: "updated", jobId: id });
  return data.jobs[index];
}

export async function deleteJob(id: string): Promise<boolean> {
  const data = await load();
  const index = data.jobs.findIndex((j) => j.id === id);
  if (index === -1) return false;
  const key = sourceKey(data.jobs[index]);
  if (key && !data.suppressed.includes(key)) {
    // remember the deletion so the next sync doesn't re-add this listing
    data.suppressed.push(key);
  }
  data.jobs.splice(index, 1);
  await persist(data);
  emit({ type: "deleted", jobId: id });
  return true;
}

/**
 * Reconcile aggregated jobs from all sources in one pass:
 * upsert by source key, skip admin-suppressed listings, drop expired
 * external jobs, and broadcast a single SSE event if anything changed.
 * Manually posted jobs are never touched.
 */
export async function applyExternalSync(
  incoming: AggregatedJob[],
  errors: SyncInfo["errors"]
): Promise<SyncInfo> {
  const data = await load();
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const suppressed = new Set(data.suppressed);
  let added = 0;
  let updated = 0;

  const existingByKey = new Map<string, Job>();
  for (const job of data.jobs) {
    const key = sourceKey(job);
    if (key) existingByKey.set(key, job);
  }

  const seen = new Set<string>();
  for (const ext of incoming) {
    const key = `${ext.sourceId}:${ext.externalId}`;
    if (seen.has(key) || suppressed.has(key)) continue;
    seen.add(key);
    if (new Date(ext.deadline).getTime() < now) continue; // already expired

    const fields = {
      title: ext.title,
      company: ext.company,
      location: ext.location,
      category: ext.category,
      type: ext.type,
      salary: ext.salary,
      description: ext.excerpt,
      applyUrl: ext.url,
      tags: ext.tags,
      deadline: new Date(ext.deadline).toISOString(),
      source: { id: ext.sourceId, name: ext.sourceName, url: ext.url, externalId: ext.externalId },
    };

    const existing = existingByKey.get(key);
    if (existing) {
      const changed =
        existing.title !== fields.title ||
        existing.deadline !== fields.deadline ||
        existing.location !== fields.location ||
        existing.salary !== fields.salary ||
        existing.description !== fields.description ||
        existing.applyUrl !== fields.applyUrl;
      if (changed) {
        Object.assign(existing, fields, { updatedAt: nowIso });
        updated++;
      }
    } else {
      data.jobs.push({
        ...fields,
        id: randomUUID(),
        responsibilities: [],
        requirements: [],
        vacancies: 1,
        featured: false,
        postedAt: ext.postedAt,
        updatedAt: nowIso,
      });
      added++;
    }
  }

  // prune aggregated jobs whose deadline has passed (manual jobs stay)
  const before = data.jobs.length;
  data.jobs = data.jobs.filter(
    (job) => !job.source || new Date(job.deadline).getTime() >= now
  );
  const removed = before - data.jobs.length;

  const summary: SyncInfo = { at: nowIso, added, updated, removed, errors };
  data.lastSync = summary;
  await persist(data);
  if (added + updated + removed > 0) emit({ type: "synced" });
  return summary;
}

export async function getSyncInfo(): Promise<SyncInfo | null> {
  return (await load()).lastSync;
}

export async function getStats(): Promise<Stats> {
  const { jobs } = await load();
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
