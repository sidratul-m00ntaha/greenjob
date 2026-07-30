import type { AggregatedJob } from "../../types";
import type { JobSource } from "../types";
import { daysFromIso, inferJobType, isGreenRelated, pickCategory, toExcerpt } from "../normalize";

/**
 * ReliefWeb (UN OCHA) — official public API, the richest permitted source of
 * Bangladesh NGO/humanitarian green jobs. Content may be reused with
 * attribution, which we provide by linking every listing to its ReliefWeb page.
 *
 * The v2 API requires a REGISTERED appname (free): request one via
 * https://apidoc.reliefweb.int/ and set RELIEFWEB_APPNAME in the environment.
 * Until then this source is skipped (enabled() returns false).
 */

interface ReliefWebItem {
  id: string;
  fields: {
    title?: string;
    url?: string;
    body?: string;
    date?: { created?: string; closing?: string };
    source?: { name?: string }[];
    city?: { name?: string }[];
    theme?: { name?: string }[];
    type?: { name?: string }[];
    career_categories?: { name?: string }[];
  };
}

export const reliefWebSource: JobSource = {
  id: "reliefweb",
  name: "ReliefWeb",
  compliance:
    "Official public API (apidoc.reliefweb.int); reuse permitted with attribution and link-back. Requires a free registered appname (RELIEFWEB_APPNAME env var).",

  enabled() {
    return !!process.env.RELIEFWEB_APPNAME;
  },

  async fetchJobs(): Promise<AggregatedJob[]> {
    const appname = encodeURIComponent(process.env.RELIEFWEB_APPNAME ?? "");
    const response = await fetch(`https://api.reliefweb.int/v2/jobs?appname=${appname}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        limit: 100,
        filter: { field: "country", value: "Bangladesh" },
        fields: {
          include: [
            "title",
            "url",
            "body",
            "date.created",
            "date.closing",
            "source.name",
            "city.name",
            "theme.name",
            "type.name",
            "career_categories.name",
          ],
        },
        sort: ["date.created:desc"],
      }),
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`ReliefWeb API responded with ${response.status}`);
    }

    const json = (await response.json()) as { data?: ReliefWebItem[] };

    return (json.data ?? []).flatMap((item) => {
      const f = item.fields;
      if (!f.title || !f.url) return [];

      const themes = (f.theme ?? []).map((t) => t.name ?? "");
      const careers = (f.career_categories ?? []).map((c) => c.name ?? "");
      const haystack = [f.title, ...themes, ...careers, (f.body ?? "").slice(0, 600)].join(" ");
      if (!isGreenRelated(haystack)) return [];

      const created = f.date?.created ?? new Date().toISOString();
      const job: AggregatedJob = {
        sourceId: "reliefweb",
        sourceName: "ReliefWeb",
        externalId: String(item.id),
        title: f.title,
        company: f.source?.[0]?.name ?? "Humanitarian organization",
        location: f.city?.[0]?.name ? `${f.city[0].name}, Bangladesh` : "Bangladesh",
        category: pickCategory(haystack),
        type: inferJobType([f.title, ...(f.type ?? []).map((t) => t.name ?? "")].join(" ")),
        excerpt: toExcerpt(f.body ?? ""),
        url: f.url,
        tags: [...themes, ...careers].filter(Boolean).slice(0, 3),
        postedAt: created,
        deadline: f.date?.closing ?? daysFromIso(created, 30),
      };
      return [job];
    });
  },
};
