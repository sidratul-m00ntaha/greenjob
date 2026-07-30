import type { JobCategory, JobType } from "../types";

/**
 * Shared normalization helpers for source adapters: green-relevance
 * filtering, category mapping, job-type inference, and excerpt building.
 */

const CATEGORY_KEYWORDS: [JobCategory, string[]][] = [
  ["Water & Sanitation", ["wash", "water", "sanitation", "hygiene", "drinking water"]],
  ["Renewable Energy", ["solar", "wind energy", "renewable", "biogas", "clean energy", "energy access", "off-grid", "hydropower", "mini-grid"]],
  ["Sustainable Agriculture", ["agricultur", "agro", "farming", "food security", "nutrition", "livestock", "fisheries", "aquaculture", "irrigation", "crop"]],
  ["Conservation & Biodiversity", ["conservation", "biodiversity", "forest", "wildlife", "ecosystem", "mangrove", "wetland", "marine protect"]],
  ["Circular Economy", ["recycl", "waste management", "circular economy", "e-waste", "plastic"]],
  ["Clean Transport", ["electric vehicle", "e-mobility", "ev charging", "clean transport"]],
  ["ESG & Green Finance", ["esg", "green finance", "climate finance", "sustainable finance", "impact invest", "green bond", "carbon market"]],
  ["Green Building", ["green building", "leed", "edge certif", "energy efficien", "sustainable construction"]],
  ["Environmental Policy", ["environmental policy", "environmental governance", "environmental law", "climate policy", "advocacy"]],
  ["Climate & Carbon", ["climate", "carbon", "emission", "ghg", "adaptation", "mitigation", "resilience", "disaster risk", "drr"]],
];

const EXTRA_GREEN_KEYWORDS = [
  "environment",
  "sustainab",
  "natural resource",
  "green job",
  "ecolog",
];

/** True if the text signals a green/sustainability-related role. */
export function isGreenRelated(text: string): boolean {
  const t = text.toLowerCase();
  if (EXTRA_GREEN_KEYWORDS.some((k) => t.includes(k))) return true;
  return CATEGORY_KEYWORDS.some(([, keywords]) => keywords.some((k) => t.includes(k)));
}

/**
 * Number of distinct green keywords found. Used when the only signal is a
 * long description: a single incidental mention shouldn't qualify a job,
 * several distinct ones should.
 */
export function countGreenKeywordHits(text: string): number {
  const t = text.toLowerCase();
  const all = [...EXTRA_GREEN_KEYWORDS, ...CATEGORY_KEYWORDS.flatMap(([, k]) => k)];
  return new Set(all.filter((k) => t.includes(k))).size;
}

/** Best-effort mapping of source text onto one of our fixed categories. */
export function pickCategory(text: string): JobCategory {
  const t = text.toLowerCase();
  let best: JobCategory = "Climate & Carbon";
  let bestHits = 0;
  for (const [category, keywords] of CATEGORY_KEYWORDS) {
    const hits = keywords.filter((k) => t.includes(k)).length;
    if (hits > bestHits) {
      best = category;
      bestHits = hits;
    }
  }
  return best;
}

export function inferJobType(text: string): JobType {
  const t = text.toLowerCase();
  if (t.includes("intern")) return "Internship";
  if (t.includes("volunteer")) return "Volunteer";
  if (t.includes("consultan") || t.includes("contract") || t.includes("short-term")) return "Contract";
  if (t.includes("part-time") || t.includes("part_time")) return "Part-time";
  return "Full-time";
}

/** Strip HTML/markdown-ish markup down to readable plain text. */
export function stripMarkup(input: string): string {
  return input
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[*_#>`~]/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Short plain-text excerpt; the full description stays on the source site. */
export function toExcerpt(markup: string, maxLength = 420): string {
  const text = stripMarkup(markup);
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), maxLength - 40)) + "…";
}

export function daysFromIso(iso: string, days: number): string {
  return new Date(new Date(iso).getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}
