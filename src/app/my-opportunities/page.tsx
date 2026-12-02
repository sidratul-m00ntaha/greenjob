
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

import {
  JobTracker,
  type ApplicationStatus,
  type TrackerTab,
  type SavedJobItem,
  type TrackedApplication,
} from "@/components/opportunities/JobTracker";

export const dynamic = "force-dynamic";

type SavedRow = {
  job_id: string;
  saved_at: string;
};

type JobRow = {
  id: string;
  title: string;
  company: string;
  location: string;
  deadline: string | null;
  apply_url: string;
  source: unknown;
};

type ApplicationRow = {
  id: string;
  job_id: string | null;
  job_title: string;
  company: string;
  job_url: string;
  status: string;
  deadline: string | null;
  applied_at: string | null;
  notes: string | null;
  created_at: string;
};

type PageProps = {
  searchParams: Promise<{
    tab?: string;
    add?: string;
    notice?: string;
    error?: string;
  }>;
};

const APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  "to_apply",
  "applied",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
];

const UUID_PATTERN =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function isApplicationStatus(
  value: string
): value is ApplicationStatus {
  return (APPLICATION_STATUSES as readonly string[]).includes(
    value
  );
}

function isTrackerTab(
  value: string | undefined
): value is TrackerTab {
  return (
    value === "saved" ||
    (typeof value === "string" &&
      isApplicationStatus(value))
  );
}

