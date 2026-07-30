import type { Job, JobInput, JobsQuery, Paginated, Stats } from "./types";

/** Client-side fetch helpers for the GreenJob REST API. */

function buildQueryString(query: JobsQuery): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.location) params.set("location", query.location);
  if (query.category) params.set("category", query.category);
  if (query.status) params.set("status", query.status);
  if (query.featured !== undefined) params.set("featured", String(query.featured));
  if (query.sort) params.set("sort", query.sort);
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));
  const s = params.toString();
  return s ? `?${s}` : "";
}

async function handle<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export async function fetchJobs(query: JobsQuery = {}): Promise<Paginated<Job>> {
  return handle(await fetch(`/api/jobs${buildQueryString(query)}`, { cache: "no-store" }));
}

export async function fetchJob(id: string): Promise<Job> {
  return handle(await fetch(`/api/jobs/${id}`, { cache: "no-store" }));
}

export async function fetchStats(): Promise<Stats> {
  return handle(await fetch("/api/stats", { cache: "no-store" }));
}

export async function createJob(input: JobInput): Promise<Job> {
  return handle(
    await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    })
  );
}

export async function updateJob(id: string, patch: Partial<JobInput>): Promise<Job> {
  return handle(
    await fetch(`/api/jobs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    })
  );
}

export async function deleteJob(id: string): Promise<void> {
  await handle(await fetch(`/api/jobs/${id}`, { method: "DELETE" }));
}

export async function fetchSession(): Promise<{ authenticated: boolean; configured: boolean }> {
  return handle(await fetch("/api/auth/session", { cache: "no-store" }));
}

export async function login(password: string): Promise<void> {
  await handle(
    await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    })
  );
}

export async function logout(): Promise<void> {
  await handle(await fetch("/api/auth/logout", { method: "POST" }));
}
