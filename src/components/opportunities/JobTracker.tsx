
"use client";

import Link from "next/link";
import { useState } from "react";

// Application statuses stored in Supabase.
export type ApplicationStatus =
  | "to_apply"
  | "applied"
  | "interview"
  | "offer"
  | "rejected"
  | "withdrawn";

export type TrackerTab = "saved" | ApplicationStatus;

// Saved jobs supplied by the server page.
export type SavedJobItem = {
  id: string;
  title: string;
  company: string;
  location: string;
  deadline: string | null;
  url: string;
  external: boolean;
  available: boolean;
};

// Tracked applications supplied by the server page.
export type TrackedApplication = {
  id: string;
  jobTitle: string;
  company: string;
  jobUrl: string;
  status: ApplicationStatus;
  deadline: string | null;
  notes: string | null;
};

// Existing server actions will be passed from page.tsx.
type FormAction = (formData: FormData) => Promise<void>;

type JobTrackerProps = {
  savedJobs: SavedJobItem[];
  applications: TrackedApplication[];
  initialTab?: TrackerTab;
  onRemoveSaved: FormAction;
  onTrackSaved: FormAction;
  onUpdateStatus: FormAction;
  onDeleteApplication: FormAction;
};

const tabs: { key: TrackerTab; label: string }[] = [
  { key: "saved", label: "Saved" },
  { key: "to_apply", label: "To Apply" },
  { key: "applied", label: "Applied" },
  { key: "interview", label: "Interview" },
  { key: "offer", label: "Offers" },
  { key: "rejected", label: "Rejected" },
  { key: "withdrawn", label: "Withdrawn" },
];

const applicationStatuses = tabs.filter(
  (tab) => tab.key !== "saved"
);

function statusLabel(status: string): string {
  return (
    tabs.find((tab) => tab.key === status)?.label ??
    status
  );
}

function validUrl(value: string): boolean {
  try {
    const url = new URL(value);

    return (
      (url.protocol === "https:" ||
        url.protocol === "http:") &&
      Boolean(url.hostname)
    );
  } catch {
    return false;
  }
}

