
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { Job } from "@/lib/types";
import { getJobStatus } from "@/lib/types";
import { isExternal, jobHref } from "@/lib/links";
import { createClient } from "@/lib/supabase/client";

import {
  CategoryBadge,
  StatusBadge,
  TypeBadge,
} from "@/components/ui/Badge";

import { DeadlineChip } from "./DeadlineChip";

export function JobCard({ job }: { job: Job }) {
  const router = useRouter();

  const status = getJobStatus(job);
  const external = isExternal(job);

  const [saved, setSaved] = useState(false);
  const [checking, setChecking] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  // Check whether this job is already saved.
  useEffect(() => {
    let active = true;

    async function checkSavedJob() {
      setChecking(true);
      setSaveError("");

      try {
        const supabase = createClient();

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active) return;

        if (!user) {
          setSaved(false);
          return;
        }

        const { data, error } = await supabase
          .from("saved_jobs")
          .select("job_id")
          .eq("user_id", user.id)
          .eq("job_id", job.id)
          .maybeSingle();

        if (error) {
          throw error;
        }

        if (active) {
          setSaved(Boolean(data));
        }
      } catch {
        if (active) {
          setSaveError(
            "Unable to check saved status."
          );
        }
      } finally {
        if (active) {
          setChecking(false);
        }
      }
    }

    void checkSavedJob();

    return () => {
      active = false;
    };
  }, [job.id]);

  // Save or remove a job from Supabase.
  async function handleSaveJob() {
    if (checking || saving) return;

    setSaving(true);
    setSaveError("");

    try {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      // Guests must sign in to save jobs.
      if (!user) {
        const next =
          window.location.pathname +
          window.location.search;

        router.push(
          `/login?next=${encodeURIComponent(next)}`
        );

        return;
      }

      // Remove an existing bookmark.
      if (saved) {
        const { error } = await supabase
          .from("saved_jobs")
          .delete()
          .eq("user_id", user.id)
          .eq("job_id", job.id);

        if (error) {
          throw error;
        }

        setSaved(false);
        return;
      }

      // Save the selected job.
      const { error } = await supabase
        .from("saved_jobs")
        .insert({
          user_id: user.id,
          job_id: job.id,
        });

      if (error) {
        if (error.code === "23505") {
          setSaved(true);
          return;
        }

        throw error;
      }

      setSaved(true);
    } catch {
      setSaveError(
        "Unable to update saved jobs. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  const cardClassName =
    "rise-in group relative flex flex-col overflow-hidden rounded-2xl border border-deep/5 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg";

  const linkClassName =
    "flex min-w-0 flex-1 flex-col rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest";

  let bookmarkLabel = `Save ${job.title}`;

  if (saved) {
    bookmarkLabel =
      `Remove ${job.title} from saved jobs`;
  }

  if (checking) {
    bookmarkLabel = "Checking saved job status";
  }

  return (
    <article className={cardClassName}>

      {/* Clicking the card opens GreenPath job details. */}
      <Link
        href={jobHref(job)}
        className={linkClassName}
      >
        {/* GreenPath accent line */}
        <span
          className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-lime opacity-0 transition-opacity group-hover:opacity-100"
          aria-hidden="true"
        />

        {/* Category and status */}
        <div className="flex flex-wrap items-start gap-2 pr-12">
          <CategoryBadge category={job.category} />

          {status !== "active" && (
            <StatusBadge status={status} />
          )}
        </div>

        {/* Job title */}
        <h3 className="mt-4 text-lg font-semibold leading-snug text-deep transition-colors group-hover:text-forest">
          {job.title}
        </h3>

        {/* Company */}
        <p className="mt-1 text-sm font-medium text-deep/70">
          {job.company}
        </p>

        {/* Job details */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-deep/60">

          {/* Location */}
          <span className="inline-flex items-center gap-1.5">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>

            {job.location}
          </span>

          {/* Salary */}
          {job.salary && (
            <span className="inline-flex items-center gap-1.5">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M9 9.5h6M9 13h6M12 6v12" />
              </svg>

              {job.salary}
            </span>
          )}

          {/* External listing source */}
          {external && job.source && (
            <span className="inline-flex items-center rounded-full bg-salt/60 px-2 py-0.5 font-medium text-sea">
              via {job.source.name}
            </span>
          )}
        </div>

        {/* Deadline and employment type */}
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-deep/5 pt-4">
          <DeadlineChip deadline={job.deadline} />

          <TypeBadge type={job.type} />
        </div>
      </Link>

      {/* Independent Save Job button */}
      <button
        type="button"
        onClick={() => void handleSaveJob()}
        disabled={checking || saving}
        aria-label={bookmarkLabel}
        aria-pressed={saved}
        title={bookmarkLabel}
        className={`absolute right-5 top-5 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:cursor-wait disabled:opacity-50 ${
          saved
            ? "border-green-200 bg-green-50 text-green-700"
            : "border-deep/10 bg-white text-deep/60 hover:border-green-300 hover:bg-green-50 hover:text-forest"
        }`}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill={saved ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={saving ? "animate-pulse" : ""}
        >
          <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
        </svg>
      </button>

      {/* Save error feedback */}
      {saveError && (
        <p
          role="alert"
          className="mt-3 text-xs font-medium text-red-600"
        >
          {saveError}
        </p>
      )}
    </article>
  );
}