function validUrl(value: string): boolean {
  try {
    const url = new URL(value);

    return (
      (url.protocol === "https:" ||
        url.protocol === "http:") &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

function closingSoon(deadline: string | null): boolean {
  if (!deadline) return false;

  const time = Date.parse(deadline);

  if (!Number.isFinite(time)) return false;

  const days = Math.ceil(
    (time - Date.now()) / 86400000
  );

  return days >= 0 && days <= 7;
}

/**
 * Check the current user before every database action.
 */
async function signedInClient() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login?next=/my-opportunities");
  }

  return { supabase, user };
}

/**
 * Remove a saved job.
 */
async function removeSavedJob(formData: FormData) {
  "use server";

  const { supabase, user } = await signedInClient();

  const jobId = field(formData, "jobId");

  if (!UUID_PATTERN.test(jobId)) {
    redirect("/my-opportunities?tab=saved&error=remove");
  }

  const { error } = await supabase
    .from("saved_jobs")
    .delete()
    .eq("user_id", user.id)
    .eq("job_id", jobId);

  if (error) {
    redirect("/my-opportunities?tab=saved&error=remove");
  }

  revalidatePath("/my-opportunities");

  redirect("/my-opportunities?tab=saved&notice=removed");
}

/**
 * Add a saved GreenPath job to the application tracker.
 */
async function trackSavedJob(formData: FormData) {
  "use server";

  const { supabase, user } = await signedInClient();

  const jobId = field(formData, "jobId");

  if (!UUID_PATTERN.test(jobId)) {
    redirect("/my-opportunities?tab=saved&error=track");
  }

  // Check that this user saved the job.
  const {
    data: saved,
    error: savedError,
  } = await supabase
    .from("saved_jobs")
    .select("job_id")
    .eq("user_id", user.id)
    .eq("job_id", jobId)
    .maybeSingle();

  if (savedError || !saved) {
    redirect("/my-opportunities?tab=saved&error=track");
  }

  // Retrieve the current approved job.
  const {
    data: job,
    error: jobError,
  } = await supabase
    .from("jobs")
    .select("id, title, company, apply_url, deadline")
    .eq("id", jobId)
    .eq("review_status", "approved")
    .maybeSingle();

  if (jobError || !job || !validUrl(job.apply_url)) {
    redirect("/my-opportunities?tab=saved&error=track");
  }

  // Avoid creating duplicate applications.
  const {
    data: existing,
    error: existingError,
  } = await supabase
    .from("job_applications")
    .select("status")
    .eq("user_id", user.id)
    .eq("job_id", jobId)
    .maybeSingle();

  if (existingError) {
    redirect("/my-opportunities?tab=saved&error=track");
  }

  if (existing) {
    const tab = isApplicationStatus(existing.status)
      ? existing.status
      : "to_apply";

    redirect(
      `/my-opportunities?tab=${tab}&notice=alreadyTracked`
    );
  }

  const { error } = await supabase
    .from("job_applications")
    .insert({
      user_id: user.id,
      job_id: job.id,
      job_title: job.title,
      company: job.company,
      job_url: job.apply_url,
      deadline: job.deadline
        ? job.deadline.slice(0, 10)
        : null,
      status: "to_apply",
    });

  if (error && error.code !== "23505") {
    redirect("/my-opportunities?tab=saved&error=track");
  }

  revalidatePath("/my-opportunities");

  redirect(
    "/my-opportunities?tab=to_apply&notice=tracked"
  );
}

/**
 * Add an application from an external website.
 */
async function addExternalApplication(formData: FormData) {
  "use server";

  const { supabase, user } = await signedInClient();

  const title = field(formData, "title");
  const company = field(formData, "company");
  const url = field(formData, "url");
  const deadline = field(formData, "deadline");
  const notes = field(formData, "notes");
  const requestedStatus =
    field(formData, "status") || "to_apply";

  if (
    !title ||
    !company ||
    !validUrl(url) ||
    !isApplicationStatus(requestedStatus) ||
    title.length > 200 ||
    company.length > 150 ||
    url.length > 2000 ||
    notes.length > 5000
  ) {
    redirect(
      "/my-opportunities?add=1&error=invalid#add-application"
    );
  }

  if (deadline) {
    const matchesFormat =
      /^\d{4}-\d{2}-\d{2}$/.test(deadline);

    const parsedDate = Date.parse(deadline);

    if (
      !matchesFormat ||
      !Number.isFinite(parsedDate) ||
      new Date(parsedDate).toISOString().slice(0, 10) !==
        deadline
    ) {
      redirect(
        "/my-opportunities?add=1&error=invalid#add-application"
      );
    }
  }

  const appliedAt =
    requestedStatus === "applied" ||
    requestedStatus === "interview" ||
    requestedStatus === "offer"
      ? new Date().toISOString().slice(0, 10)
      : null;

  const { error } = await supabase
    .from("job_applications")
    .insert({
      user_id: user.id,
      job_id: null,
      job_title: title,
      company,
      job_url: url,
      deadline: deadline || null,
      notes: notes || null,
      status: requestedStatus,
      applied_at: appliedAt,
    });

  if (error) {
    redirect(
      "/my-opportunities?add=1&error=add#add-application"
    );
  }

  revalidatePath("/my-opportunities");

  redirect(
    `/my-opportunities?tab=${requestedStatus}&notice=added`
  );
}

/**
 * Change an application's status.
 */
async function updateApplicationStatus(
  formData: FormData
) {
  "use server";

  const { supabase, user } = await signedInClient();

  const applicationId = field(
    formData,
    "applicationId"
  );

  const status = field(formData, "status");

  if (
    !UUID_PATTERN.test(applicationId) ||
    !isApplicationStatus(status)
  ) {
    redirect("/my-opportunities?error=update");
  }

  const {
    data: existing,
    error: readError,
  } = await supabase
    .from("job_applications")
    .select("applied_at")
    .eq("id", applicationId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (readError || !existing) {
    redirect("/my-opportunities?error=update");
  }

  const updates: {
    status: ApplicationStatus;
    applied_at?: string;
  } = { status };

  // Record the application date when appropriate.
  if (
    (status === "applied" ||
      status === "interview" ||
      status === "offer") &&
    !existing.applied_at
  ) {
    updates.applied_at = new Date()
      .toISOString()
      .slice(0, 10);
  }

  const {
    data,
    error,
  } = await supabase
    .from("job_applications")
    .update(updates)
    .eq("id", applicationId)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    redirect("/my-opportunities?error=update");
  }

  revalidatePath("/my-opportunities");

  redirect(
    `/my-opportunities?tab=${status}&notice=updated`
  );
}

/**
 * Delete a tracked application.
 */
async function removeApplication(formData: FormData) {
  "use server";

  const { supabase, user } = await signedInClient();

  const applicationId = field(
    formData,
    "applicationId"
  );

  if (!UUID_PATTERN.test(applicationId)) {
    redirect("/my-opportunities?error=delete");
  }

  const { error } = await supabase
    .from("job_applications")
    .delete()
    .eq("id", applicationId)
    .eq("user_id", user.id);

  if (error) {
    redirect("/my-opportunities?error=delete");
  }

  revalidatePath("/my-opportunities");

  redirect(
    "/my-opportunities?tab=to_apply&notice=deleted"
  );
}

/**
 * Main My Opportunities page.
 *
 * Database data is loaded here on the server.
 * JobTracker manages instant tab switching.
 */
export default async function MyOpportunitiesPage({
  searchParams,
}: PageProps) {
  const { supabase, user } = await signedInClient();
  const params = await searchParams;

  const initialTab: TrackerTab = isTrackerTab(params.tab)
    ? params.tab
    : "saved";

  // Load personal saved jobs and applications.
  const [
    savedResult,
    applicationsResult,
  ] = await Promise.all([
    supabase
      .from("saved_jobs")
      .select("job_id, saved_at")
      .eq("user_id", user.id)
      .order("saved_at", { ascending: false })
      .limit(200),

    supabase
      .from("job_applications")
      .select(
        "id, job_id, job_title, company, job_url, status, deadline, applied_at, notes, created_at"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const savedRows =
    (savedResult.data ?? []) as SavedRow[];

  const applicationRows =
    (applicationsResult.data ?? []) as ApplicationRow[];

  // Retrieve the jobs referenced by saved bookmarks.
  const savedIds = savedRows.map(
    (row) => row.job_id
  );

  let jobRows: JobRow[] = [];
  let jobsError = false;

  if (savedIds.length > 0) {
    const result = await supabase
      .from("jobs")
      .select(
        "id, title, company, location, deadline, apply_url, source"
      )
      .eq("review_status", "approved")
      .in("id", savedIds);

    jobRows = (result.data ?? []) as JobRow[];
    jobsError = Boolean(result.error);
  }

  const jobsById = new Map(
    jobRows.map((job) => [job.id, job])
  );

  // Convert database records into JobTracker props.
  const savedJobs: SavedJobItem[] = savedRows.map(
    (row) => {
      const job = jobsById.get(row.job_id);

      return {
        id: row.job_id,
        title: job?.title ?? "Listing no longer available",
        company: job?.company ?? "",
        location: job?.location ?? "",
        deadline: job?.deadline ?? null,
        url: job?.apply_url ?? "",
        external: Boolean(job?.source),
        available: Boolean(job),
      };
    }
  );

  const applications: TrackedApplication[] =
    applicationRows
      .filter((row) => isApplicationStatus(row.status))
      .map((row) => ({
        id: row.id,
        jobTitle: row.job_title,
        company: row.company,
        jobUrl: row.job_url,
        status: row.status as ApplicationStatus,
        deadline: row.deadline,
        notes: row.notes,
      }));

  // Count unique closing deadlines.
  const closingIds = new Set<string>();

  for (const job of savedJobs) {
    if (
      job.available &&
      closingSoon(job.deadline)
    ) {
      closingIds.add(job.id);
    }
  }

  for (const application of applicationRows) {
    if (
      application.status === "to_apply" &&
      closingSoon(application.deadline)
    ) {
      closingIds.add(
        application.job_id ?? application.id
      );
    }
  }

  // Personalize the welcome message.
  const metadataName =
    user.user_metadata?.full_name ??
    user.user_metadata?.display_name;

  let firstName = "Member";

  if (
    typeof metadataName === "string" &&
    metadataName.trim()
  ) {
    firstName = metadataName.trim().split(" ")[0];
  } else if (user.email) {
    firstName = user.email.split("@")[0];
  }

  // Success and error messages.
  const notices: Record<string, string> = {
    added: "Application added successfully.",
    tracked: "Job added to your tracker.",
    alreadyTracked: "This job is already being tracked.",
    updated: "Application status updated.",
    removed: "Job removed from Saved Jobs.",
    deleted: "Application removed.",
  };

  const notice = params.notice
    ? notices[params.notice]
    : undefined;

  const loadError =
    Boolean(savedResult.error) ||
    Boolean(applicationsResult.error) ||
    jobsError;

  return (
    <main className="min-h-[75vh] bg-gray-50">
      <div className="mx-auto max-w-7xl px-4 py-9 sm:px-6 lg:px-8">

        {/* Compact page heading */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-deep">
              My Opportunities
            </h1>

            <p className="mt-1 text-sm text-deep/60">
              Welcome back, {firstName}.
            </p>
          </div>

          <Link
            href="/my-opportunities?add=1#add-application"
            className="inline-flex h-11 items-center justify-center rounded-full bg-lime px-5 text-sm font-semibold text-deep hover:brightness-95"
          >
            + Add Application
          </Link>
        </header>

        {/* Feedback messages */}
        {notice && (
          <p
            role="status"
            className="mt-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
          >
            {notice}
          </p>
        )}

        {params.error && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            The action could not be completed.
            Please check your details and try again.
          </p>
        )}

        {loadError && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            Some records could not be loaded.
            Please refresh the page.
          </p>
        )}

        {/* Three overview cards */}
        <section className="mt-7 grid gap-4 sm:grid-cols-3">

          {/* Saved Jobs */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-green-50 text-green-700">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
            </div>

            <p className="text-3xl font-bold text-deep">
              {savedJobs.length}
            </p>

            <h2 className="mt-1 text-sm font-semibold text-deep">
              Saved Jobs
            </h2>
          </div>

          {/* My Applications */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />
              </svg>
            </div>

            <p className="text-3xl font-bold text-deep">
              {applications.length}
            </p>

            <h2 className="mt-1 text-sm font-semibold text-deep">
              My Applications
            </h2>
          </div>

          {/* Closing Soon */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-700">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            </div>

            <p className="text-3xl font-bold text-deep">
              {closingIds.size}
            </p>

            <h2 className="mt-1 text-sm font-semibold text-deep">
              Closing Soon
            </h2>
          </div>
        </section>

        {/* Fast client-side application tracker */}
        <JobTracker
          savedJobs={savedJobs}
          applications={applications}
          initialTab={initialTab}
          onRemoveSaved={removeSavedJob}
          onTrackSaved={trackSavedJob}
          onUpdateStatus={updateApplicationStatus}
          onDeleteApplication={removeApplication}
        />

        {/* External application form */}
        <details
          id="add-application"
          open={params.add === "1"}
          className="mt-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <summary className="cursor-pointer text-lg font-semibold text-deep">
            + Add External Application
          </summary>

          <p className="mt-2 text-xs text-deep/60">
            Track an opportunity found outside GreenPath.
          </p>

          <form
            action={addExternalApplication}
            className="mt-6 grid gap-4 sm:grid-cols-2"
          >
            <div>
              <label
                htmlFor="external-title"
                className="mb-2 block text-xs font-semibold text-deep"
              >
                Job Title *
              </label>

              <input
                id="external-title"
                name="title"
                type="text"
                required
                maxLength={200}
                placeholder="Software Engineer"
                className="h-11 w-full rounded-xl border border-gray-200 px-4 text-sm text-deep outline-none focus:border-forest"
              />
            </div>

            <div>
              <label
                htmlFor="external-company"
                className="mb-2 block text-xs font-semibold text-deep"
              >
                Company *
              </label>

              <input
                id="external-company"
                name="company"
                type="text"
                required
                maxLength={150}
                placeholder="Company name"
                className="h-11 w-full rounded-xl border border-gray-200 px-4 text-sm text-deep outline-none focus:border-forest"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="external-url"
                className="mb-2 block text-xs font-semibold text-deep"
              >
                Job Posting Link *
              </label>

              <input
                id="external-url"
                name="url"
                type="url"
                required
                maxLength={2000}
                placeholder="https://company.com/careers/job"
                className="h-11 w-full rounded-xl border border-gray-200 px-4 text-sm text-deep outline-none focus:border-forest"
              />
            </div>

            <div>
              <label
                htmlFor="external-deadline"
                className="mb-2 block text-xs font-semibold text-deep"
              >
                Application Deadline
              </label>

              <input
                id="external-deadline"
                name="deadline"
                type="date"
                className="h-11 w-full rounded-xl border border-gray-200 px-4 text-sm text-deep outline-none focus:border-forest"
              />
            </div>

            <div>
              <label
                htmlFor="external-status"
                className="mb-2 block text-xs font-semibold text-deep"
              >
                Application Status
              </label>

              <select
                id="external-status"
                name="status"
                defaultValue="to_apply"
                className="h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm text-deep"
              >
                <option value="to_apply">
                  To Apply
                </option>
                <option value="applied">
                  Applied
                </option>
                <option value="interview">
                  Interview
                </option>
                <option value="offer">
                  Offer
                </option>
                <option value="rejected">
                  Rejected
                </option>
                <option value="withdrawn">
                  Withdrawn
                </option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="external-notes"
                className="mb-2 block text-xs font-semibold text-deep"
              >
                Personal Notes
              </label>

              <textarea
                id="external-notes"
                name="notes"
                rows={3}
                maxLength={5000}
                placeholder="Important details or reminders..."
                className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm text-deep outline-none focus:border-forest"
              />
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-full bg-lime px-6 text-sm font-semibold text-deep hover:brightness-95"
              >
                Save Application
              </button>
            </div>
          </form>
        </details>

        {/* Compact future personalization section */}
        <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-sm font-semibold text-deep">
              Recommendations & Preferences
            </h2>

            <p className="mt-1 text-xs text-deep/60">
              Personalized job matching is planned.
            </p>
          </div>

          <Link
            href="/account"
            className="text-xs font-semibold text-forest hover:underline"
          >
            My Account →
          </Link>
        </section>
      </div>
    </main>
  );
}
