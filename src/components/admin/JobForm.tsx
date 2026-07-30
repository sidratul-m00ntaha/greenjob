"use client";

import { useState } from "react";
import type { Job, JobInput } from "@/lib/types";
import { JOB_CATEGORIES, JOB_TYPES } from "@/lib/types";
import { MANUAL_LINK_SOURCE_ID } from "@/lib/links";

interface JobFormProps {
  initial?: Job;
  onSubmit: (input: JobInput) => Promise<void>;
  onCancel: () => void;
}

function toDateInputValue(iso?: string): string {
  if (!iso) return "";
  return new Date(iso).toISOString().slice(0, 10);
}

const inputClass =
  "w-full rounded-xl border border-deep/10 bg-white px-3 py-2.5 text-sm text-deep placeholder:text-deep/40 focus:border-lime focus:outline-none focus:ring-2 focus:ring-lime/30";

/** Create/edit form used in the admin modal. Multi-line fields are one item per line. */
export function JobForm({ initial, onSubmit, onCancel }: JobFormProps) {
  const [form, setForm] = useState({
    title: initial?.title ?? "",
    company: initial?.company ?? "",
    location: initial?.location ?? "",
    category: initial?.category ?? JOB_CATEGORIES[0],
    type: initial?.type ?? JOB_TYPES[0],
    salary: initial?.salary ?? "",
    description: initial?.description ?? "",
    responsibilities: initial?.responsibilities.join("\n") ?? "",
    requirements: initial?.requirements.join("\n") ?? "",
    tags: initial?.tags.join(", ") ?? "",
    applyUrl: initial?.applyUrl ?? "",
    vacancies: initial?.vacancies ?? 1,
    featured: initial?.featured ?? false,
    deadline: toDateInputValue(initial?.deadline),
    sourceName: initial?.source?.name ?? "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const splitLines = (s: string) =>
    s.split("\n").map((line) => line.trim()).filter(Boolean);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        title: form.title,
        company: form.company,
        location: form.location,
        category: form.category,
        type: form.type,
        salary: form.salary || undefined,
        description: form.description,
        responsibilities: splitLines(form.responsibilities),
        requirements: splitLines(form.requirements),
        tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
        applyUrl: form.applyUrl,
        vacancies: form.vacancies,
        featured: form.featured,
        // end-of-day local time so "deadline today" still counts as open
        deadline: new Date(`${form.deadline}T23:59:59`).toISOString(),
        source: form.sourceName.trim()
          ? {
              id: MANUAL_LINK_SOURCE_ID,
              name: form.sourceName.trim(),
              url: form.applyUrl,
              externalId: form.applyUrl,
            }
          : undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save job");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <p className="rounded-xl bg-canyon/10 px-4 py-3 text-sm font-medium text-canyon">
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">Job title *</span>
          <input required value={form.title} onChange={(e) => set("title", e.target.value)} className={inputClass} placeholder="e.g. Solar Project Engineer" />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">Company *</span>
          <input required value={form.company} onChange={(e) => set("company", e.target.value)} className={inputClass} />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">Location *</span>
          <input required value={form.location} onChange={(e) => set("location", e.target.value)} className={inputClass} placeholder="e.g. Dhaka, Bangladesh" />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">Category *</span>
          <select value={form.category} onChange={(e) => set("category", e.target.value as (typeof JOB_CATEGORIES)[number])} className={inputClass}>
            {JOB_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">Job type *</span>
          <select value={form.type} onChange={(e) => set("type", e.target.value as (typeof JOB_TYPES)[number])} className={inputClass}>
            {JOB_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">Salary</span>
          <input value={form.salary} onChange={(e) => set("salary", e.target.value)} className={inputClass} placeholder="e.g. ৳50,000 – ৳70,000 / month" />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">Deadline *</span>
          <input required type="date" value={form.deadline} onChange={(e) => set("deadline", e.target.value)} className={inputClass} />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">Vacancies</span>
          <input type="number" min={1} value={form.vacancies} onChange={(e) => set("vacancies", Math.max(1, Number(e.target.value)))} className={inputClass} />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">Apply URL *</span>
          <input required type="url" value={form.applyUrl} onChange={(e) => set("applyUrl", e.target.value)} className={inputClass} placeholder="https://…" />
        </label>

        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
            Hosted on another website? (optional)
          </span>
          <input
            value={form.sourceName}
            onChange={(e) => set("sourceName", e.target.value)}
            className={inputClass}
            placeholder='Source website name, e.g. "BDJobs" — leave empty for a locally hosted posting'
          />
          <span className="mt-1.5 block text-xs font-light text-deep/50">
            If set, clicking the job sends visitors straight to the Apply URL on
            that site (shown as “via {form.sourceName.trim() || "…"}”). Use your
            own short summary in the description — don&apos;t paste theirs.
          </span>
        </label>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">Description *</span>
        <textarea required rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} className={inputClass} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">Responsibilities (one per line)</span>
          <textarea rows={4} value={form.responsibilities} onChange={(e) => set("responsibilities", e.target.value)} className={inputClass} />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">Requirements (one per line)</span>
          <textarea rows={4} value={form.requirements} onChange={(e) => set("requirements", e.target.value)} className={inputClass} />
        </label>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">Tags (comma-separated)</span>
        <input value={form.tags} onChange={(e) => set("tags", e.target.value)} className={inputClass} placeholder="Solar, PV Design, Remote" />
      </label>

      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={form.featured}
          onChange={(e) => set("featured", e.target.checked)}
          className="h-4 w-4 rounded border-deep/20 accent-forest"
        />
        <span className="text-sm font-medium text-deep">Feature this job on the home page</span>
      </label>

      <div className="flex justify-end gap-3 border-t border-deep/5 pt-5">
        <button type="button" onClick={onCancel} className="rounded-full border border-deep/10 px-6 py-2.5 text-sm font-medium text-deep/70 hover:border-deep/30">
          Cancel
        </button>
        <button type="submit" disabled={submitting} className="rounded-full bg-lime px-6 py-2.5 text-sm font-semibold text-deep transition-transform hover:scale-105 disabled:opacity-60">
          {submitting ? "Saving…" : initial ? "Save changes" : "Publish job"}
        </button>
      </div>
    </form>
  );
}
