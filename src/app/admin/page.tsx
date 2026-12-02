
"use client";

import { useCallback, useEffect, useState } from "react";

import {
  createJob,
  deleteJob,
  fetchJobs,
  updateJob,
} from "@/lib/api";

import { createClient } from "@/lib/supabase/client";
import type { Job, JobInput } from "@/lib/types";
import { getJobStatus } from "@/lib/types";
import { isAggregated } from "@/lib/links";
import { useRealtime } from "@/hooks/useRealtime";

import {
  CategoryBadge,
  StatusBadge,
} from "@/components/ui/Badge";

import { TableSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/EmptyState";
import { JobForm } from "@/components/admin/JobForm";
import { AdminManagement } from "@/components/admin/AdminManagement";

type ModalState =
  | { mode: "create" }
  | { mode: "edit"; job: Job }
  | null;

type PendingJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  category: string;
  description: string;
  apply_url: string;
  posted_at: string;
  deadline: string | null;
  origin: string;
};

type ReviewDecision = "approved" | "rejected";

function formatDate(value: string | null): string {
  if (!value) return "Not provided";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" ||
      url.protocol === "http:"
    );
  } catch {
    return false;
  }
}

export default function AdminPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [pendingJobs, setPendingJobs] = useState<PendingJob[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modal, setModal] = useState<ModalState>(null);
  const [deleting, setDeleting] = useState<Job | null>(null);

  const [reviewing, setReviewing] = useState<PendingJob | null>(
    null
  );
  const [reviewBusy, setReviewBusy] = useState(false);
  const [morePublished, setMorePublished] = useState(false);

  // Load approved jobs and pending review requests.
  const load = useCallback(async () => {
    setLoading(true);

    const errors: string[] = [];

    try {
      const result = await fetchJobs({
        status: "all",
        sort: "newest",
        limit: 100,
      });

      setJobs(result.items);
      setMorePublished(result.hasMore);
    } catch (caught: unknown) {
      errors.push(
        caught instanceof Error
          ? caught.message
          : "Failed to load published jobs"
      );
    }

    try {
      const supabase = createClient();

      const { data, error: pendingError } = await supabase
        .from("jobs")
        .select(
          "id, title, company, location, category, description, apply_url, posted_at, deadline, origin"
        )
        .eq("review_status", "pending")
        .order("posted_at", { ascending: false })
        .limit(100);

      if (pendingError) {
        throw pendingError;
      }

      setPendingJobs((data ?? []) as PendingJob[]);
    } catch (caught: unknown) {
      errors.push(
        caught instanceof Error
          ? `Pending reviews: ${caught.message}`
          : "Failed to load pending reviews"
      );
    }

    setError(errors.length > 0 ? errors.join(" ") : null);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Keep existing refresh notifications without a Live badge.
  useRealtime(load);

  // Create a published job through the protected API.
  async function handleCreate(input: JobInput) {
    await createJob(input);
    setModal(null);
    await load();
  }

  // Update an existing published job.
  async function handleEdit(
    id: string,
    input: JobInput
  ) {
    const existingJob = jobs.find((job) => job.id === id);
    const updatedInput = { ...input };

    // Keep imported jobs linked to their original aggregation source.
    // Sending a replacement source would be rejected by the API.
    if (existingJob && isAggregated(existingJob)) {
      delete updatedInput.source;
    }

    await updateJob(id, updatedInput);
    setModal(null);
    await load();
  }

  // Delete or unpublish a job through the protected API.
  async function handleDelete() {
    if (!deleting) return;

    try {
      await deleteJob(deleting.id);
      setDeleting(null);
      await load();
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Failed to remove job"
      );
    }
  }

  // Approve or reject a pending job.
  async function handleReview(decision: ReviewDecision) {
    if (!reviewing || reviewBusy) return;

    // Do not publish jobs without a valid future deadline.
    if (decision === "approved") {
      const deadline = reviewing.deadline;
      const deadlineTime = deadline
        ? Date.parse(deadline)
        : Number.NaN;

      if (
        !Number.isFinite(deadlineTime) ||
        deadlineTime <= Date.now()
      ) {
        setError(
          "This job needs a valid future deadline before approval."
        );
        return;
      }
    }

    setReviewBusy(true);
    setError(null);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Administrator sign-in required");
      }

      // Database RLS independently checks administrator access.
      const { data, error: reviewError } = await supabase
        .from("jobs")
        .update({
          review_status: decision,
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", reviewing.id)
        .eq("review_status", "pending")
        .select("id")
        .maybeSingle();

      if (reviewError) {
        throw reviewError;
      }

      if (!data) {
        throw new Error(
          "The listing could not be updated. Check your administrator permissions."
        );
      }

      setReviewing(null);
      await load();
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to review job"
      );
    } finally {
      setReviewBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">

      {/* Dashboard heading */}
      <header className="flex flex-wrap items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-deep sm:text-4xl">
            Admin Dashboard
          </h1>

          <p className="mt-2 text-sm text-deep/60">
            Review submissions and manage job listings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex h-12 items-center justify-center rounded-full border border-deep/15 px-6 text-sm font-semibold text-deep hover:border-forest disabled:opacity-50"
          >
            Refresh Listings
          </button>

          <button
            type="button"
            onClick={() => setModal({ mode: "create" })}
            className="inline-flex h-12 items-center justify-center rounded-full bg-lime px-6 text-sm font-semibold text-deep hover:brightness-95"
          >
            + Add Job
          </button>
        </div>
      </header>

      {/* Error feedback */}
      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Pending review section */}
      <section className="mt-10">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-semibold text-deep">
            Pending Review
          </h2>

          {!loading && (
            <span className="rounded-full bg-orange-50 px-3 py-1 text-sm font-semibold text-orange-700">
              {pendingJobs.length}
            </span>
          )}
        </div>

        {loading && <TableSkeleton rows={3} />}

        {!loading && pendingJobs.length === 0 && (
          <div className="rounded-2xl border border-deep/10 bg-white px-6 py-8 text-sm text-deep/60">
            No jobs are waiting for review.
          </div>
        )}

        {!loading && pendingJobs.length > 0 && (
          <div className="overflow-x-auto rounded-2xl border border-deep/10 bg-white shadow-sm">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead>
                <tr className="border-b border-deep/10 text-xs uppercase tracking-wide text-deep/50">
                  <th className="px-6 py-4 font-semibold">
                    Position
                  </th>
                  <th className="px-6 py-4 font-semibold">
                    Category
                  </th>
                  <th className="px-6 py-4 font-semibold">
                    Deadline
                  </th>
                  <th className="px-6 py-4 font-semibold">
                    Source
                  </th>
                  <th className="px-6 py-4 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {pendingJobs.map((job) => (
                  <tr
                    key={job.id}
                    className="border-b border-deep/5 last:border-0 hover:bg-plant/15"
                  >
                    <td className="px-6 py-4">
                      <p className="font-semibold text-deep">
                        {job.title}
                      </p>

                      <p className="mt-1 text-xs text-deep/60">
                        {job.company} · {job.location}
                      </p>
                    </td>

                    <td className="px-6 py-4 text-deep/70">
                      {job.category}
                    </td>

                    <td className="px-6 py-4 text-deep/70">
                      {formatDate(job.deadline)}
                    </td>

                    <td className="px-6 py-4">
                      <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-deep/70">
                        {job.origin === "aggregated"
                          ? "Imported"
                          : "Manual"}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setReviewing(job)}
                        className="rounded-full border border-deep/15 px-5 py-2 text-xs font-semibold text-deep hover:border-forest hover:text-forest"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Published jobs section */}
      <section className="mt-12">
        <div className="mb-5">
          <h2 className="text-2xl font-semibold text-deep">
            Published Jobs
          </h2>

          <p className="mt-1 text-sm text-deep/60">
            Approved listings currently open for applications.
          </p>
        </div>

        {loading && <TableSkeleton rows={5} />}

        {!loading && jobs.length === 0 && (
          <EmptyState
            title="No published jobs"
            message="Approved jobs will appear here. You can also add a new listing."
            action={
              <button
                type="button"
                onClick={() => setModal({ mode: "create" })}
                className="rounded-full bg-lime px-6 py-3 text-sm font-semibold text-deep"
              >
                + Add Job
              </button>
            }
          />
        )}

        {!loading && jobs.length > 0 && (
          <div className="overflow-x-auto rounded-2xl border border-deep/10 bg-white shadow-sm">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-deep/10 text-xs uppercase tracking-wide text-deep/50">
                  <th className="px-6 py-4 font-semibold">
                    Position
                  </th>
                  <th className="px-6 py-4 font-semibold">
                    Source
                  </th>
                  <th className="px-6 py-4 font-semibold">
                    Category
                  </th>
                  <th className="px-6 py-4 font-semibold">
                    Deadline
                  </th>
                  <th className="px-6 py-4 font-semibold">
                    Status
                  </th>
                  <th className="px-6 py-4 font-semibold">
                    Featured
                  </th>
                  <th className="px-6 py-4 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {jobs.map((job) => (
                  <tr
                    key={job.id}
                    className="border-b border-deep/5 last:border-0 hover:bg-plant/15"
                  >
                    <td className="px-6 py-4">
                      <p className="font-semibold text-deep">
                        {job.title}
                      </p>

                      <p className="mt-1 text-xs text-deep/60">
                        {job.company} · {job.location}
                      </p>
                    </td>

                    <td className="px-6 py-4">
                      {job.source && (
                        <a
                          href={job.source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-sea hover:underline"
                        >
                          {job.source.name} ↗
                        </a>
                      )}

                      {!job.source && (
                        <span className="text-xs text-deep/60">
                          Manual
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4">
                      <CategoryBadge category={job.category} />
                    </td>

                    <td className="px-6 py-4 text-deep/70">
                      {formatDate(job.deadline)}
                    </td>

                    <td className="px-6 py-4">
                      <StatusBadge status={getJobStatus(job)} />
                    </td>

                    <td className="px-6 py-4 text-deep/70">
                      {formatDate(job.deadline)}
                    </td>

                    <td className="px-6 py-4">
                      <StatusBadge status={getJobStatus(job)} />
                    </td>

                    <td className="px-6 py-4">
                      <span className="text-xs text-deep/70">
                        {job.featured ? "★ Featured" : "—"}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setModal({
                              mode: "edit",
                              job,
                            })
                          }
                          className="rounded-full border border-deep/10 px-4 py-2 text-xs font-medium text-deep hover:border-sea hover:text-sea"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleting(job)}
                          className="rounded-full border border-deep/10 px-4 py-2 text-xs font-medium text-deep hover:border-canyon hover:text-canyon"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {morePublished && (
          <p className="mt-3 text-xs text-deep/50">
            Showing the first 100 open published jobs.
          </p>
        )}
      </section>

      {/* Administrator access management */}
      <AdminManagement />

      {/* Review confirmation modal */}
      {reviewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-deep/60 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-title"
            className="my-auto w-full max-w-2xl rounded-3xl bg-white p-6 shadow-xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="review-title"
                  className="text-xl font-semibold text-deep"
                >
                  Review Job
                </h2>

                <p className="mt-2 text-sm font-semibold text-deep">
                  {reviewing.title}
                </p>

                <p className="mt-1 text-sm text-deep/60">
                  {reviewing.company} · {reviewing.location}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setReviewing(null)}
                disabled={reviewBusy}
                aria-label="Close review"
                className="rounded-full p-2 text-deep/60 hover:bg-gray-100"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <p>
                <span className="font-semibold">Category:</span>{" "}
                {reviewing.category}
              </p>

              <p>
                <span className="font-semibold">Deadline:</span>{" "}
                {formatDate(reviewing.deadline)}
              </p>
            </div>

            <h3 className="mt-6 text-sm font-semibold text-deep">
              Job Description
            </h3>

            <div className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-gray-50 p-4 text-sm leading-6 text-deep/75">
              {reviewing.description}
            </div>

            <div className="mt-5">
              {isHttpUrl(reviewing.apply_url) && (
                <a
                  href={reviewing.apply_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-semibold text-sea hover:underline"
                >
                  Check Original Job Posting ↗
                </a>
              )}

              {!isHttpUrl(reviewing.apply_url) && (
                <p className="text-sm text-red-700">
                  This job has an invalid application link.
                </p>
              )}
            </div>

            <p className="mt-5 rounded-xl bg-orange-50 p-3 text-xs leading-5 text-orange-800">
              Verify the employer, application link,
              description and sustainability relevance
              before approving this job.
            </p>

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setReviewing(null)}
                disabled={reviewBusy}
                className="rounded-full border border-deep/15 px-5 py-2.5 text-sm font-semibold text-deep"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleReview("rejected")}
                disabled={reviewBusy}
                className="rounded-full border border-red-200 px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                Reject
              </button>

              <button
                type="button"
                onClick={() => void handleReview("approved")}
                disabled={
                  reviewBusy ||
                  !reviewing.deadline ||
                  !Number.isFinite(Date.parse(reviewing.deadline)) ||
                  Date.parse(reviewing.deadline) <= Date.now() ||
                  !isHttpUrl(reviewing.apply_url)
                }
                className="rounded-full bg-lime px-5 py-2.5 text-sm font-semibold text-deep hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {reviewBusy ? "Saving..." : "Approve & Publish"}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Create and edit job modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-deep/50 p-4 backdrop-blur-sm sm:p-8">
          <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-xl sm:p-8">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-deep">
                {modal.mode === "create"
                  ? "Add a New Job"
                  : "Edit Job"}
              </h2>

              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Close"
                className="rounded-full p-2 text-deep/60 hover:bg-gray-100"
              >
                ✕
              </button>
            </div>

            <JobForm
              initial={
                modal.mode === "edit"
                  ? modal.job
                  : undefined
              }
              onSubmit={(input) => {
                if (modal.mode === "create") {
                  return handleCreate(input);
                }

                return handleEdit(modal.job.id, input);
              }}
              onCancel={() => setModal(null)}
            />
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-deep/50 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl">
            <h2 className="text-xl font-semibold text-deep">
              Remove This Job?
            </h2>

            <p className="mt-3 text-sm leading-6 text-deep/70">
              <span className="font-semibold">
                {deleting.title}
              </span>{" "}
              at {deleting.company} will be removed from
              public listings.
            </p>

            <p className="mt-2 text-xs text-deep/60">
              {isAggregated(deleting)
                ? "The aggregated listing will be unpublished."
                : "This manually posted job will be permanently deleted."}
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                className="rounded-full border border-deep/15 px-6 py-2.5 text-sm font-medium text-deep"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleDelete()}
                className="rounded-full bg-canyon px-6 py-2.5 text-sm font-semibold text-white hover:brightness-95"
              >
                Remove Job
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