function formatDeadline(value: string | null): string {
  if (!value) return "No deadline";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "No deadline";
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function deadlineNotice(value: string | null): string {
  if (!value) return "No deadline specified";

  const deadline = Date.parse(value);

  if (!Number.isFinite(deadline)) {
    return "No deadline specified";
  }

  const days = Math.ceil(
    (deadline - Date.now()) / 86400000
  );

  if (days < 0) return "Deadline passed";
  if (days === 0) return "Closes today";
  if (days === 1) return "1 day left";

  return `${days} days left`;
}

export function JobTracker({
  savedJobs,
  applications,
  initialTab = "saved",
  onRemoveSaved,
  onTrackSaved,
  onUpdateStatus,
  onDeleteApplication,
}: JobTrackerProps) {
  // Changing tabs now updates local state only.
  const [activeTab, setActiveTab] =
    useState<TrackerTab>(initialTab);

  const visibleApplications = applications.filter(
    (application) => application.status === activeTab
  );

  return (
    <section className="mt-7 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">

      {/* Tracker heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-deep">
          My Job Tracker
        </h2>

        <span className="text-xs text-deep/50">
          {applications.length} tracked{" "}
          {applications.length === 1
            ? "application"
            : "applications"}
        </span>
      </div>

      {/* Instant client-side tabs */}
      <div
        className="mt-5 flex flex-wrap gap-2"
        aria-label="Filter applications by status"
      >
        {tabs.map((tab) => {
          const selected = activeTab === tab.key;

          const count =
            tab.key === "saved"
              ? savedJobs.length
              : applications.filter(
                  (application) =>
                    application.status === tab.key
                ).length;

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              aria-pressed={selected}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                selected
                  ? "bg-deep text-white"
                  : "border border-deep/10 bg-white text-deep/70 hover:border-forest hover:text-forest"
              }`}
            >
              {tab.label}

              {count > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] ${
                    selected
                      ? "bg-white/20 text-white"
                      : "bg-gray-100 text-deep/70"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Saved jobs */}
      {activeTab === "saved" && (
        <div className="mt-5 space-y-3">

          {savedJobs.length === 0 && (
            <div className="rounded-xl bg-gray-50 px-5 py-9 text-center">
              <p className="text-sm font-semibold text-deep">
                No saved jobs yet
              </p>

              <p className="mt-1 text-xs text-deep/60">
                Bookmark opportunities to keep them here.
              </p>

              <Link
                href="/jobs"
                className="mt-4 inline-block text-sm font-semibold text-forest hover:underline"
              >
                Explore Jobs →
              </Link>
            </div>
          )}

          {savedJobs.map((job) => (
            <article
              key={job.id}
              className="rounded-xl border border-gray-200 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-deep">
                    {job.title}
                  </h3>

                  <p className="mt-1 text-xs text-deep/60">
                    {job.company}
                    {job.location && ` · ${job.location}`}
                  </p>

                  {job.available && (
                    <p className="mt-2 text-xs text-deep/60">
                      {formatDeadline(job.deadline)}
                      {" · "}
                      {deadlineNotice(job.deadline)}
                    </p>
                  )}
                </div>

                {!job.available && (
                  <span className="rounded-full bg-gray-100 px-3 py-1 text-xs text-deep/60">
                    Unavailable
                  </span>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">

                {/* Open original job */}
                {job.available && job.external && validUrl(job.url) && (
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-deep/15 px-4 py-2 text-xs font-semibold text-deep hover:border-forest"
                  >
                    Open Job ↗
                  </a>
                )}

                {job.available && !job.external && (
                  <Link
                    href={`/jobs/${job.id}`}
                    className="rounded-full border border-deep/15 px-4 py-2 text-xs font-semibold text-deep hover:border-forest"
                  >
                    View Job
                  </Link>
                )}

                {/* Add to application tracker */}
                {job.available && (
                  <form action={onTrackSaved}>
                    <input
                      type="hidden"
                      name="jobId"
                      value={job.id}
                    />

                    <button
                      type="submit"
                      className="rounded-full bg-lime px-4 py-2 text-xs font-semibold text-deep hover:brightness-95"
                    >
                      Track Application
                    </button>
                  </form>
                )}

                {/* Remove saved bookmark */}
                <form action={onRemoveSaved}>
                  <input
                    type="hidden"
                    name="jobId"
                    value={job.id}
                  />

                  <button
                    type="submit"
                    className="rounded-full px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    Remove
                  </button>
                </form>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Applications grouped by status */}
      {activeTab !== "saved" && (
        <div className="mt-5 space-y-3">

          {visibleApplications.length === 0 && (
            <div className="rounded-xl bg-gray-50 px-5 py-9 text-center">
              <p className="text-sm font-semibold text-deep">
                No applications in {statusLabel(activeTab)}
              </p>

              <p className="mt-1 text-xs text-deep/60">
                Track a saved job or add an external application.
              </p>
            </div>
          )}

          {visibleApplications.map((application) => (
            <article
              key={application.id}
              className="rounded-xl border border-gray-200 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-deep">
                    {application.jobTitle}
                  </h3>

                  <p className="mt-1 text-xs text-deep/60">
                    {application.company}
                  </p>

                  <p className="mt-2 text-xs text-deep/60">
                    {formatDeadline(application.deadline)}
                    {" · "}
                    {deadlineNotice(application.deadline)}
                  </p>

                  {application.notes && (
                    <p className="mt-2 whitespace-pre-wrap break-words text-xs text-deep/65">
                      {application.notes}
                    </p>
                  )}
                </div>

                <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-800">
                  {statusLabel(application.status)}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">

                {/* External application link */}
                {validUrl(application.jobUrl) && (
                  <a
                    href={application.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-deep/15 px-4 py-2 text-xs font-semibold text-deep hover:border-forest"
                  >
                    Open Job ↗
                  </a>
                )}

                {/* Update application status */}
                <form
                  action={onUpdateStatus}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input
                    type="hidden"
                    name="applicationId"
                    value={application.id}
                  />

                  <label
                    htmlFor={`application-status-${application.id}`}
                    className="sr-only"
                  >
                    Application status
                  </label>

                  <select
                    id={`application-status-${application.id}`}
                    name="status"
                    defaultValue={application.status}
                    className="h-9 rounded-lg border border-deep/15 bg-white px-3 text-xs text-deep"
                  >
                    {applicationStatuses.map((status) => (
                      <option
                        key={status.key}
                        value={status.key}
                      >
                        {status.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-deep hover:brightness-95"
                  >
                    Update
                  </button>
                </form>

                {/* Delete application */}
                <form action={onDeleteApplication}>
                  <input
                    type="hidden"
                    name="applicationId"
                    value={application.id}
                  />

                  <button
                    type="submit"
                    className="text-xs font-semibold text-red-600 hover:underline"
                  >
                    Delete
                  </button>
                </form>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
