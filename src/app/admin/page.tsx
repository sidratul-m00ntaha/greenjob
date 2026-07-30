"use client";

import { useCallback, useEffect, useState } from "react";
import { createJob, deleteJob, fetchJobs, fetchSession, logout, updateJob } from "@/lib/api";
import type { Job, JobInput, SyncInfo } from "@/lib/types";
import { getJobStatus } from "@/lib/types";
import { useRealtime } from "@/hooks/useRealtime";
import { isAggregated } from "@/lib/links";
import { CategoryBadge, StatusBadge } from "@/components/ui/Badge";
import { TableSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/EmptyState";
import { LiveIndicator } from "@/components/ui/LiveIndicator";
import { JobForm } from "@/components/admin/JobForm";
import { LoginCard } from "@/components/admin/LoginCard";

type ModalState = { mode: "create" } | { mode: "edit"; job: Job } | null;
type AuthState = "checking" | "anonymous" | "admin";

export default function AdminPage() {
  const [auth, setAuth] = useState<AuthState>("checking");
  const [authConfigured, setAuthConfigured] = useState(true);

  useEffect(() => {
    fetchSession()
      .then((s) => {
        setAuthConfigured(s.configured);
        setAuth(s.authenticated ? "admin" : "anonymous");
      })
      .catch(() => setAuth("anonymous"));
  }, []);

  if (auth === "checking") {
    return (
      <div className="mx-auto max-w-md px-4 py-20 sm:px-6">
        <div className="skeleton h-64 w-full rounded-3xl" />
      </div>
    );
  }

  if (auth === "anonymous") {
    return <LoginCard configured={authConfigured} onSuccess={() => setAuth("admin")} />;
  }

  return <AdminDashboard onSignOut={() => setAuth("anonymous")} />;
}

function AdminDashboard({ onSignOut }: { onSignOut: () => void }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<ModalState>(null);
  const [deleting, setDeleting] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncInfo, setSyncInfo] = useState<SyncInfo | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // admin sees everything, including expired listings
  const load = useCallback(() => {
    fetchJobs({ status: "all", sort: "newest", limit: 50 })
      .then((result) => setJobs(result.items))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"))
      .finally(() => setLoading(false));
    fetch("/api/aggregate", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setSyncInfo(d.lastSync))
      .catch(() => {});
  }, []);

  async function handleRefreshSources() {
    setRefreshing(true);
    setError(null);
    try {
      const response = await fetch("/api/aggregate", { method: "POST" });
      const summary = (await response.json()) as SyncInfo;
      setSyncInfo(summary);
      if (summary.errors?.length) {
        setError(
          "Some sources failed: " + summary.errors.map((e) => `${e.source} (${e.message})`).join(", ")
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Refresh failed");
    }
    setRefreshing(false);
  }

  useEffect(load, [load]);
  const live = useRealtime(load);

  async function handleCreate(input: JobInput) {
    await createJob(input);
    setModal(null); // table refreshes via the SSE event
  }

  async function handleEdit(id: string, input: JobInput) {
    await updateJob(id, input);
    setModal(null);
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteJob(deleting.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete");
    }
    setDeleting(null);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-deep sm:text-4xl">
            Manage jobs
          </h1>
          <p className="mt-2 font-light text-deep/60">
            Add, edit, or remove listings — changes reach every visitor instantly.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <LiveIndicator connected={live} />
          <button
            type="button"
            onClick={handleRefreshSources}
            disabled={refreshing}
            className="rounded-full border border-deep/15 px-6 py-2.5 text-sm font-semibold text-deep/80 transition-colors hover:border-forest hover:text-forest disabled:opacity-60"
          >
            {refreshing ? "Refreshing…" : "⟳ Refresh sources"}
          </button>
          <button
            type="button"
            onClick={() => setModal({ mode: "create" })}
            className="rounded-full bg-lime px-6 py-2.5 text-sm font-semibold text-deep transition-transform hover:scale-105"
          >
            + Add job
          </button>
          <button
            type="button"
            onClick={() => logout().finally(onSignOut)}
            className="rounded-full border border-deep/10 px-5 py-2.5 text-sm font-medium text-deep/60 transition-colors hover:border-canyon/40 hover:text-canyon"
          >
            Sign out
          </button>
        </div>
      </div>

      {syncInfo && (
        <p className="mt-4 text-xs font-light text-deep/50">
          Last source sync:{" "}
          {new Date(syncInfo.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}{" "}
          — {syncInfo.added} added, {syncInfo.updated} updated, {syncInfo.removed} expired removed.
          Sources refresh automatically every few hours.
        </p>
      )}

      {error && (
        <p className="mt-6 rounded-xl bg-canyon/10 px-4 py-3 text-sm font-medium text-canyon">
          {error}
        </p>
      )}

      <div className="mt-8">
        {loading ? (
          <TableSkeleton rows={8} />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="No jobs yet"
            message="Publish your first green job and it will appear across the site immediately."
            action={
              <button
                type="button"
                onClick={() => setModal({ mode: "create" })}
                className="rounded-full bg-lime px-6 py-3 text-sm font-semibold text-deep"
              >
                + Add job
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-deep/5 bg-white shadow-sm">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-deep/5 text-xs uppercase tracking-wide text-deep/50">
                  <th className="px-6 py-4 font-semibold">Position</th>
                  <th className="px-6 py-4 font-semibold">Source</th>
                  <th className="px-6 py-4 font-semibold">Category</th>
                  <th className="px-6 py-4 font-semibold">Deadline</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                  <th className="px-6 py-4 font-semibold">Featured</th>
                  <th className="px-6 py-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id} className="border-b border-deep/5 last:border-0 hover:bg-plant/15">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-deep">{job.title}</p>
                      <p className="mt-0.5 text-xs font-light text-deep/60">
                        {job.company} · {job.location}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      {job.source ? (
                        <a
                          href={job.source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium hover:underline ${
                            isAggregated(job) ? "bg-salt/60 text-sea" : "bg-sand/40 text-soil"
                          }`}
                          title={isAggregated(job) ? "Aggregated automatically" : "Manually added link"}
                        >
                          {job.source.name} ↗
                        </a>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-plant px-2.5 py-1 text-xs font-medium text-forest">
                          Manual
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4"><CategoryBadge category={job.category} /></td>
                    <td className="px-6 py-4 text-deep/70">
                      {new Date(job.deadline).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                    </td>
                    <td className="px-6 py-4"><StatusBadge status={getJobStatus(job)} /></td>
                    <td className="px-6 py-4">
                      {job.featured ? (
                        <span className="text-xs font-semibold text-forest">★ Featured</span>
                      ) : (
                        <span className="text-xs text-deep/40">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-end gap-2">
                        {/* aggregated jobs are managed by their source; edits would be overwritten on the next sync */}
                        {!isAggregated(job) && (
                          <button
                            type="button"
                            onClick={() => setModal({ mode: "edit", job })}
                            className="rounded-full border border-deep/10 px-4 py-1.5 text-xs font-medium text-deep/70 hover:border-sea hover:text-sea"
                          >
                            Edit
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleting(job)}
                          className="rounded-full border border-deep/10 px-4 py-1.5 text-xs font-medium text-deep/70 hover:border-canyon hover:text-canyon"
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
      </div>

      {/* Create / edit modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-deep/50 p-4 backdrop-blur-sm sm:p-8">
          <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-xl sm:p-8">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-deep">
                {modal.mode === "create" ? "Add a new job" : "Edit job"}
              </h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-deep/60 hover:bg-plant/40"
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <JobForm
              initial={modal.mode === "edit" ? modal.job : undefined}
              onSubmit={(input) =>
                modal.mode === "create" ? handleCreate(input) : handleEdit(modal.job.id, input)
              }
              onCancel={() => setModal(null)}
            />
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-deep/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl">
            <h2 className="text-xl font-semibold text-deep">Delete this job?</h2>
            <p className="mt-3 text-sm font-light text-deep/70">
              <span className="font-semibold">{deleting.title}</span> at{" "}
              {deleting.company} will be removed for all visitors immediately.
              {isAggregated(deleting)
                ? ` This aggregated listing will also be blocked from re-appearing in future ${deleting.source!.name} syncs.`
                : " This cannot be undone."}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                className="rounded-full border border-deep/10 px-6 py-2.5 text-sm font-medium text-deep/70 hover:border-deep/30"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="rounded-full bg-canyon px-6 py-2.5 text-sm font-semibold text-white transition-transform hover:scale-105"
              >
                Delete job
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
