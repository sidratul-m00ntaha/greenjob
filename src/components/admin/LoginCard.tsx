"use client";

import { useState } from "react";
import { login } from "@/lib/api";

/** Admin sign-in gate shown on /admin for anonymous visitors. */
export function LoginCard({
  configured,
  onSuccess,
}: {
  configured: boolean;
  onSuccess: () => void;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(password);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-20 sm:px-6">
      <div className="rounded-3xl border border-deep/5 bg-white p-8 shadow-sm">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-plant">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#029B1F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="4" y="10" width="16" height="10" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
          </svg>
        </div>
        <h1 className="mt-5 text-2xl font-semibold text-deep">Admin sign in</h1>
        <p className="mt-2 text-sm font-light text-deep/60">
          Managing listings requires the admin password. Visitors can browse
          all jobs without signing in.
        </p>

        {!configured ? (
          <p className="mt-6 rounded-xl bg-sun/10 px-4 py-3 text-sm font-medium text-sun">
            Admin login is not configured yet — set the ADMIN_PASSWORD
            environment variable and restart the server.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <p className="rounded-xl bg-canyon/10 px-4 py-3 text-sm font-medium text-canyon">
                {error}
              </p>
            )}
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-deep/60">
                Password
              </span>
              <input
                type="password"
                required
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-deep/10 bg-white px-3 py-2.5 text-sm text-deep focus:border-lime focus:outline-none focus:ring-2 focus:ring-lime/30"
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-lime px-6 py-3 text-sm font-semibold text-deep transition-transform hover:scale-[1.02] disabled:opacity-60"
            >
              {submitting ? "Signing in…" : "Sign in"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
