
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const inputPath = path.join(root, "data", "jobs.json");
const outputPath = path.join(root, "data", "jobs-import.sql");

// Read existing job data
const raw = JSON.parse(await readFile(inputPath, "utf8"));
const jobs = Array.isArray(raw) ? raw : raw.jobs;

if (!Array.isArray(jobs) || jobs.length === 0) {
  throw new Error("No jobs found to migrate.");
}

// Validate essential fields before importing
for (const job of jobs) {
  if (
    !job.id ||
    !job.title ||
    !job.company ||
    !job.category ||
    !job.type ||
    !job.postedAt ||
    !job.updatedAt
  ) {
    throw new Error(`Job has missing required fields: ${job.id}`);
  }
}

// Map TypeScript fields to PostgreSQL columns
const records = jobs.map((job) => ({
  id: job.id,
  title: job.title,
  company: job.company,
  location: job.location,
  category: job.category,
  job_type: job.type,
  salary: job.salary ?? null,
  description: job.description,
  responsibilities: job.responsibilities ?? [],
  requirements: job.requirements ?? [],
  tags: job.tags ?? [],
  apply_url: job.applyUrl,
  vacancies: job.vacancies ?? 1,
  featured: job.featured ?? false,
  posted_at: job.postedAt,
  deadline: job.deadline ?? null,
  updated_at: job.updatedAt,
  origin: job.source ? "aggregated" : "manual",
  source: job.source ?? null,
}));

// Base64 safely carries JSON text into PostgreSQL.
// It is encoding, not encryption.
const encoded = Buffer.from(
  JSON.stringify(records),
  "utf8"
).toString("base64");

const sql = `
BEGIN;

INSERT INTO public.jobs (
  id, title, company, location, category, job_type,
  salary, description, responsibilities, requirements,
  tags, apply_url, vacancies, featured, posted_at,
  deadline, updated_at, origin, source, review_status
)
SELECT
  id, title, company, location, category, job_type,
  salary, description,
  COALESCE(responsibilities, ARRAY[]::text[]),
  COALESCE(requirements, ARRAY[]::text[]),
  COALESCE(tags, ARRAY[]::text[]),
  apply_url, vacancies, featured, posted_at,
  deadline, updated_at, origin, source, 'pending'
FROM jsonb_to_recordset(
  convert_from(
    decode('${encoded}', 'base64'),
    'UTF8'
  )::jsonb
) AS imported (
  id UUID,
  title TEXT,
  company TEXT,
  location TEXT,
  category TEXT,
  job_type TEXT,
  salary TEXT,
  description TEXT,
  responsibilities TEXT[],
  requirements TEXT[],
  tags TEXT[],
  apply_url TEXT,
  vacancies INTEGER,
  featured BOOLEAN,
  posted_at TIMESTAMPTZ,
  deadline TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  origin TEXT,
  source JSONB
)
ON CONFLICT (id) DO NOTHING;

COMMIT;

SELECT id, title, review_status
FROM public.jobs
ORDER BY posted_at DESC;
`;

await writeFile(outputPath, sql, "utf8");

console.log(`Prepared ${records.length} jobs for migration.`);
console.log(`SQL file: ${outputPath}`);
console.log("All imported jobs will be pending review.");
