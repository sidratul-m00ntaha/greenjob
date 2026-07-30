import type { AggregatedJob } from "../../types";
import type { JobSource } from "../types";
import { daysFromIso, inferJobType, isGreenRelated, pickCategory, stripMarkup, toExcerpt } from "../normalize";

/**
 * Remote OK — official public API (https://remoteok.com/api). Its terms
 * (returned in the API's own `legal` field) permit use provided each listing
 * links back to its Remote OK URL and Remote OK is named as the source —
 * both of which this app does. Filtered to green/sustainability roles.
 */

interface RemoteOkItem {
  id?: string;
  position?: string;
  company?: string;
  description?: string;
  tags?: string[];
  location?: string;
  date?: string;
  url?: string;
  salary_min?: number;
  salary_max?: number;
}

export const remoteOkSource: JobSource = {
  id: "remoteok",
  name: "Remote OK",
  compliance: "Official public API; permitted with attribution and a link back to the Remote OK listing.",

  async fetchJobs(): Promise<AggregatedJob[]> {
    const response = await fetch("https://remoteok.com/api", {
      headers: { "User-Agent": "greenjob-board (green jobs aggregator)" },
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`Remote OK API responded with ${response.status}`);
    }

    const json = (await response.json()) as RemoteOkItem[];

    // first element is the API's legal notice, not a job
    return json.flatMap((item) => {
      if (!item.id || !item.position || !item.url) return [];

      // green signal must appear in the position/company/tags, not just the
      // description, where mentions are usually incidental boilerplate
      const strong = [item.position, item.company ?? "", ...(item.tags ?? [])].join(" ");
      const description = item.description ?? "";
      if (!isGreenRelated(strong)) return [];

      const posted = item.date ?? new Date().toISOString();
      const location = stripMarkup(item.location ?? "").replace(/,\s*$/, "");
      const salary =
        item.salary_min && item.salary_max
          ? `$${item.salary_min.toLocaleString()} – $${item.salary_max.toLocaleString()} / year`
          : undefined;

      const job: AggregatedJob = {
        sourceId: "remoteok",
        sourceName: "Remote OK",
        externalId: String(item.id),
        title: stripMarkup(item.position),
        company: stripMarkup(item.company ?? "Unknown company"),
        location: location ? `Remote · ${location}` : "Remote",
        category: pickCategory(`${strong} ${description.slice(0, 1500)}`),
        type: inferJobType(strong),
        salary,
        excerpt: toExcerpt(description),
        url: item.url,
        tags: (item.tags ?? []).slice(0, 3),
        postedAt: posted,
        // Remote OK does not publish deadlines; assume 30 days from posting
        deadline: daysFromIso(posted, 30),
      };
      return [job];
    });
  },
};
