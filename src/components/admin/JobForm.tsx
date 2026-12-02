
"use client";

import { useState, type FormEvent } from "react";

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

  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toISOString().slice(0, 10);
}

const inputClass =
  "w-full rounded-xl border border-deep/10 bg-white px-3 py-2.5 text-sm text-deep placeholder:text-deep/40 focus:border-lime focus:outline-none focus:ring-2 focus:ring-lime/30";

/**
 * Create or edit a GreenPath opportunity.
 *
 * Supports employment, fellowships, conferences,
 * research opportunities, competitions and grants.
 *
 * Existing database field names are preserved.
 */
export function JobForm({
  initial,
  onSubmit,
  onCancel,
}: JobFormProps) {
  const [form, setForm] = useState({
    title: initial?.title ?? "",
    company: initial?.company ?? "",
    location: initial?.location ?? "",
    category: initial?.category ?? JOB_CATEGORIES[0],
    type: initial?.type ?? JOB_TYPES[0],
    salary: initial?.salary ?? "",
    description: initial?.description ?? "",
    responsibilities:
      initial?.responsibilities.join("\n") ?? "",
    requirements:
      initial?.requirements.join("\n") ?? "",
    tags: initial?.tags.join(", ") ?? "",
    applyUrl: initial?.applyUrl ?? "",
    vacancies: initial?.vacancies ?? 1,
    featured: initial?.featured ?? false,
    deadline: toDateInputValue(initial?.deadline),
    sourceName: initial?.source?.name ?? "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof typeof form>(
    key: K,
    value: (typeof form)[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function splitLines(value: string): string[] {
    return value
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (submitting) return;

    setError(null);

    if (!form.deadline) {
      setError("Please select an application deadline.");
      return;
    }

    const deadline = new Date(
      `${form.deadline}T23:59:59`
    );

    if (Number.isNaN(deadline.getTime())) {
      setError("Please enter a valid deadline.");
      return;
    }

    const applyUrl = form.applyUrl.trim();

    try {
      const url = new URL(applyUrl);

      if (
        !["http:", "https:"].includes(url.protocol) ||
        !url.hostname ||
        url.username ||
        url.password
      ) {
        throw new Error("Invalid URL");
      }
    } catch {
      setError(
        "Please enter a valid HTTPS or HTTP application URL."
      );
      return;
    }

    setSubmitting(true);

    try {
      const input: JobInput = {
        title: form.title.trim(),
        company: form.company.trim(),
        location: form.location.trim(),
        category: form.category,
        type: form.type,

        // Optional salary, funding or other benefits.
        salary: form.salary.trim() || undefined,

        description: form.description.trim(),

        responsibilities: splitLines(
          form.responsibilities
        ),

        requirements: splitLines(
          form.requirements
        ),

        tags: form.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),

        applyUrl,
        vacancies: form.vacancies,
        featured: form.featured,

        // End of the selected day in local time.
        deadline: deadline.toISOString(),

        // Optional original hosting website.
        source: form.sourceName.trim()
          ? {
              id: MANUAL_LINK_SOURCE_ID,
              name: form.sourceName.trim(),
              url: applyUrl,
              externalId: applyUrl,
            }
          : undefined,
      };

      await onSubmit(input);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Failed to save opportunity."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4"
    >
      {/* Form error */}
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-canyon/10 px-4 py-3 text-sm font-medium text-canyon"
        >
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">

        {/* Title */}
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
            Title *
          </span>

          <input
            required
            value={form.title}
            onChange={(event) =>
              set("title", event.target.value)
            }
            className={inputClass}
            placeholder="e.g. Climate Research Fellowship"
          />
        </label>

        {/* Company / Organisation */}
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
            Company / Organisation *
          </span>

          <input
            required
            value={form.company}
            onChange={(event) =>
              set("company", event.target.value)
            }
            className={inputClass}
            placeholder="e.g. Green Lead Global"
          />
        </label>

        {/* Location */}
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
            Location *
          </span>

          <input
            required
            value={form.location}
            onChange={(event) =>
              set("location", event.target.value)
            }
            className={inputClass}
            placeholder="e.g. Sydney, Australia or Online"
          />
        </label>

        {/* Category */}
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
            Category *
          </span>

          <select
            value={form.category}
            onChange={(event) =>
              set(
                "category",
                event.target.value as
                  (typeof JOB_CATEGORIES)[number]
              )
            }
            className={inputClass}
          >
            {JOB_CATEGORIES.map((category) => (
              <option
                key={category}
                value={category}
              >
                {category}
              </option>
            ))}
          </select>
        </label>

        {/* Opportunity Type */}
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
            Opportunity Type *
          </span>

          <select
            value={form.type}
            onChange={(event) =>
              set(
                "type",
                event.target.value as
                  (typeof JOB_TYPES)[number]
              )
            }
            className={inputClass}
          >
            {JOB_TYPES.map((type) => (
              <option
                key={type}
                value={type}
              >
                {type}
              </option>
            ))}
          </select>
        </label>

        {/* Salary / Perks */}
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
            Salary / Perks
          </span>

          <input
            value={form.salary}
            onChange={(event) =>
              set("salary", event.target.value)
            }
            className={inputClass}
            placeholder="e.g. $65,000/year or Fully funded"
          />

          <span className="mt-1 block text-xs text-deep/50">
            Optional. Include salary, funding, stipend
            or other benefits.
          </span>
        </label>

        {/* Deadline */}
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
            Application / Registration Deadline *
          </span>

          <input
            required
            type="date"
            value={form.deadline}
            onChange={(event) =>
              set("deadline", event.target.value)
            }
            className={inputClass}
          />
        </label>

        {/* Vacancies / Places */}
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
            Vacancies / Places
          </span>

          <input
            type="number"
            min={1}
            step={1}
            value={form.vacancies}
            onChange={(event) =>
              set(
                "vacancies",
                Math.max(
                  1,
                  Math.floor(Number(event.target.value)) || 1
                )
              )
            }
            className={inputClass}
          />
        </label>

        {/* Application URL */}
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
            Application / Registration URL *
          </span>

          <input
            required
            type="url"
            value={form.applyUrl}
            onChange={(event) =>
              set("applyUrl", event.target.value)
            }
            className={inputClass}
            placeholder="https://example.org/apply"
          />
        </label>

        {/* External source */}
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
            Hosted on Another Website? (Optional)
          </span>

          <input
            value={form.sourceName}
            onChange={(event) =>
              set("sourceName", event.target.value)
            }
            className={inputClass}
            placeholder="e.g. University website, LinkedIn or BDJobs"
          />

          <span className="mt-1.5 block text-xs leading-5 text-deep/50">
            Enter the original website name if this
            opportunity is hosted elsewhere. Visitors
            will first see its GreenPath details page,
            then use the application button to open
            the external website.
          </span>
        </label>
      </div>

      {/* Description */}
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
          Description *
        </span>

        <textarea
          required
          rows={4}
          value={form.description}
          onChange={(event) =>
            set("description", event.target.value)
          }
          className={inputClass}
          placeholder="Describe the opportunity, purpose and key details..."
        />
      </label>

      {/* Responsibilities and Requirements */}
      <div className="grid gap-4 sm:grid-cols-2">

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
            Responsibilities / Activities
          </span>

          <textarea
            rows={4}
            value={form.responsibilities}
            onChange={(event) =>
              set("responsibilities", event.target.value)
            }
            className={inputClass}
            placeholder="One item per line"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
            Requirements / Eligibility
          </span>

          <textarea
            rows={4}
            value={form.requirements}
            onChange={(event) =>
              set("requirements", event.target.value)
            }
            className={inputClass}
            placeholder="One item per line"
          />
        </label>
      </div>

      {/* Tags */}
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
          Tags (Comma-Separated)
        </span>

        <input
          value={form.tags}
          onChange={(event) =>
            set("tags", event.target.value)
          }
          className={inputClass}
          placeholder="Climate, Research, Fellowship, Remote"
        />
      </label>

      {/* Featured */}
      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={form.featured}
          onChange={(event) =>
            set("featured", event.target.checked)
          }
          className="h-4 w-4 rounded border-deep/20 accent-forest"
        />

        <span className="text-sm font-medium text-deep">
          Feature this opportunity on the home page
        </span>
      </label>

      {/* Form actions */}
      <div className="flex justify-end gap-3 border-t border-deep/5 pt-5">

        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="rounded-full border border-deep/10 px-6 py-2.5 text-sm font-medium text-deep/70 hover:border-deep/30 disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={submitting}
          className="rounded-full bg-lime px-6 py-2.5 text-sm font-semibold text-deep transition-transform hover:scale-105 disabled:opacity-60"
        >
          {submitting
            ? "Saving..."
            : initial
              ? "Save Changes"
              : "Publish Opportunity"}
        </button>
      </div>
    </form>
  );
}
