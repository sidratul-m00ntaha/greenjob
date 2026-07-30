import type { AggregatedJob } from "../../types";
import type { JobSource } from "../types";
import { daysFromIso, inferJobType, pickCategory, toExcerpt } from "../normalize";

/**
 * Greenhouse Job Board API — official public API that companies expose
 * intentionally for embedding their openings (developers.greenhouse.io).
 *
 * Configure GREENHOUSE_BOARDS with comma-separated board tokens of green
 * companies you have verified, e.g. GREENHOUSE_BOARDS="acme-solar,ocean-co".
 * All jobs from a configured board are included (an accountant at a solar
 * company is still a green-economy job), so only add companies whose work
 * is genuinely sustainability-focused. Disabled until configured.
 */

interface GreenhouseJob {
  id: number;
  title: string;
  absolute_url: string;
  updated_at?: string;
  location?: { name?: string };
  content?: string;
}

function boards(): string[] {
  return (process.env.GREENHOUSE_BOARDS ?? "")
    .split(",")
    .map((token) => token.trim())
    .filter(Boolean);
}

export const greenhouseSource: JobSource = {
  id: "greenhouse",
  name: "Greenhouse",
  compliance:
    "Official public Job Board API (developers.greenhouse.io) that companies expose for embedding. Requires admin-verified board tokens (GREENHOUSE_BOARDS env var).",

  enabled() {
    return boards().length > 0;
  },

  async fetchJobs(): Promise<AggregatedJob[]> {
    const jobs: AggregatedJob[] = [];

    for (const token of boards()) {
      const [metaRes, jobsRes] = await Promise.all([
        fetch(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}`, {
          signal: AbortSignal.timeout(20000),
          cache: "no-store",
        }),
        fetch(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true`, {
          signal: AbortSignal.timeout(20000),
          cache: "no-store",
        }),
      ]);
      if (!jobsRes.ok) {
        throw new Error(`Greenhouse board "${token}" responded with ${jobsRes.status}`);
      }

      const meta = metaRes.ok ? ((await metaRes.json()) as { name?: string }) : {};
      const company = meta.name ?? token;
      const json = (await jobsRes.json()) as { jobs?: GreenhouseJob[] };

      for (const job of json.jobs ?? []) {
        if (!job.title || !job.absolute_url) continue;
        const posted = job.updated_at ?? new Date().toISOString();
        jobs.push({
          sourceId: "greenhouse",
          sourceName: company,
          externalId: `${token}/${job.id}`,
          title: job.title,
          company,
          location: job.location?.name ?? "Not specified",
          category: pickCategory(`${job.title} ${(job.content ?? "").slice(0, 1500)}`),
          type: inferJobType(job.title),
          excerpt: toExcerpt(job.content ?? ""),
          url: job.absolute_url,
          tags: [],
          postedAt: posted,
          // Greenhouse boards don't publish deadlines; assume 30 days
          deadline: daysFromIso(posted, 30),
        });
      }
    }

    return jobs;
  },
};
