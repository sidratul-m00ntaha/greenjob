import type { AggregatedJob } from "../../types";
import type { JobSource } from "../types";
import { daysFromIso, inferJobType, isGreenRelated, pickCategory, toExcerpt } from "../normalize";

/**
 * Remotive — official public API (https://remotive.com/api/remote-jobs).
 * Usage terms require linking each listing back to its Remotive URL, which
 * is exactly what we do (`url` field). Remote roles, filtered to green topics.
 */

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  category?: string;
  job_type?: string;
  publication_date: string;
  candidate_required_location?: string;
  salary?: string;
  description?: string;
  tags?: string[];
}

const SEARCH_TERMS = ["sustainability", "climate", "renewable energy"];

export const remotiveSource: JobSource = {
  id: "remotive",
  name: "Remotive",
  compliance: "Official public API; permitted with a link back to the original Remotive listing.",

  async fetchJobs(): Promise<AggregatedJob[]> {
    const byId = new Map<number, RemotiveJob>();

    for (const term of SEARCH_TERMS) {
      const response = await fetch(
        `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(term)}&limit=50`,
        { signal: AbortSignal.timeout(20000), cache: "no-store" }
      );
      if (!response.ok) {
        throw new Error(`Remotive API responded with ${response.status}`);
      }
      const json = (await response.json()) as { jobs?: RemotiveJob[] };
      for (const job of json.jobs ?? []) byId.set(job.id, job);
    }

    return [...byId.values()].flatMap((job) => {
      // require the green signal in title/company/category/tags — search also
      // matches descriptions, where mentions are usually incidental boilerplate
      const strong = [job.title, job.company_name, job.category ?? "", ...(job.tags ?? [])].join(" ");
      if (!isGreenRelated(strong)) return [];
      const haystack = `${strong} ${(job.description ?? "").slice(0, 1500)}`;

      const aggregated: AggregatedJob = {
        sourceId: "remotive",
        sourceName: "Remotive",
        externalId: String(job.id),
        title: job.title,
        company: job.company_name,
        location: job.candidate_required_location
          ? `Remote · ${job.candidate_required_location}`
          : "Remote",
        category: pickCategory(haystack),
        type: inferJobType(job.job_type ?? ""),
        salary: job.salary?.trim() || undefined,
        excerpt: toExcerpt(job.description ?? ""),
        url: job.url,
        tags: (job.tags ?? []).slice(0, 3),
        postedAt: job.publication_date,
        // Remotive does not publish deadlines; assume 30 days from posting
        deadline: daysFromIso(job.publication_date, 30),
      };
      return [aggregated];
    });
  },
};
