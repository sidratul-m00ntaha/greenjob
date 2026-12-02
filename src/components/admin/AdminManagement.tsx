
"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Administrator = {
  id: string;
  email: string;
  role: string;
};

type ApiResponse = {
  admins?: Administrator[];
  error?: string;
  message?: string;
};

async function readApiResponse(
  response: Response
): Promise<ApiResponse> {
  const data = (await response.json()) as ApiResponse;

  if (!response.ok) {
    throw new Error(
      data.error ?? "Something went wrong."
    );
  }

  return data;
}

export function AdminManagement() {
  const [admins, setAdmins] = useState<Administrator[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Retrieve the current administrators.
  const loadAdmins = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch("/api/admin/users", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      const result = await readApiResponse(response);

      if (!Array.isArray(result.admins)) {
        throw new Error("Invalid administrator list.");
      }

      setAdmins(result.admins);
      setError("");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to load administrators."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Load admin data and identify the signed-in user.
  useEffect(() => {
    let active = true;

    void loadAdmins();

    async function identifyCurrentUser() {
      try {
        const supabase = createClient();

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (active) {
          setCurrentUserId(user?.id ?? null);
        }
      } catch {
        if (active) {
          setCurrentUserId(null);
        }
      }
    }

    void identifyCurrentUser();

    return () => {
      active = false;
    };
  }, [loadAdmins]);

  // Grant administrator access by email address.
  async function handleGrant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy) return;

    const targetEmail = email.trim().toLowerCase();

    if (!targetEmail) return;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: targetEmail,
        }),
      });

      await readApiResponse(response);

      setEmail("");
      setSuccess("Administrator access granted successfully.");

      await loadAdmins();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to grant administrator access."
      );
    } finally {
      setBusy(false);
    }
  }

  // Revoke another administrator's access.
  async function handleRevoke(admin: Administrator) {
    if (
      busy ||
      !currentUserId ||
      admin.id === currentUserId ||
      admins.length <= 1
    ) {
      return;
    }

    const confirmed = window.confirm(
      `Remove administrator access for ${admin.email}?\n\n` +
      "Their GreenPath account will remain active, " +
      "but they will no longer be able to manage jobs or administrators."
    );

    if (!confirmed) return;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/users", {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: admin.email,
        }),
      });

      await readApiResponse(response);

      setSuccess("Administrator access revoked successfully.");

      await loadAdmins();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to revoke administrator access."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-12">
      {/* Section heading */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-deep">
            Manage Administrators
          </h2>

          <p className="mt-1 text-sm text-deep/60">
            Control who can manage GreenPath.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAdmins()}
          disabled={loading || busy}
          className="rounded-full border border-deep/15 px-5 py-2.5 text-sm font-semibold text-deep transition hover:border-forest disabled:opacity-50"
        >
          Refresh
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-deep/10 bg-white shadow-sm">

        {/* Grant access */}
        <div className="border-b border-deep/10 p-5 sm:p-6">
          <h3 className="text-base font-semibold text-deep">
            Add Administrator
          </h3>

          <p className="mt-1 text-xs text-deep/60">
            The user must have a registered and verified account.
          </p>

          <form
            onSubmit={handleGrant}
            className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label
                htmlFor="new-admin-email"
                className="mb-2 block text-xs font-semibold text-deep"
              >
                User Email Address
              </label>

              <input
                id="new-admin-email"
                type="email"
                required
                maxLength={254}
                autoComplete="off"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
                placeholder="name@example.com"
                className="h-11 w-full rounded-xl border border-gray-200 px-4 text-sm text-deep outline-none focus:border-forest"
              />
            </div>

            <button
              type="submit"
              disabled={busy || loading || !email.trim()}
              className="inline-flex h-11 items-center justify-center rounded-full bg-lime px-6 text-sm font-semibold text-deep transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "Processing..." : "Grant Admin Access"}
            </button>
          </form>
        </div>

        {/* Feedback messages */}
        {error && (
          <p
            role="alert"
            className="mx-5 mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        {success && !error && (
          <p
            role="status"
            className="mx-5 mt-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800"
          >
            {success}
          </p>
        )}

        {/* Administrators list */}
        <div className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold text-deep">
              Current Administrators
            </h3>

            {!loading && (
              <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                {admins.length}{" "}
                {admins.length === 1 ? "Admin" : "Admins"}
              </span>
            )}
          </div>

          {loading && (
            <p className="py-5 text-sm text-deep/60">
              Loading administrators...
            </p>
          )}

          {!loading && admins.length === 0 && (
            <p className="py-5 text-sm text-deep/60">
              No administrators could be displayed.
            </p>
          )}

          {!loading && admins.length > 0 && (
            <div className="divide-y divide-gray-100">
              {admins.map((admin) => {
                const isCurrentUser =
                  admin.id === currentUserId;

                const canRemove =
                  Boolean(currentUserId) &&
                  !isCurrentUser &&
                  admins.length > 1 &&
                  !busy;

                return (
                  <div
                    key={admin.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-50 text-sm font-bold text-green-700">
                        {admin.email.charAt(0).toUpperCase()}
                      </div>

                      <div className="min-w-0">
                        <p className="break-all text-sm font-semibold text-deep">
                          {admin.email}
                        </p>

                        <p className="mt-1 text-xs text-deep/50">
                          Administrator
                          {isCurrentUser ? " · Your account" : ""}
                        </p>
                      </div>
                    </div>

                    {isCurrentUser ? (
                      <span className="rounded-full bg-green-50 px-4 py-2 text-xs font-semibold text-green-700">
                        Your Account
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!canRemove}
                        onClick={() => void handleRevoke(admin)}
                        className="rounded-full border border-red-200 px-4 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Remove Access
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
